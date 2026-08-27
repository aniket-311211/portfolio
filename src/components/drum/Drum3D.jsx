import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { prefersReduced } from '../../App.jsx'

/*
 * DRUM 3D — a vertical-axis cylinder of curved project panels.
 *
 * State A  idle drum: slow auto-spin, drag + scroll rotate it, snaps to the
 *          nearest project. Floor reflection underneath, and hairline
 *          butt-jointed seams between the panels.
 * State B  click → the drum sheds every other panel, the active panel
 *          un-curves (its cylinder radius grows toward infinity) into a flat
 *          picture that fills the frame, white Voronoi cracks spread across
 *          it, a beat of stillness, then it shatters into extruded shards
 *          that fly past the lens. ~10 shards survive as ambient drift.
 */

gsap.registerPlugin(ScrollTrigger)

/* ------------------------------------------------------------------ styles */

const CSS = `
/* MUST stay transparent: the parent section (.pdrum) paints the backdrop and
   sits the white "PROJECTS" wordmark BEHIND this canvas. An opaque background
   here covers the wordmark and the eyebrow completely. z-index 5 keeps the
   solid drum itself painting over that type, which is the intended look. */
.drum3d { position: relative; height: 100svh; overflow: hidden; background: transparent; isolation: isolate; z-index: 5; }
.drum3d-canvas { position: absolute; inset: 0; z-index: 1; }
.drum3d-canvas canvas { display: block; touch-action: pan-y; }

.drum3d-ui { position: absolute; inset: 0; pointer-events: none; transition: opacity .5s ease; z-index: 2; }
.drum3d-ui[data-hide="1"] { opacity: 0; }
.drum3d-ui[data-hide="1"] * { pointer-events: none !important; }

.drum3d-view {
  position: absolute; left: 50%; top: 50%;
  transform: translate(-50%, -50%);
  display: inline-flex; align-items: center; gap: 10px;
  padding: 13px 26px; border-radius: 999px; cursor: pointer;
  border: 1px solid rgba(239,234,224,.32);
  background: rgba(8,14,10,.42); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  color: var(--ivory); font-family: var(--font-mono); font-size: 11px;
  letter-spacing: .24em; text-transform: uppercase; pointer-events: auto;
  transition: background .35s ease, border-color .35s ease, transform .35s ease, color .35s ease;
}
.drum3d-view:hover { background: var(--accent); border-color: var(--accent-bright); color: var(--ink); transform: translate(-50%,-50%) scale(1.06); }
.drum3d-view .drum3d-dot { width: 5px; height: 5px; border-radius: 999px; background: var(--accent-bright); }
.drum3d-view:hover .drum3d-dot { background: var(--ink); }

.drum3d-count {
  position: absolute; top: clamp(18px, 4vh, 40px); right: clamp(18px, 4vw, 44px);
  font-family: var(--font-mono); font-size: 11px; letter-spacing: .16em; color: var(--mist);
}
.drum3d-count b { color: var(--ivory); font-weight: 500; }

.drum3d-hint {
  position: absolute; top: clamp(18px, 4vh, 40px); left: clamp(18px, 4vw, 44px);
  font-family: var(--font-mono); font-size: 10px; letter-spacing: .18em;
  text-transform: uppercase; color: var(--mist); opacity: .72;
}

.drum3d-dock {
  position: absolute; left: 50%; bottom: clamp(20px, 5vh, 46px);
  transform: translateX(-50%);
  display: flex; align-items: center; gap: 14px;
  padding: 9px 11px 9px 9px; pointer-events: auto;
  background: rgba(8,14,10,.55); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
  border: 1px solid var(--line); border-radius: 999px;
}
.drum3d-thumb {
  width: 44px; height: 44px; flex: none; border-radius: 999px; object-fit: cover;
  border: 1px solid var(--line); background: var(--moss); display: block;
}
.drum3d-meta { min-width: 140px; max-width: 44vw; }
.drum3d-eyebrow { font-family: var(--font-mono); font-size: 9px; letter-spacing: .26em; text-transform: uppercase; color: var(--mist); }
.drum3d-name {
  font-family: var(--font-stage); font-style: italic; font-size: 17px; line-height: 1.2;
  color: var(--ivory); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.drum3d-arrows { display: flex; gap: 6px; }
.drum3d-arrow {
  width: 34px; height: 34px; flex: none; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--line); background: transparent; color: var(--ivory);
  display: grid; place-items: center; font-family: var(--font-mono); font-size: 13px; line-height: 1;
  transition: background .28s ease, border-color .28s ease, color .28s ease;
}
.drum3d-arrow:hover { background: var(--accent); border-color: var(--accent-bright); color: var(--ink); }

.drum3d-shattertitle {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
  z-index: 3; pointer-events: none; text-align: center; white-space: nowrap;
  font-family: var(--font-stage); font-style: italic;
  font-size: clamp(30px, 6.2vw, 84px); line-height: 1.05; color: var(--ivory);
  text-shadow: 0 10px 46px rgba(0,0,0,.62);
  opacity: 0; transition: opacity .7s ease, letter-spacing 1.6s ease;
  letter-spacing: .01em;
}
.drum3d-shattertitle[data-on="1"] { opacity: 1; letter-spacing: .03em; }

/* reduced-motion fallback */
.drum3d-flatroot { height: auto; min-height: 100svh; overflow: visible; display: grid; place-items: center; padding: 72px 20px; }
.drum3d-flatrow { display: flex; flex-wrap: wrap; gap: 20px; justify-content: center; width: 100%; max-width: 1100px; }
.drum3d-flatcard {
  flex: 1 1 320px; max-width: 460px; padding: 0; cursor: pointer; text-align: left;
  background: var(--moss); border: 1px solid var(--line); border-radius: 18px; overflow: hidden;
  color: var(--ivory); font: inherit;
}
.drum3d-flatcard img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; display: block; }
.drum3d-flatcard span {
  display: block; padding: 16px 18px 18px;
  font-family: var(--font-stage); font-style: italic; font-size: 20px;
}
@media (max-width: 640px) {
  .drum3d-meta { min-width: 96px; }
  .drum3d-name { font-size: 15px; }
  .drum3d-hint { display: none; }
}
`

let injected = false
function useStyles() {
  useEffect(() => {
    if (injected) return
    // a stale module flag after HMR used to append a second <style>
    if (document.getElementById('drum3d-styles')) {
      injected = true
      return
    }
    const el = document.createElement('style')
    el.id = 'drum3d-styles'
    el.textContent = CSS
    document.head.appendChild(el)
    injected = true
  }, [])
}

/* ------------------------------------------------- deterministic voronoi */

function mulberry32(a) {
  let s = a >>> 0
  return function () {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Sutherland–Hodgman clip of a polygon against the half-plane
// { p : (p - m) · d <= 0 }  (the side that belongs to the "own" seed).
function clipHalf(poly, mx, my, dx, dy) {
  const out = []
  const n = poly.length
  if (n < 2) return out
  const f = (p) => (p[0] - mx) * dx + (p[1] - my) * dy
  for (let i = 0; i < n; i++) {
    const A = poly[i]
    const B = poly[(i + 1) % n]
    const fa = f(A)
    const fb = f(B)
    const inA = fa <= 0
    const inB = fb <= 0
    if (inA) out.push(A)
    if (inA !== inB) {
      const den = fa - fb
      if (Math.abs(den) > 1e-12) {
        const t = fa / den
        out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t])
      }
    }
  }
  return out
}

/**
 * Voronoi cells over the unit rectangle, computed in aspect-corrected space
 * so shards read roughly equilateral on screen. Returns cells in normalized
 * [0,1]^2 coordinates. Seeded → identical pattern every run.
 */
function buildVoronoi(seed, wanted, ar) {
  const rnd = mulberry32(seed)
  const cols = Math.max(2, Math.round(Math.sqrt(wanted * ar)))
  const rows = Math.max(2, Math.round(wanted / cols))
  const seeds = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      seeds.push([((c + 0.14 + rnd() * 0.72) / cols) * ar, (r + 0.14 + rnd() * 0.72) / rows])
    }
  }

  const rect = [[0, 0], [ar, 0], [ar, 1], [0, 1]]
  const cells = []

  for (let i = 0; i < seeds.length; i++) {
    let poly = rect
    const sx = seeds[i][0]
    const sy = seeds[i][1]
    for (let j = 0; j < seeds.length; j++) {
      if (j === i) continue
      if (poly.length < 3) break
      const dx = seeds[j][0] - sx
      const dy = seeds[j][1] - sy
      if (dx === 0 && dy === 0) continue
      poly = clipHalf(poly, (sx + seeds[j][0]) / 2, (sy + seeds[j][1]) / 2, dx, dy)
    }
    if (poly.length < 3) continue

    // drop duplicate / near-duplicate vertices
    const pts = []
    for (let k = 0; k < poly.length; k++) {
      const p = poly[k]
      const q = pts[pts.length - 1]
      if (q && Math.abs(q[0] - p[0]) < 1e-6 && Math.abs(q[1] - p[1]) < 1e-6) continue
      pts.push(p)
    }
    while (pts.length > 2) {
      const f = pts[0]
      const l = pts[pts.length - 1]
      if (Math.abs(f[0] - l[0]) < 1e-6 && Math.abs(f[1] - l[1]) < 1e-6) pts.pop()
      else break
    }
    if (pts.length < 3) continue

    // shoelace area + centroid
    let a2 = 0
    let cx = 0
    let cy = 0
    for (let k = 0; k < pts.length; k++) {
      const p0 = pts[k]
      const p1 = pts[(k + 1) % pts.length]
      const cr = p0[0] * p1[1] - p1[0] * p0[1]
      a2 += cr
      cx += (p0[0] + p1[0]) * cr
      cy += (p0[1] + p1[1]) * cr
    }
    const area = Math.abs(a2) * 0.5
    if (!(area > 1e-6)) continue
    if (Math.abs(a2) > 1e-9) {
      cx /= 3 * a2
      cy /= 3 * a2
    } else {
      cx = sx
      cy = sy
    }

    cells.push({
      pts: pts.map((p) => [p[0] / ar, p[1]]),
      cx: cx / ar,
      cy,
      d: Math.hypot(cx - ar / 2, cy - 0.5),
    })
  }

  let maxD = 0.0001
  for (let i = 0; i < cells.length; i++) if (cells[i].d > maxD) maxD = cells[i].d
  return { cells, maxD }
}

/* --------------------------------------------------------- canvas helpers */

function makeFadeTexture() {
  const cv = document.createElement('canvas')
  cv.width = 4
  cv.height = 256
  const c = cv.getContext('2d')
  if (c) {
    // canvas top  → uv v = 1 → the DEEP end of the mirrored copy → invisible
    // canvas base → uv v = 0 → right under the drum          → visible
    const g = c.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#000000')
    g.addColorStop(0.46, '#000000')
    g.addColorStop(0.78, '#333333')
    g.addColorStop(1, '#d0d0d0')
    c.fillStyle = g
    c.fillRect(0, 0, 4, 256)
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.wrapS = THREE.ClampToEdgeWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}

/**
 * Squeeze a cylinder panel's texture into the centred `f` fraction of its arc
 * and clamp to the edge pixel outside that band. The geometry's native u runs
 * 0 -> 1 across thetaLength; f >= 1 leaves the UVs untouched.
 */
function remapArcUV(geo, f) {
  if (!(f > 0) || f >= 1) return geo
  const uv = geo.getAttribute('uv')
  if (!uv) return geo
  const lead = (1 - f) / 2
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, THREE.MathUtils.clamp((uv.getX(i) - lead) / f, 0, 1))
  }
  uv.needsUpdate = true
  return geo
}

/* -------------------------------------------------------------- constants */

const DRUM_R = 2.6

/* Long lens, measured off the reference. For a cylinder of radius R seen from
 * distance d, the panel's half-height at the drum's centre divided by its
 * half-height at the silhouette is exactly 1 + R/d. On the reference that
 * ratio is 1.16, so d/R = 6.1. Every other framing number below is solved from
 * it, which is what keeps the top/bottom bow identically subtle at any size. */
const CAM_K = 6.1
const CAM_DIST = DRUM_R * CAM_K
/* the silhouette's projected half-width, in tan(angle-off-axis) units:
 * R / sqrt(d^2 - R^2)  =  1 / sqrt(k^2 - 1) */
const X_MAX = 1 / Math.sqrt(CAM_K * CAM_K - 1)
/* share of the viewport WIDTH the drum should span (reference: 925 / 2000) */
const TARGET_W = 0.46
const TARGET_W_NARROW = 0.86
const FOV_MIN = 18
const FOV_MAX = 75
const FOV = 46 // constructor placeholder only — fitView() solves the real fov

/* Reference face measures 925 x 470 css px, so projected width : height = 1.97,
 * call it 2.
 *   projected width  = 2 / sqrt(k^2 - 1)        (tangent point to tangent point)
 *   projected height = panelH / (R * (k - 1))   (at the near face)
 * => panelH = 2 * R * (k - 1) / (sqrt(k^2 - 1) * FACE_AR)
 * Deliberately NOT R * 1.02. That shortcut reads the projected width as the
 * world diameter 2R, but the silhouette sits 1/(1 - 1/k^2) further from the
 * lens than the face and foreshortens by 14%, which would leave the face at
 * 1.66 : 1 and the drum ~18% taller than the reference. */
/* Only 2 * acos(1/k) = 161.1 deg of the drum is ever visible, so the cover is
 * squeezed into a centred 148 deg and clamps outside it: the whole image reads
 * head-on with no spinning, and the 15.8 deg of clamped edge left at each side
 * compresses to ~0.3% of the drum's projected width. */
const IMG_ARC = THREE.MathUtils.degToRad(148)

/* SOURCE-ART CONTRACT ------------------------------------------------------
 * The unrolled surface the cover lives on is (R * IMG_ARC) wide by PANEL_H
 * tall, so artwork authored at exactly BAND_AR fills it with zero crop and
 * zero stretch. Pinned to a clean 3 : 1 so covers can be authored at standard
 * panoramic sizes (3000 x 1000). PANEL_H is derived from it rather than the
 * other way round; the resulting projected face is 1.969 : 1, which is what
 * the reference actually measures (925 / 470), so nothing is lost by it.
 * Change BAND_AR only if you also re-author both covers.            */
const BAND_AR = 3.0
const PANEL_H = (DRUM_R * IMG_ARC) / BAND_AR

const SEG = 128
const REFL_GAP = 0.07
const SHARD_DEPTH = 0.04
const SEEDS_WANTED = 82
const SURVIVORS = 10
const BURST_MS = 1.6

/* ------------------------------------------------------------- component */

export default function Drum3D({ projects, onOpen, resetKey }) {
  useStyles()

  const reduced = useMemo(() => prefersReduced(), [])
  const list = useMemo(
    () => (Array.isArray(projects) ? projects.filter(Boolean) : []),
    [projects],
  )
  const sig = list.map((p) => `${p.id}|${p.cover}`).join('~')

  const mountRef = useRef(null)
  const rootRef = useRef(null)
  const apiRef = useRef(null)
  const onOpenRef = useRef(onOpen)
  const firstReset = useRef(true)

  const [active, setActive] = useState(0)
  const [phase, setPhase] = useState('idle') // idle | opening | shatter

  useEffect(() => {
    onOpenRef.current = onOpen
  })

  /* ---------------------------------------------------------- the scene */
  useEffect(() => {
    if (reduced) return undefined
    const mount = mountRef.current
    const root = rootRef.current
    if (!mount || !root || list.length === 0) return undefined

    const items = list.slice()
    const n = items.length
    const step = (Math.PI * 2) / n
    // butt-jointed seams: a 0.2% hairline, no slot to see through, no z-fight
    const thetaLength = step * 0.998
    const arcLen = DRUM_R * thetaLength
    const panelH = PANEL_H
    // the camera sits ON the drum's vertical centre, so both edges bow evenly
    const LOOK_Y = 0
    // the cover occupies only the centred IMG_ARC of the panel (or the whole
    // panel when there are enough projects to make it narrower than that)
    const imgArc = Math.min(IMG_ARC, thetaLength)
    const imgArcLen = DRUM_R * imgArc
    const uvF = imgArc / thetaLength
    // the aspect of the surface the cover is wrapped over, unrolled flat
    const surfAR = imgArcLen / panelH
    // how wide the cover already reads before it un-curves (its chord), as a
    // fraction of its unrolled width — the flat picture must never be narrower
    const chordScale = (2 * DRUM_R * Math.sin(Math.min(imgArc, Math.PI) / 2)) / imgArcLen

    const trashGeo = []
    const trashMat = []
    const trashTex = []
    const localTweens = []
    const watchdogs = [] // pending timeout cancellers
    const clearWatchdogs = () => {
      for (let k = 0; k < watchdogs.length; k++) watchdogs[k]()
      watchdogs.length = 0
    }
    const phaseRef = { current: 'idle' }
    let disposed = false
    let logged = false
    let safeMode = false

    /* ---- renderer / scene / camera ---- */
    let W = mount.clientWidth || window.innerWidth || 1
    let H = mount.clientHeight || window.innerHeight || 1

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.08, 200)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    renderer.setClearAlpha(0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)
    const dom = renderer.domElement
    const maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1

    /* The camera distance is FIXED at CAM_K radii — that ratio IS the look —
     * so the frame is fitted by solving the fov instead of the distance. */
    const fitView = () => {
      W = mount.clientWidth || window.innerWidth || 1
      H = mount.clientHeight || window.innerHeight || 1
      const ar = W / H
      // portrait lets the drum run to the frame edges instead of shrinking away
      const targetW = ar < 1 ? TARGET_W_NARROW : TARGET_W
      // drumWidth / viewportWidth = (2 * X_MAX) / (2 * tan(hHalf)) = targetW
      const hHalf = Math.atan(X_MAX / targetW)
      const vFov = (2 * Math.atan(Math.tan(hHalf) / Math.max(ar, 0.2)) * 180) / Math.PI
      camera.fov = THREE.MathUtils.clamp(vFov, FOV_MIN, FOV_MAX)
      camera.aspect = ar
      camera.position.set(0, 0, CAM_DIST)
      camera.updateProjectionMatrix()
      camera.lookAt(0, LOOK_Y, 0)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
      renderer.setSize(W, H)
    }
    fitView()

    /* ---- groups ---- */
    const drumGroup = new THREE.Group()
    const reflGroup = new THREE.Group()
    reflGroup.scale.set(1, -1, 1)
    reflGroup.position.set(0, -panelH - REFL_GAP, 0)
    const stageGroup = new THREE.Group()
    stageGroup.visible = false
    scene.add(drumGroup, reflGroup, stageGroup)

    const fadeTex = makeFadeTexture()
    trashTex.push(fadeTex)

    /** every mesh that lives on the drum, paired with its mirrored twin */
    const parts = []
    const addPair = (geo, mat, reflOpacity) => {
      trashGeo.push(geo)
      trashMat.push(mat)
      const mesh = new THREE.Mesh(geo, mat)
      drumGroup.add(mesh)

      const rmat = mat.clone()
      rmat.transparent = true
      rmat.alphaMap = fadeTex
      rmat.depthWrite = false
      rmat.opacity = reflOpacity
      trashMat.push(rmat)
      const rmesh = new THREE.Mesh(geo, rmat)
      reflGroup.add(rmesh)

      const rec = {
        mesh,
        rmesh,
        mat,
        rmat,
        baseOp: mat.opacity,
        baseROp: reflOpacity,
        baseTrans: mat.transparent, // blending is flipped on only while a fade runs
        panel: -1,
      }
      parts.push(rec)
      return rec
    }

    /* ---- panels ---- */
    const panelRecs = []
    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin('anonymous')

    for (let i = 0; i < n; i++) {
      const item = items[i]
      const center = i * step
      const thetaStart = center - thetaLength / 2
      const tint = new THREE.Color(item.tint || '#12a66b')

      // the cover is applied with a `background-size: cover` style fit so the
      // 16:9 art never squashes on the curve. Filled in once the image lands,
      // and pushed onto the texture itself (repeat/offset), never onto the UVs
      // — the shard geometry samples the same texture and must not double-crop.
      const fit = { ox: 0, oy: 0, rx: 1, ry: 1 }

      const geo = new THREE.CylinderGeometry(DRUM_R, DRUM_R, panelH, SEG, 1, true, thetaStart, thetaLength)
      // one geometry, two meshes — remapping here covers the reflection too
      remapArcUV(geo, uvF)
      const mat = new THREE.MeshBasicMaterial({
        color: tint,
        side: THREE.DoubleSide,
        transparent: false, // the drum is solid; it has to occlude the wordmark
        opacity: 1,
        depthWrite: true,
        toneMapped: false,
      })
      const rec = addPair(geo, mat, 0.4)
      rec.panel = i
      rec.fit = fit
      rec.thetaStart = thetaStart
      rec.mesh.userData.panel = i
      panelRecs.push(rec)

      const tex = loader.load(
        item.cover,
        (t) => {
          if (disposed) return
          t.colorSpace = THREE.SRGBColorSpace
          t.anisotropy = maxAniso
          t.wrapS = THREE.ClampToEdgeWrapping
          t.wrapT = THREE.ClampToEdgeWrapping
          const img = t.image
          const iw = (img && (img.naturalWidth || img.width)) || 0
          const ih = (img && (img.naturalHeight || img.height)) || 0
          // cover-fit against the band the cover actually occupies (surfAR),
          // cropping the overflow from the centre — never stretching
          if (iw > 0 && ih > 0) {
            const imgAR = iw / ih
            if (imgAR > surfAR) {
              fit.rx = surfAR / imgAR
              fit.ox = (1 - fit.rx) / 2
            } else if (imgAR < surfAR) {
              fit.ry = imgAR / surfAR
              fit.oy = (1 - fit.ry) / 2
            }
          }
          t.offset.set(fit.ox, fit.oy)
          t.repeat.set(fit.rx, fit.ry)
          t.needsUpdate = true
          rec.mat.color.setRGB(1, 1, 1)
          rec.rmat.color.setRGB(1, 1, 1)
        },
        undefined,
        () => {
          if (disposed) return
          // keep the tint block so a missing cover never reads as a hole
          rec.mat.map = null
          rec.rmat.map = null
          rec.mat.needsUpdate = true
          rec.rmat.needsUpdate = true
        },
      )
      tex.colorSpace = THREE.SRGBColorSpace
      // the remapped UVs run past the image band and must clamp, not tile
      tex.wrapS = THREE.ClampToEdgeWrapping
      tex.wrapT = THREE.ClampToEdgeWrapping
      trashTex.push(tex)
      rec.tex = tex
      rec.mat.map = tex
      rec.mat.needsUpdate = true
      rec.rmat.map = tex
      rec.rmat.needsUpdate = true
    }

    /* ---- rotation state ---- */
    const st = {
      rot: 0,
      rotTarget: 0,
      driven: false,
      locked: false,
      dragging: false,
      lastInput: -1e9,
      holdUntil: 0,
      snapPending: false,
      lastP: null,
    }
    let activeIdx = 0
    const idxFromRot = (r) => ((-Math.round(r / step)) % n + n) % n

    const nowS = () => performance.now() / 1000
    const markInput = () => {
      st.lastInput = nowS()
      st.snapPending = true
      st.holdUntil = 0
    }
    const goTo = (i) => {
      if (st.locked) return
      st.rotTarget = -i * step
      st.snapPending = false
      st.holdUntil = nowS() + 2.2
    }
    const nudge = (dir) => {
      if (st.locked) return
      const cur = Math.round(st.rotTarget / step)
      st.rotTarget = (cur - dir) * step
      st.snapPending = false
      st.holdUntil = nowS() + 2.2
    }

    /* ---- pointer ---- */
    const pointer = new THREE.Vector2(-2, -2)
    const raycaster = new THREE.Raycaster()
    let downX = 0
    let downY = 0
    let downT = 0
    let moved = 0

    const onDown = (e) => {
      if (st.locked) return
      st.dragging = true
      moved = 0
      downX = e.clientX
      downY = e.clientY
      downT = performance.now()
      dom.style.cursor = 'grabbing'
      markInput()
    }
    const onMove = (e) => {
      const r = dom.getBoundingClientRect()
      pointer.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1
      pointer.y = -((e.clientY - r.top) / Math.max(1, r.height)) * 2 + 1
      if (!st.dragging || st.locked) return
      const dx = e.clientX - downX
      const dy = e.clientY - downY
      moved += Math.abs(dx) + Math.abs(dy)
      st.rotTarget += dx * 0.0062
      downX = e.clientX
      downY = e.clientY
      markInput()
    }
    const onUp = (e) => {
      if (!st.dragging) return
      st.dragging = false
      dom.style.cursor = 'grab'
      if (st.locked) return
      const quick = performance.now() - downT < 420
      if (moved < 9 && quick) {
        const r = dom.getBoundingClientRect()
        pointer.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1
        pointer.y = -((e.clientY - r.top) / Math.max(1, r.height)) * 2 + 1
        raycaster.setFromCamera(pointer, camera)
        const hit = raycaster.intersectObjects(panelRecs.map((p) => p.mesh), false)[0]
        if (hit) {
          const i = hit.object.userData.panel
          if (i === activeIdx) openProject(i)
          else goTo(i)
        }
      }
      markInput()
    }
    dom.style.cursor = 'grab'
    dom.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)

    /* ---- scroll rotates the drum ---- */
    const scrollTrigger = ScrollTrigger.create({
      trigger: root,
      start: 'top bottom',
      end: 'bottom top',
      invalidateOnRefresh: true,
      onRefresh: () => {
        st.lastP = null
      },
      onUpdate: (self) => {
        if (st.locked || st.dragging) return
        const p = self.progress
        if (st.lastP === null) {
          st.lastP = p
          return
        }
        const d = p - st.lastP
        st.lastP = p
        if (Math.abs(d) < 1e-6) return
        st.rotTarget -= d * Math.PI * 2 * 0.9
        markInput()
      },
    })

    /* ---- visibility ---- */
    let inView = true
    let io = null
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          for (let i = 0; i < entries.length; i++) inView = entries[i].isIntersecting
        },
        { threshold: 0 },
      )
      io.observe(root)
    }

    const onResize = () => {
      fitView()
    }
    window.addEventListener('resize', onResize)

    /* ------------------------------------------------------ state B ---- */

    const shatter = { active: false, t: 0, shards: [] }
    const shards = shatter.shards
    const uc = { k: 0, s: 1 }
    const crackState = { p: 0 }
    let tl = null
    let stageMesh = null
    let crackMesh = null
    let crackTex = null
    let crackCanvas = null
    let crackCtx = null
    let opened = false
    // hold the exact Lenis instance WE stopped. window.__lenis is a
    // shared singleton that App re-creates (StrictMode remount, and again on
    // any App-level remount); calling .start() on whatever happens to be there
    // later could restart an instance nobody stopped while ours stays frozen.
    let stoppedLenis = null
    // the ONLY way scroll gets handed back — idempotent, and safe to
    // call from reset(), from teardown, and from the timeline's error path
    const releaseLenis = () => {
      const l = stoppedLenis
      stoppedLenis = null
      if (l && typeof l.start === 'function') {
        try {
          l.start()
        } catch (err) {
          /* instance already destroyed by App teardown — page scrolls natively */
        }
      }
    }
    let voronoi = null
    // the flat picture is the IMAGE band un-rolled, not the whole panel arc —
    // the clamped side margins are shed during the un-curve (see applyUncurve)
    let finalW = imgArcLen
    let finalH = panelH
    let planeY = 0
    // the burst is tuned against the scene it has to cross, so a 6.1R lens does
    // not turn the shatter into a slow drift: `side` in visible-frame widths,
    // `deep` in camera gaps. 1 = the framing the numbers were authored against.
    const burst = { side: 1, deep: 1 }

    const buildStageMesh = (i) => {
      const src = panelRecs[i]
      const mat = src.mat.clone()
      // solid: nothing ever tweens the stage copy's opacity
      mat.transparent = false
      mat.opacity = 1
      mat.depthWrite = true
      trashMat.push(mat)
      const geo = new THREE.CylinderGeometry(DRUM_R, DRUM_R, panelH, SEG, 1, true, -thetaLength / 2, thetaLength)
      remapArcUV(geo, uvF)
      const mesh = new THREE.Mesh(geo, mat)
      stageGroup.add(mesh)
      return mesh
    }

    /* Anything that throws from a GSAP onUpdate/call takes down gsap's
     * root tick for that frame. App registers Lenis's raf on that very same
     * ticker, so a callback that throws every frame stops smooth scrolling for
     * the WHOLE page — and this timeline holds lenis.stop() while it runs, so
     * the page would be frozen with no way out. Every timeline callback below
     * goes through guard(); the first failure aborts the open cleanly and hands
     * scrolling back. */
    let openFailed = false
    const abortOpen = (err) => {
      if (openFailed) return
      openFailed = true
      if (!logged) {
        logged = true
        // eslint-disable-next-line no-console
        console.error('[drum3d] open sequence failed — restoring the drum', err)
      }
      try {
        reset()
      } catch (e) {
        releaseLenis()
        st.locked = false
        st.driven = false
        setPhase('idle')
        phaseRef.current = 'idle'
      }
    }
    const guard = (fn) => (...args) => {
      if (disposed || openFailed) return undefined
      try {
        return fn(...args)
      } catch (err) {
        abortOpen(err)
        return undefined
      }
    }

    const applyUncurve = () => {
      if (!stageMesh) return
      const k = THREE.MathUtils.clamp(uc.k, 0, 1)
      const s = uc.s
      const rr = DRUM_R / Math.max(0.015, 1 - k * 0.985)
      /* The surface sheds its clamped side margins as it flattens: the arc
       * shrinks from the full panel to the image band while the UV window
       * widens to match, so the cover keeps a constant width throughout and
       * ends up filling the plane exactly — no pop at either handoff. */
      const arc = THREE.MathUtils.lerp(arcLen, imgArcLen, k) * s
      const hh = panelH * s
      const tl2 = arc / rr
      const geo = new THREE.CylinderGeometry(rr, rr, hh, SEG, 1, true, -tl2 / 2, tl2)
      remapArcUV(geo, (imgArcLen * s) / arc)
      geo.translate(0, 0, DRUM_R - rr)
      const old = stageMesh.geometry
      stageMesh.geometry = geo
      if (old) old.dispose()
    }

    const drawCracks = () => {
      if (!crackCtx || !voronoi || !crackTex) return
      const c = crackCtx
      const cw = crackCanvas.width
      const ch = crackCanvas.height
      c.clearRect(0, 0, cw, ch)
      c.lineJoin = 'round'
      c.lineCap = 'round'
      const front = crackState.p * (voronoi.maxD + 0.16)
      const cells = voronoi.cells
      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i]
        const a = THREE.MathUtils.clamp((front - cell.d) / 0.16, 0, 1)
        if (a <= 0.004) continue
        const pts = cell.pts
        c.beginPath()
        c.moveTo(pts[0][0] * cw, (1 - pts[0][1]) * ch)
        for (let k = 1; k < pts.length; k++) c.lineTo(pts[k][0] * cw, (1 - pts[k][1]) * ch)
        c.closePath()
        c.globalAlpha = a * 0.24
        c.lineWidth = 3.4
        c.strokeStyle = 'rgba(180,255,226,1)'
        c.stroke()
        c.globalAlpha = a * 0.92
        c.lineWidth = 1.15
        c.strokeStyle = 'rgba(255,255,255,1)'
        c.stroke()
      }
      c.globalAlpha = 1
      crackTex.needsUpdate = true
    }

    const ensureCrack = () => {
      const ar = finalW / finalH
      voronoi = buildVoronoi(20240817, SEEDS_WANTED, ar)
      crackCanvas = document.createElement('canvas')
      crackCanvas.width = 1280
      crackCanvas.height = Math.max(200, Math.round(1280 / ar))
      crackCtx = crackCanvas.getContext('2d')
      crackTex = new THREE.CanvasTexture(crackCanvas)
      crackTex.colorSpace = THREE.SRGBColorSpace
      trashTex.push(crackTex)
      const geo = new THREE.PlaneGeometry(finalW, finalH)
      const mat = new THREE.MeshBasicMaterial({
        map: crackTex,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
      trashGeo.push(geo)
      trashMat.push(mat)
      crackMesh = new THREE.Mesh(geo, mat)
      crackMesh.position.set(0, 0, DRUM_R + 0.014)
      crackMesh.renderOrder = 4
      stageGroup.add(crackMesh)
      drawCracks()
    }

    const parkPoint = (nx, ny) => {
      const v = new THREE.Vector3(nx, ny, 0.5).unproject(camera)
      v.sub(camera.position).normalize()
      return camera.position.clone().addScaledVector(v, Math.max(3, camera.position.z * 0.6))
    }

    const buildShards = (i) => {
      if (!voronoi) return
      const src = panelRecs[i]
      const rnd = mulberry32(913377)
      stageGroup.updateMatrixWorld(true)
      const q = new THREE.Quaternion()
      stageGroup.getWorldQuaternion(q)
      const cells = voronoi.cells

      const order = cells.map((c, k) => k).sort((a, b) => cells[b].d - cells[a].d)
      const keepAlive = new Set(order.slice(0, Math.min(SURVIVORS, order.length)))

      for (let ci = 0; ci < cells.length; ci++) {
        const cell = cells[ci]
        const pts = cell.pts
        if (!pts || pts.length < 3) continue

        const shape = new THREE.Shape()
        shape.moveTo((pts[0][0] - 0.5) * finalW, (pts[0][1] - 0.5) * finalH)
        for (let k = 1; k < pts.length; k++) shape.lineTo((pts[k][0] - 0.5) * finalW, (pts[k][1] - 0.5) * finalH)
        shape.closePath()

        let geo
        try {
          geo = new THREE.ExtrudeGeometry(shape, { depth: SHARD_DEPTH, bevelEnabled: false, steps: 1, curveSegments: 1 })
        } catch (err) {
          continue
        }
        const posAttr = geo.getAttribute('position')
        const uvAttr = geo.getAttribute('uv')
        if (!posAttr || !uvAttr) {
          geo.dispose()
          continue
        }
        // plain normalized uv — the cover-fit crop already lives in the
        // texture's repeat/offset, applying src.fit here would double-crop
        for (let v = 0; v < posAttr.count; v++) {
          const x = posAttr.getX(v)
          const y = posAttr.getY(v)
          uvAttr.setXY(v, (x + finalW / 2) / finalW, (y + finalH / 2) / finalH)
        }
        uvAttr.needsUpdate = true

        const cx = (cell.cx - 0.5) * finalW
        const cy = (cell.cy - 0.5) * finalH
        geo.translate(-cx, -cy, -SHARD_DEPTH / 2)

        const imgMat = new THREE.MeshBasicMaterial({
          map: src.tex,
          color: src.mat.color.clone(),
          transparent: true,
          opacity: 1,
          side: THREE.DoubleSide,
          toneMapped: false,
        })
        const edgeMat = new THREE.MeshBasicMaterial({
          color: 0xefeae0,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          toneMapped: false,
        })
        const mats = geo.groups && geo.groups.length >= 2 ? [imgMat, edgeMat] : imgMat
        const mesh = new THREE.Mesh(geo, mats)

        const local = new THREE.Vector3(cx, cy, DRUM_R)
        mesh.position.copy(local.applyMatrix4(stageGroup.matrixWorld))
        mesh.quaternion.copy(q)
        scene.add(mesh)

        const survivor = keepAlive.has(ci)
        const out = new THREE.Vector3(cx, cy, 0)
        if (out.lengthSq() < 1e-6) out.set(rnd() - 0.5, rnd() - 0.5, 0)
        out.normalize()

        const lensPass = !survivor && ci % 7 === 3
        const lateral = survivor ? 0.35 + rnd() * 0.5 : lensPass ? 0.2 + rnd() * 0.5 : 1.3 + rnd() * 3.2
        const toward = survivor ? 0.2 + rnd() * 0.5 : lensPass ? 6.2 + rnd() * 5.2 : 0.9 + rnd() * 4.0
        const vel = new THREE.Vector3(
          out.x * lateral * (0.7 + rnd() * 0.8) * burst.side,
          (out.y * lateral * (0.7 + rnd() * 0.8) + (rnd() - 0.5) * 0.35) * burst.side,
          toward * burst.deep,
        ).applyQuaternion(q)

        const spin = survivor ? 0.12 : 0.9
        shards.push({
          mesh,
          mats: Array.isArray(mats) ? mats : [mats],
          vel,
          av: new THREE.Vector3((rnd() - 0.5) * 4.4 * spin, (rnd() - 0.5) * 4.4 * spin, (rnd() - 0.5) * 3.2 * spin),
          delay: cell.d * 0.22 + rnd() * 0.05,
          life: 0.72 + rnd() * 0.72,
          survivor,
          settle: 0.85 + rnd() * 0.55,
          restOp: 0.1 + rnd() * 0.15,
          ph: rnd() * 6.283,
          park: survivor
            ? parkPoint(
              (cell.cx > 0.5 ? 1 : -1) * (0.78 + rnd() * 0.3),
              THREE.MathUtils.clamp((cell.cy - 0.5) * 1.9, -1.05, 1.05),
            )
            : null,
        })
      }
    }

    /* ---- the signature timeline ---- */
    function openProject(i) {
      if (st.locked || phaseRef.current !== 'idle') return
      const item = items[i]
      if (!item) return
      st.locked = true
      st.driven = true
      setPhase('opening')
      phaseRef.current = 'opening'
      /* The drum is drawn solid so it occludes the wordmark behind the canvas.
       * The timeline below tweens mat.opacity, which needs blending — flip it
       * on here, for the duration of the open only, and in one pass so the
       * shader recompiles land together instead of stuttering mid-fade.
       * reset() puts every material back to baseTrans. */
      for (let k = 0; k < parts.length; k++) {
        const m = parts[k].mat
        if (!m.transparent) {
          m.transparent = true
          m.needsUpdate = true
        }
      }
      // only ever stop it once, and remember which instance we stopped
      const lenis = window.__lenis
      if (!stoppedLenis && lenis && typeof lenis.stop === 'function') {
        lenis.stop()
        stoppedLenis = lenis
      }

      const snap = -i * step
      // shortest way round
      const turns = Math.round((st.rot - snap) / (Math.PI * 2))
      const target = snap + turns * Math.PI * 2

      stageMesh = buildStageMesh(i)
      stageMesh.visible = false
      stageGroup.visible = true
      uc.k = 0
      uc.s = 1
      crackState.p = 0
      applyUncurve()

      // where the flat picture wants to sit: on the camera's look ray
      const camY = camera.position.y
      const camZ = camera.position.z
      planeY = camY + (LOOK_Y - camY) * ((camZ - DRUM_R) / Math.max(0.001, camZ))
      const dy = camY - planeY
      const dz = camZ - DRUM_R
      const dCam = Math.max(0.5, Math.hypot(dy, dz))
      const pitch = Math.atan2(dy, dz)
      // fitView() solves the fov per aspect, so read it off the camera
      const visH = 2 * dCam * Math.tan(((camera.fov * Math.PI) / 180) / 2)
      const visW = visH * (W / H)
      /* COVER, not contain. min() fitted the picture inside the frame, and
       * since the cover art is 3.05:1 against a ~1.74:1 viewport the width
       * bound always won — the flat picture only reached ~55% of the height
       * and letterboxed. max() fills BOTH axes: the height is flush and the
       * art bleeds off the left and right edges, which is what "covers the
       * whole section" means. 1.02 kills any hairline gap at the edges. */
      const sFit = Math.max((visW * 1.02) / imgArcLen, (visH * 1.02) / panelH)
      const sTarget = Math.max(sFit, chordScale * 1.06)
      finalW = imgArcLen * sTarget
      finalH = panelH * sTarget
      // 5.0 / 3.4 are the visible width and camera gap the burst was authored
      // against; the long lens is ~1.9x wider on screen and ~3.9x deeper
      burst.side = Math.max(0.5, visW / 5.0)
      burst.deep = Math.max(0.5, dz / 3.4)

      tl = gsap.timeline()

      /* 1 — settle the drum + shed the other panels */
      tl.to(st, { rot: target, rotTarget: target, duration: 0.34, ease: 'power2.out' }, 0)
      for (let k = 0; k < parts.length; k++) {
        const rec = parts[k]
        if (rec.panel === i) {
          // the hero panel keeps its face but loses its mirror
          tl.to(rec.rmat, { opacity: 0, duration: 0.4, ease: 'power2.in' }, 0.1)
          continue
        }
        const away = rec.panel >= 0 ? 0.02 + (rec.panel % n) * 0.05 : 0.02
        tl.to([rec.mat, rec.rmat], { opacity: 0, duration: 0.42, ease: 'power2.in' }, away)
        tl.to(rec.mesh.position, { y: -panelH * 0.8, duration: 0.55, ease: 'power2.in' }, away)
      }

      /* 2 — swap to the stage copy (pixel-identical) and un-curve it flat */
      tl.call(
        guard(() => {
          if (disposed || !stageMesh) return
          stageMesh.visible = true
          panelRecs[i].mesh.visible = false
        }),
        null,
        0.34,
      )
      tl.to(uc, { k: 1, s: sTarget, duration: 0.78, ease: 'power3.inOut', onUpdate: guard(applyUncurve) }, 0.36)
      tl.to(stageGroup.position, { y: planeY, duration: 0.78, ease: 'power3.inOut' }, 0.36)
      tl.to(stageGroup.rotation, { x: -pitch, duration: 0.78, ease: 'power3.inOut' }, 0.36)
      tl.call(
        guard(() => {
          if (disposed) return
          drumGroup.visible = false
          reflGroup.visible = false
        }),
        null,
        0.9,
      )

      /* 3 — true flat plane, then the cracks spread */
      tl.call(
        guard(() => {
          if (disposed || !stageMesh) return
          const old = stageMesh.geometry
          const flat = new THREE.PlaneGeometry(finalW, finalH)
          stageMesh.geometry = flat
          stageMesh.position.set(0, 0, DRUM_R)
          if (old) old.dispose()
          ensureCrack()
        }),
        null,
        1.14,
      )
      tl.to(crackState, { p: 1, duration: 0.55, ease: 'power1.out', onUpdate: guard(drawCracks) }, 1.16)

      /* 4 — a beat of stillness (shards are quietly prepared here) */
      tl.call(
        guard(() => {
          if (disposed) return
          buildShards(i)
          for (let k = 0; k < shards.length; k++) shards[k].mesh.visible = false
        }),
        null,
        1.74,
      )

      /* 5 — shatter */
      tl.call(
        guard(() => {
          if (disposed) return
          setPhase('shatter')
          phaseRef.current = 'shatter'
          for (let k = 0; k < shards.length; k++) shards[k].mesh.visible = true
          if (stageMesh) stageMesh.visible = false
          shatter.t = 0
          shatter.active = true
          // the crack overlay is born mid-timeline, so it fades on its own tween
          if (crackMesh) {
            localTweens.push(
              gsap.to(crackMesh.material, {
                opacity: 0,
                duration: 0.34,
                ease: 'power1.out',
                onComplete: () => {
                  if (crackMesh) crackMesh.visible = false
                },
              }),
            )
          }
        }),
        null,
        2.06,
      )

      /* 6 — hand the section over */
      const handOff = () => {
        if (disposed || opened || openFailed) return
        opened = true
        clearTimeout(handOffWatchdog)
        handOffWatchdog = 0
        const cb = onOpenRef.current
        if (typeof cb === 'function') cb(item.id)
      }
      tl.call(guard(handOff), null, 2.06 + BURST_MS)

      /* Last line of defence. Between lenis.stop() above and the
       * handoff there are ~3.7s of animation. If the timeline is ever stalled
       * (tab throttling that gsap does not recover from, a killed tween, a
       * callback that failed) the section would sit locked with the page
       * unscrollable and no back button on screen. This fires unconditionally a
       * beat after the timeline should have finished and forces the handoff, or
       * failing that hands scrolling back. */
      let handOffWatchdog = setTimeout(() => {
        handOffWatchdog = 0
        if (disposed || opened || openFailed) return
        try {
          handOff()
        } catch (err) {
          abortOpen(err)
        }
      }, (2.06 + BURST_MS) * 1000 + 2500)
      watchdogs.push(() => clearTimeout(handOffWatchdog))
    }

    /* ---- reset ---- */
    const reset = () => {
      if (disposed) return
      clearWatchdogs() //
      if (tl) {
        tl.kill()
        tl = null
      }
      gsap.killTweensOf(st)
      gsap.killTweensOf(uc)
      gsap.killTweensOf(crackState)
      gsap.killTweensOf(stageGroup.position)
      gsap.killTweensOf(stageGroup.rotation)
      for (let k = 0; k < localTweens.length; k++) localTweens[k].kill()
      localTweens.length = 0
      for (let k = 0; k < parts.length; k++) {
        gsap.killTweensOf(parts[k].mat)
        gsap.killTweensOf(parts[k].rmat)
        gsap.killTweensOf(parts[k].mesh.position)
      }

      for (let k = 0; k < shards.length; k++) {
        const s = shards[k]
        scene.remove(s.mesh)
        if (s.mesh.geometry) s.mesh.geometry.dispose()
        for (let m = 0; m < s.mats.length; m++) s.mats[m].dispose()
      }
      shards.length = 0
      shatter.active = false
      shatter.t = 0

      if (crackMesh) {
        gsap.killTweensOf(crackMesh.material)
        stageGroup.remove(crackMesh)
        crackMesh.geometry.dispose()
        crackMesh.material.dispose()
        crackMesh = null
      }
      if (crackTex) {
        crackTex.dispose()
        crackTex = null
      }
      crackCanvas = null
      crackCtx = null
      voronoi = null

      if (stageMesh) {
        stageGroup.remove(stageMesh)
        if (stageMesh.geometry) stageMesh.geometry.dispose()
        if (stageMesh.material) stageMesh.material.dispose()
        stageMesh = null
      }
      stageGroup.visible = false
      stageGroup.position.set(0, 0, 0)
      stageGroup.rotation.set(0, 0, 0)
      uc.k = 0
      uc.s = 1
      crackState.p = 0

      drumGroup.visible = true
      reflGroup.visible = true
      for (let k = 0; k < parts.length; k++) {
        const rec = parts[k]
        rec.mesh.visible = true
        rec.mesh.position.set(0, 0, 0)
        rec.mesh.rotation.set(0, 0, 0)
        rec.mat.opacity = rec.baseOp
        // back to solid, or the drum stops occluding the wordmark
        if (rec.mat.transparent !== rec.baseTrans) {
          rec.mat.transparent = rec.baseTrans
          rec.mat.needsUpdate = true
        }
        rec.rmat.opacity = rec.baseROp
      }

      st.driven = false
      st.locked = false
      st.dragging = false
      st.snapPending = false
      st.holdUntil = nowS() + 0.8
      st.rot = -activeIdx * step
      st.rotTarget = st.rot
      st.lastP = null
      opened = false
      openFailed = false // re-arm the guards for the next open

      releaseLenis() //
      setPhase('idle')
      phaseRef.current = 'idle'
      setActive(activeIdx)
    }

    apiRef.current = {
      reset,
      open: () => openProject(activeIdx),
      step: (dir) => nudge(dir),
      goTo,
    }

    /* ------------------------------------------------------ render loop */
    const clock = new THREE.Clock()
    let raf = 0
    let last = 0
    const tmpV = new THREE.Vector3()

    const update = (dt, t) => {
      /* rotation */
      if (!st.driven) {
        const now = nowS()
        if (st.snapPending && !st.dragging && now - st.lastInput > 0.26) {
          st.rotTarget = Math.round(st.rotTarget / step) * step
          st.snapPending = false
          st.holdUntil = now + 1.6
        }
        if (!st.dragging && !st.snapPending && now > st.holdUntil) st.rotTarget -= 0.045 * dt
        const kk = 1 - Math.pow(1 - 0.11, dt * 60)
        st.rot += (st.rotTarget - st.rot) * kk
      }
      drumGroup.rotation.y = st.rot
      reflGroup.rotation.y = st.rot

      const idx = idxFromRot(st.rot)
      if (idx !== activeIdx) {
        activeIdx = idx
        setActive(idx)
      }

      /* subtle breathing so the drum never feels frozen */
      if (!st.locked) {
        const b = Math.sin(t * 0.5) * 0.014
        drumGroup.position.y = b
        reflGroup.position.y = -panelH - REFL_GAP + b
      }

      /* shards */
      if (shatter.active) {
        shatter.t += dt
        const T = shatter.t
        for (let k = 0; k < shards.length; k++) {
          const s = shards[k]
          if (T < s.delay) continue
          const age = T - s.delay
          if (s.survivor && age > s.settle) {
            if (s.park) {
              tmpV.copy(s.park).sub(s.mesh.position)
              s.mesh.position.addScaledVector(tmpV, Math.min(1, 0.55 * dt))
            }
            s.mesh.position.x += Math.sin(t * 0.23 + s.ph) * 0.09 * dt
            s.mesh.position.y += Math.cos(t * 0.19 + s.ph) * 0.08 * dt
            s.mesh.rotation.x += s.av.x * 0.12 * dt
            s.mesh.rotation.y += s.av.y * 0.12 * dt
            s.mesh.rotation.z += s.av.z * 0.12 * dt
            const cur = s.mats[0].opacity
            const op = cur + (s.restOp - cur) * Math.min(1, 1.2 * dt)
            for (let m = 0; m < s.mats.length; m++) s.mats[m].opacity = op
          } else {
            s.mesh.position.addScaledVector(s.vel, dt)
            s.vel.multiplyScalar(Math.max(0, 1 - 0.34 * dt))
            s.mesh.rotation.x += s.av.x * dt
            s.mesh.rotation.y += s.av.y * dt
            s.mesh.rotation.z += s.av.z * dt
            if (!s.survivor) {
              const prog = THREE.MathUtils.clamp(age / s.life, 0, 1)
              const op = 1 - THREE.MathUtils.smoothstep(prog, 0.32, 1)
              for (let m = 0; m < s.mats.length; m++) s.mats[m].opacity = op
              if (op <= 0.002 && s.mesh.visible) s.mesh.visible = false
            }
          }
        }
      }
    }

    const animate = () => {
      raf = requestAnimationFrame(animate)
      const t = clock.getElapsedTime()
      const dt = Math.min(0.05, Math.max(0.0005, t - last))
      last = t
      if (!inView && !shatter.active) return
      if (!safeMode) {
        try {
          update(dt, t)
        } catch (err) {
          safeMode = true
          if (!logged) {
            logged = true
            // eslint-disable-next-line no-console
            console.error('[drum3d] update failed — falling back to plain rendering', err)
          }
        }
      }
      try {
        renderer.render(scene, camera)
      } catch (err) {
        if (!logged) {
          logged = true
          // eslint-disable-next-line no-console
          console.error('[drum3d] render failed', err)
        }
      }
    }
    animate()

    /* ------------------------------------------------------- teardown */
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      clearWatchdogs() // a pending handoff must not fire post-unmount
      apiRef.current = null

      if (tl) tl.kill()
      gsap.killTweensOf(st)
      gsap.killTweensOf(uc)
      gsap.killTweensOf(crackState)
      gsap.killTweensOf(stageGroup.position)
      gsap.killTweensOf(stageGroup.rotation)
      for (let k = 0; k < localTweens.length; k++) localTweens[k].kill()
      for (let k = 0; k < parts.length; k++) {
        gsap.killTweensOf(parts[k].mat)
        gsap.killTweensOf(parts[k].rmat)
        gsap.killTweensOf(parts[k].mesh.position)
      }
      if (crackMesh) gsap.killTweensOf(crackMesh.material)
      scrollTrigger.kill()
      if (io) io.disconnect()

      dom.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('resize', onResize)

      for (let k = 0; k < shards.length; k++) {
        const s = shards[k]
        scene.remove(s.mesh)
        if (s.mesh.geometry) s.mesh.geometry.dispose()
        for (let m = 0; m < s.mats.length; m++) s.mats[m].dispose()
      }
      shards.length = 0
      if (stageMesh && stageMesh.geometry) stageMesh.geometry.dispose()
      if (stageMesh && stageMesh.material) stageMesh.material.dispose()
      if (crackMesh) {
        crackMesh.geometry.dispose()
        crackMesh.material.dispose()
      }
      for (let k = 0; k < trashGeo.length; k++) trashGeo[k].dispose()
      for (let k = 0; k < trashMat.length; k++) trashMat[k].dispose()
      for (let k = 0; k < trashTex.length; k++) trashTex[k].dispose()

      scene.clear()
      renderer.dispose()
      /* three r169's renderer.dispose() frees three's own caches but
       * NOT the WebGL context — that only happens whenever the GC eventually
       * collects the canvas. StrictMode double-mounts this scene, and every
       * drum -> project -> back round trip builds another one, so contexts pile
       * up. Chrome hard-caps ~16 per page and silently kills the OLDEST when
       * you exceed it, which would black out Skills' orrery and StageGallery
       * long before the drum itself misbehaves. Release it explicitly. */
      try {
        renderer.forceContextLoss()
      } catch (err) {
        /* WEBGL_lose_context unavailable — nothing more we can do */
      }
      if (dom.parentNode) dom.parentNode.removeChild(dom)

      releaseLenis() //
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, sig])

  /* ---- reset on resetKey change ---- */
  useEffect(() => {
    if (firstReset.current) {
      firstReset.current = false
      return
    }
    if (apiRef.current) apiRef.current.reset()
    else setPhase('idle')
  }, [resetKey])

  /* ------------------------------------------------------------ render */

  const safeActive = list.length ? Math.min(active, list.length - 1) : 0
  const current = list[safeActive]

  if (!list.length) {
    return <section className="drum3d" aria-label="Projects" />
  }

  if (reduced) {
    return (
      <section className="drum3d drum3d-flatroot" aria-label="Projects">
        <div className="drum3d-flatrow">
          {list.map((p) => (
            <button
              key={p.id}
              type="button"
              className="drum3d-flatcard"
              onClick={() => typeof onOpen === 'function' && onOpen(p.id)}
            >
              <img src={p.cover} alt={p.name} loading="lazy" />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      </section>
    )
  }

  const hidden = phase === 'idle' ? '0' : '1'

  return (
    <section className="drum3d" ref={rootRef} aria-label="Projects">
      <div className="drum3d-canvas" ref={mountRef} aria-hidden="true" />

      <div className="drum3d-ui" data-hide={hidden}>
        <div className="drum3d-hint">drag · scroll · click to open</div>
        <div className="drum3d-count">
          <b>{String(safeActive + 1).padStart(2, '0')}</b> / {String(list.length).padStart(2, '0')}
        </div>

        <button type="button" className="drum3d-view" onClick={() => apiRef.current && apiRef.current.open()}>
          <i className="drum3d-dot" />
          View
        </button>

        <div className="drum3d-dock">
          <img className="drum3d-thumb" src={current.cover} alt="" aria-hidden="true" />
          <div className="drum3d-meta">
            <div className="drum3d-eyebrow">Project</div>
            <div className="drum3d-name">{current.name}</div>
          </div>
          <div className="drum3d-arrows">
            <button
              type="button"
              className="drum3d-arrow"
              aria-label="Previous project"
              onClick={() => apiRef.current && apiRef.current.step(-1)}
            >
              ←
            </button>
            <button
              type="button"
              className="drum3d-arrow"
              aria-label="Next project"
              onClick={() => apiRef.current && apiRef.current.step(1)}
            >
              →
            </button>
          </div>
        </div>
      </div>

      <div className="drum3d-shattertitle" data-on={phase === 'shatter' ? '1' : '0'} aria-hidden={phase !== 'shatter'}>
        {current.name}
      </div>
    </section>
  )
}
