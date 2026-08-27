import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import gsap from 'gsap'
import { prefersReduced } from '../App.jsx'

/*
 * PHOENIX — the last thing on the page.
 *
 * State A  idle: the bird hangs in its column, wings beating on the GLB's own
 *          "Take 001" clip, turning about once every 21s with a slow bob and a
 * lazy roll, lit warm so it reads against the near-black section.
 * State B  click / Enter: the SAME canvas is promoted out of its inline box to
 * position:fixed over the whole viewport — no second WebGL context —
 * and the bird is re-placed under the exact pixels it already occupied
 * so the promotion is invisible. It then banks, accelerates up a
 * Catmull-Rom arc, sheds embers, shrinks toward the horizon and
 * dissolves past the top of the frame, while Lenis scrolls the page to
 *          0 on the *same* easing function over the *same* duration. Restores
 * itself afterwards and is repeatable indefinitely.
 *
 * Everything (renderer, GLB fetch) is built lazily the first time the section
 * comes within 200% of the viewport: this is the page's 4th GL context and it
 * must not cost anything until it is nearly on screen.
 */

/* ------------------------------------------------------------------ styles */

const CSS = `
.phx-root {
  position: relative; width: 100%; max-width: 100%; min-width: 0;
  display: flex; flex-direction: column; align-items: center; gap: 16px;
}

.phx-stage {
  position: relative; width: 100%; max-width: 100%; min-width: 0;
  /* reserved from first paint so the lazy canvas can never shift the layout */
  height: clamp(340px, 52vh, 580px);
}

/* the ember bed the bird sits in — CSS, so it costs no draw calls and it picks
 * up --glow, which the spotlight switch has already flipped to brass by here */
.phx-glow {
  position: absolute; inset: -14%; z-index: 0; pointer-events: none;
  background: radial-gradient(circle at 50% 47%, var(--glow) 0%, transparent 62%);
  opacity: .68;
  transition: opacity .45s ease, transform .45s ease;
}
.phx-glow::after {
  content: ''; position: absolute; inset: 27%;
  background: radial-gradient(circle at 50% 48%, var(--spotlight) 0%, transparent 58%);
  opacity: .11;
}

.phx-canvas { position: absolute; inset: 0; z-index: 1; }
.phx-canvas canvas { display: block; width: 100%; height: 100%; }

/* placeholder while nothing is loaded yet — a single faint ember, no jump */
.phx-seed {
  position: absolute; left: 50%; top: 50%; z-index: 1; pointer-events: none;
  width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px; border-radius: 999px;
  background: var(--accent); box-shadow: 0 0 20px 5px var(--glow);
  animation: phx-breathe 2.8s ease-in-out infinite;
}
@keyframes phx-breathe {
  0%, 100% { opacity: .3; transform: scale(.75); }
  50%      { opacity: .85; transform: scale(1.3); }
}

/* the real control: a button over the whole canvas, so Enter/Space and screen
 * readers get the identical flight and the focus ring lands somewhere visible */
.phx-hit {
  position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%;
  min-width: 44px; min-height: 44px; padding: 0; border: 0; border-radius: 16px;
  background: transparent; cursor: default; -webkit-tap-highlight-color: transparent;
}
.phx-hit:focus-visible { outline: 2px solid var(--accent-bright); outline-offset: 4px; }
.phx-hit:disabled { cursor: default; }
@media (hover: hover) and (pointer: fine) {
  .phx-hit:not(:disabled) { cursor: grab; }
  .phx-hit:not(:disabled):active { cursor: grabbing; }
}

.phx-cap {
  margin: 0; max-width: 34ch; text-align: center;
  font-family: var(--font-mono); font-size: clamp(10px, 1vw, 11.5px);
  letter-spacing: .16em; text-transform: uppercase; line-height: 1.75;
  color: var(--mist);
  transition: opacity .35s ease, transform .35s ease;
}

.phx-stage[data-hot="1"] .phx-glow { opacity: 1; transform: scale(1.07); }

/* flight — declared after the hover rule so it always wins the tie */
.phx-root[data-fly="1"] .phx-glow { opacity: 0; transform: scale(.86); }
.phx-root[data-fly="1"] .phx-cap  { opacity: 0; transform: translateY(6px); }
.phx-root[data-fly="1"] .phx-hit  { pointer-events: none; }

/* the promoted canvas. It is re-parented to <body> at the same moment this
 * class lands, so no ancestor transform/filter can capture the fixed box. */
canvas.phx-fly {
  position: fixed; inset: 0; width: 100vw; height: 100vh;
  z-index: 240; pointer-events: none;
}

/* no-canvas path: reduced motion, no WebGL, a very weak device, or a GLB that
 * refused to load. Same job, same tokens, zero GPU. */
.phx-flat {
  display: inline-flex; align-items: center; gap: 10px;
  min-height: 44px; padding: 12px 24px; border-radius: 999px;
  border: 1px solid var(--line); background: var(--moss); color: var(--ivory);
  font-family: var(--font-mono); font-size: 11px;
  letter-spacing: .22em; text-transform: uppercase; cursor: pointer;
  transition: background .3s ease, border-color .3s ease, color .3s ease;
}
.phx-flat:hover { background: var(--accent); border-color: var(--accent-bright); color: var(--ink); }
.phx-flat i { width: 5px; height: 5px; border-radius: 999px; background: var(--accent-bright); }
.phx-flat:hover i { background: var(--ink); }

@media (max-width: 860px) {
  .phx-stage { height: clamp(280px, 40vh, 380px); }
  .phx-cap { letter-spacing: .12em; }
}
@media (prefers-reduced-motion: reduce) {
  .phx-seed { animation: none; opacity: .55; }
}
`

let injected = false
function useStyles() {
  useEffect(() => {
    if (injected) return
    // a stale module flag after HMR would otherwise append a second <style>
    if (document.getElementById('phx-styles')) {
      injected = true
      return
    }
    const el = document.createElement('style')
    el.id = 'phx-styles'
    el.textContent = CSS
    document.head.appendChild(el)
    injected = true
  }, [])
}

/* ---------------------------------------------------------------- constants */

const MODEL_URL = '/models/phoenix.glb'
const CLIP_NAME = 'Take 001'

/** the model's longest animated axis, in world units, after normalising */
const FIT_SIZE = 2
const FIT_RADIUS = FIT_SIZE / 2
const FOV = 32
/** Share of the shorter axis of the stage the bird spans while idling.
 * Ceiling is set by the worst-case silhouette: because the bird yaws, its
 * projected half-width peaks at 1.175 (the wing diagonal) against a fit
 * radius of 1, so a square stage clips above FILL ~= 0.85. 0.84 keeps a
 * hair of margin at every realistic stage aspect (verified 0.9 - 1.6).
 * To make the bird bigger, grow .phx-stage — not this. */
const FILL = 0.84

/* Idle presentation: the bird faces the viewer and sways, rather than turning
 * a full circle (which left it showing its back most of the time). Drag adds
 * a free yaw on top so the whole model can still be inspected from any side. */
const SWAY = 0.42 // rad -> +/- 24 degrees off front-on
const SWAY_RATE = 0.34 // rad/s -> a full sway cycle every ~18s
const DRAG_SENS = 0.02 // rad of yaw per px -> a ~320px drag turns it fully round
const CLICK_SLOP = 7 // px of movement still counted as a click, not a drag

/* The model is normalised with its nose down -Z, because that is three's
 * "forward" and the flight path math depends on it. But the camera sits at
 * +Z looking toward -Z, so a nose on -Z points directly AWAY from the viewer:
 * at rest we were staring at the bird's back. This half turn is applied to the
 * idle yaw only — never to `fit` — so the flight keeps its -Z nose convention
 * and orients correctly along the curve. */
const FACE_CAM = Math.PI
const FLY_TIMESCALE = 1.6
const FLY_D_FINE = 2.4
const FLY_D_COARSE = 1.8
/** the embers keep burning for this long after the bird has gone */
const TAIL_S = 0.7

const EMBER_LIFT = 0.55
const EMBER_DRAG = 1.1

const AXIS_Z = new THREE.Vector3(0, 0, 1)

/* --------------------------------------------------------------- the easing */

/* ONE curve, handed verbatim to the flight tween and to Lenis, which is the
 * whole trick: the page and the bird are then samples of the same function on
 * the same gsap tick, so the ground really does rush away underneath it.
 *
 *   0..A   c * u^3                       a slow lean-in that accelerates
 * A..1   c + (1-c)(1 - (1-u)^P)        the rush, easing out near the top
 *
 * c is solved, not tuned, so the halves share a slope at A (C1-continuous):
 *   3c/A = (1-c)P/(1-A)   ->   c = A*P / (A*P + 3(1-A))
 */
const EASE_A = 0.42
const EASE_P = 2.4
const EASE_C = (EASE_A * EASE_P) / (EASE_A * EASE_P + 3 * (1 - EASE_A)) // 0.3668

function flightEase(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t
  if (x < EASE_A) {
    const u = x / EASE_A
    return EASE_C * u * u * u
  }
  const u = (x - EASE_A) / (1 - EASE_A)
  return EASE_C + (1 - EASE_C) * (1 - Math.pow(1 - u, EASE_P))
}

/* ---------------------------------------------------------------- utilities */

const clamp = THREE.MathUtils.clamp
/** frame-rate independent exponential approach */
const damp = (rate, dt) => 1 - Math.pow(1 - rate, Math.min(4, dt * 60))

function hasWebGL() {
  try {
    if (typeof window === 'undefined' || !window.WebGLRenderingContext) return false
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    if (!gl) return false
    // give the probe context straight back — this page is already close to the
    // browser's per-page context cap and must not burn one on a feature test
    const lose = gl.getExtension('WEBGL_lose_context')
    if (lose) lose.loseContext()
    return true
  } catch (err) {
    return false
  }
}

function tooWeak() {
  const n = typeof navigator !== 'undefined' ? navigator : null
  if (!n) return true
  if (typeof n.hardwareConcurrency === 'number' && n.hardwareConcurrency > 0 && n.hardwareConcurrency <= 2) return true
  if (typeof n.deviceMemory === 'number' && n.deviceMemory > 0 && n.deviceMemory <= 1) return true
  return false
}

function pickMode() {
  if (typeof window === 'undefined') return 'flat'
  if (prefersReduced()) return 'flat'
  if (!hasWebGL()) return 'flat'
  if (tooWeak()) return 'flat'
  return 'gl'
}

function toTop() {
  const lenis = typeof window !== 'undefined' ? window.__lenis : null
  if (lenis && typeof lenis.scrollTo === 'function') {
    try {
      lenis.scrollTo(0, { duration: 1.4, force: true })
      return
    } catch (err) {
      /* fall through to the native scroller */
    }
  }
  if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
}

/* ------------------------------------------------------------------ palette */

/** read the live design tokens off <body> so the bird matches whichever theme
 * the spotlight switch has landed on by the time the user gets here */
function readTokens() {
  const fallback = { brass: '#d9a441', spotlight: '#f6de9c', accent: '#12a66b', bright: '#46e3a2', ink: '#070b09' }
  if (typeof window === 'undefined') return fallback
  let cs
  try {
    cs = getComputedStyle(document.body)
  } catch (err) {
    return fallback
  }
  const get = (name, dflt) => {
    const v = cs.getPropertyValue(name)
    const s = v ? v.trim() : ''
    return s || dflt
  }
  return {
    brass: get('--brass', fallback.brass),
    spotlight: get('--spotlight', fallback.spotlight),
    accent: get('--accent', fallback.accent),
    bright: get('--accent-bright', fallback.bright),
    ink: get('--ink', fallback.ink),
  }
}

function setColor(target, css, fallbackHex) {
  // seed first: three's setStyle warns and leaves the colour untouched on an
  // unparseable token rather than throwing, so the seed IS the fallback
  target.set(fallbackHex)
  try {
    target.setStyle(css)
  } catch (err) {
    target.set(fallbackHex)
  }
  return target
}

function emberSprite() {
  const cv = document.createElement('canvas')
  cv.width = 64
  cv.height = 64
  const c = cv.getContext('2d')
  if (c) {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.32, 'rgba(255,255,255,.62)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/* ---------------------------------------------------------------- component */

export default function Phoenix({ caption = 'Click on the phoenix to go back to the top of the site.' }) {
  useStyles()

  const [mode] = useState(pickMode)
  const [armed, setArmed] = useState(false)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const [flying, setFlying] = useState(false)

  const rootRef = useRef(null)
  const stageRef = useRef(null)
  const mountRef = useRef(null)
  const apiRef = useRef(null)

  /* --------------------------------------------------- lazy arming (200%) */
  useEffect(() => {
    if (mode !== 'gl') return undefined
    const root = rootRef.current
    if (!root) return undefined
    if (typeof IntersectionObserver === 'undefined') {
      setArmed(true)
      return undefined
    }
    // `done` + an immediate disconnect: a second entry can never arm twice,
    // and the scene effect below is keyed on a boolean, so it cannot restart
    let done = false
    const io = new IntersectionObserver(
      (entries) => {
        if (done) return
        for (let i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            done = true
            io.disconnect()
            setArmed(true)
            return
          }
        }
      },
      { root: null, rootMargin: '200% 0px', threshold: 0 },
    )
    io.observe(root)
    return () => {
      done = true
      io.disconnect()
    }
  }, [mode])

  /* --------------------------------------------------------------- the scene */
  useEffect(() => {
    if (mode !== 'gl' || failed || !armed) return undefined
    const mount = mountRef.current
    const stage = stageRef.current
    if (!mount || !stage) return undefined

    let disposed = false
    let logged = false
    const warn = (msg, err) => {
      if (logged) return
      logged = true
      // eslint-disable-next-line no-console
      console.warn('[phoenix] ' + msg, err)
    }

    const coarse = !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const FLY_D = coarse ? FLY_D_COARSE : FLY_D_FINE
    const EM_MAX = coarse ? 84 : 168
    const EM_RATE = coarse ? 48 : 92
    const DPR_IDLE = coarse ? 1.5 : 1.75
    const DPR_FLY = coarse ? 1.25 : 1.35

    /* ------------------------------------------------------ renderer / scene */
    let W = 320
    let H = 240
    const readBox = () => {
      const r = mount.getBoundingClientRect()
      const w = Math.round(r.width) || mount.clientWidth || 0
      const h = Math.round(r.height) || mount.clientHeight || 0
      // a 0x0 column (display:none parent, first tick of a grid) must never
      // reach the camera — an aspect of 0/0 poisons the projection with NaN
      W = w > 0 && isFinite(w) ? w : 320
      H = h > 0 && isFinite(h) ? h : 240
    }
    readBox()

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.1, 400)

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch (err) {
      warn('could not create a WebGL renderer — falling back', err)
      setFailed(true)
      return undefined
    }
    renderer.setClearAlpha(0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.shadowMap.enabled = false
    const dom = renderer.domElement
    dom.setAttribute('aria-hidden', 'true')
    mount.appendChild(dom)

    const syncCam = () => {
      camera.updateMatrixWorld(true)
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
    }

    /* The bird is normalised to FIT_SIZE, so the framing is solved from the fov
     * instead of guessed: put the camera exactly far enough back that a sphere
     * of FIT_RADIUS fills FILL of the tighter viewport axis. Works at any
     * column width, and the bird can spin without ever clipping the frame. */
    const vHalf = (FOV * Math.PI) / 360
    const fitView = () => {
      readBox()
      const ar = W / H
      const hHalf = Math.atan(Math.tan(vHalf) * ar)
      const d = Math.max(FIT_RADIUS / Math.tan(vHalf), FIT_RADIUS / Math.tan(hHalf)) / FILL
      camera.aspect = ar
      camera.position.set(0, 0, d)
      camera.updateProjectionMatrix()
      camera.lookAt(0, 0, 0)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_IDLE))
      renderer.setSize(W, H, false)
      syncCam()
    }
    fitView()

    /* ---------------------------------------------------------------- lights */
    const tok = readTokens()
    const cKey = setColor(new THREE.Color(), tok.spotlight, '#f6de9c')
    const cFill = setColor(new THREE.Color(), tok.brass, '#d9a441')
    const cRim = setColor(new THREE.Color(), tok.accent, '#12a66b')
    const cInk = setColor(new THREE.Color(), tok.ink, '#070b09')
    const cBright = setColor(new THREE.Color(), tok.bright, '#46e3a2')

    const hemi = new THREE.HemisphereLight(cKey.getHex(), cInk.getHex(), 0.5)
    const key = new THREE.DirectionalLight(cKey.getHex(), 2.1)
    key.position.set(2.6, 3.4, 3.0)
    const fill = new THREE.DirectionalLight(cFill.getHex(), 1.45)
    fill.position.set(-2.8, -0.9, 1.6)
    const rim = new THREE.DirectionalLight(cRim.getHex(), 1.15)
    rim.position.set(-1.4, 1.2, -3.2)
    scene.add(hemi, key, fill, rim)

    const applyTokens = () => {
      const t = readTokens()
      setColor(cKey, t.spotlight, '#f6de9c')
      setColor(cFill, t.brass, '#d9a441')
      setColor(cRim, t.accent, '#12a66b')
      setColor(cInk, t.ink, '#070b09')
      setColor(cBright, t.bright, '#46e3a2')
      hemi.color.copy(cKey)
      hemi.groundColor.copy(cInk)
      key.color.copy(cKey)
      fill.color.copy(cFill)
      rim.color.copy(cRim)
    }

    // the spotlight switch toggles body.gold mid-scroll; re-read the tokens
    // when it does instead of sampling getComputedStyle every frame
    let themeMo = null
    if (typeof MutationObserver !== 'undefined') {
      themeMo = new MutationObserver(() => {
        if (disposed) return
        applyTokens()
      })
      themeMo.observe(document.body, { attributes: true, attributeFilter: ['class'] })
    }

    /* ---------------------------------------------------------------- embers */
    const emTex = emberSprite()
    const emPos = new Float32Array(EM_MAX * 3)
    const emCol = new Float32Array(EM_MAX * 3)
    const emBase = new Float32Array(EM_MAX * 3)
    const emVel = new Float32Array(EM_MAX * 3)
    const emLife = new Float32Array(EM_MAX)
    const emSpan = new Float32Array(EM_MAX)
    const emGeo = new THREE.BufferGeometry()
    emGeo.setAttribute('position', new THREE.BufferAttribute(emPos, 3))
    emGeo.setAttribute('color', new THREE.BufferAttribute(emCol, 3))
    const emMat = new THREE.PointsMaterial({
      size: 0.09,
      map: emTex,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      toneMapped: false,
    })
    const embers = new THREE.Points(emGeo, emMat)
    embers.frustumCulled = false // the pool is written by hand; no valid sphere
    embers.renderOrder = 6
    embers.visible = false
    scene.add(embers)
    let emCursor = 0

    const spawnEmber = (x, y, z, jitter) => {
      const i = emCursor
      emCursor = (emCursor + 1) % EM_MAX
      const i3 = i * 3
      emPos[i3] = x + (Math.random() - 0.5) * jitter
      emPos[i3 + 1] = y + (Math.random() - 0.5) * jitter
      emPos[i3 + 2] = z + (Math.random() - 0.5) * jitter
      const spread = jitter * 1.4
      emVel[i3] = (Math.random() - 0.5) * spread
      emVel[i3 + 1] = (Math.random() - 0.5) * spread
      emVel[i3 + 2] = (Math.random() - 0.5) * spread
      const m = Math.random()
      const src = m > 0.88 ? cBright : m > 0.45 ? cKey : cFill
      const b = 0.7 + Math.random() * 0.75
      emBase[i3] = src.r * b
      emBase[i3 + 1] = src.g * b
      emBase[i3 + 2] = src.b * b
      emSpan[i] = 0.5 + Math.random() * 0.42
      emLife[i] = emSpan[i]
    }

    const clearEmbers = () => {
      emLife.fill(0)
      emCol.fill(0)
      emGeo.attributes.color.needsUpdate = true
      embers.visible = false
    }

    /* --------------------------------------------------------------- the rig */
    // bird -> yaw -> fit -> gltf.scene.  bird carries the bob and the flight,
    // yaw carries the idle spin, fit carries the recentre + normalise + facing.
    const bird = new THREE.Group()
    const yaw = new THREE.Group()
    const fit = new THREE.Group()
    yaw.add(fit)
    bird.add(yaw)
    bird.visible = false
    scene.add(bird)

    /* ------------------------------------------------------------- the state */
    const st = {
      phase: 'idle', // idle | fly | tail
      t: 0,
      spin: 0,
      drag: 0, // yaw the visitor has dragged to, radians
      dragVel: 0, // carried through after release, so it coasts to a stop
      dragging: false,
      hot: false,
      hover: 0,
      fade: 1,
      tail: 0,
      bank: 0,
      lastP: 0,
      emit: 0,
      curve: null,
      flyD: FLY_D,
    }
    const flyVal = { p: 0 }
    const fadeVal = { v: 1 }
    let flyTween = null
    let fadeTween = null

    let mixer = null
    let model = null
    const modelMats = []

    /* scratch — nothing below allocates per frame */
    const vA = new THREE.Vector3()
    const vB = new THREE.Vector3()
    const vC = new THREE.Vector3()
    const vD = new THREE.Vector3()
    const vPrev = new THREE.Vector3()
    const upC = new THREE.Vector3(0, 1, 0)
    const axX = new THREE.Vector3()
    const axY = new THREE.Vector3()
    const axZ = new THREE.Vector3()
    const m4 = new THREE.Matrix4()
    const qT = new THREE.Quaternion()
    const qRoll = new THREE.Quaternion()

    /** NDC (x, y) at a given view-space depth -> world point */
    const pointAt = (nx, ny, depth, out) => {
      out.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize()
      vD.copy(out).transformDirection(camera.matrixWorldInverse)
      const dz = -vD.z
      const k = depth / (Math.abs(dz) > 1e-6 ? dz : 1e-6)
      return out.multiplyScalar(k).add(camera.position)
    }

    const applyFade = () => {
      const f = clamp(st.fade, 0, 1)
      for (let i = 0; i < modelMats.length; i++) {
        const m = modelMats[i]
        m.opacity = m.userData.phxOpacity * f
      }
      bird.visible = !!model && f > 0.004
    }

    /* ------------------------------------------------------------- the model */
    const loader = new GLTFLoader()
    loader.load(
      MODEL_URL,
      (gltf) => {
        if (disposed) return
        try {
          model = gltf.scene || (gltf.scenes && gltf.scenes[0])
          if (!model) throw new Error('glb contained no scene')

          model.traverse((o) => {
            if (!o.isMesh && !o.isSkinnedMesh) return
            // the wings leave the bind-pose sphere and the whole bird leaves the
            // frame during the flight; culling either would pop it out of sight
            o.frustumCulled = false
            o.castShadow = false
            o.receiveShadow = false
            const list = Array.isArray(o.material) ? o.material : [o.material]
            for (let i = 0; i < list.length; i++) {
              const m = list[i]
              if (!m || modelMats.indexOf(m) !== -1) continue
              if (!m.transparent) {
                m.transparent = true
                m.needsUpdate = true
              }
              m.userData.phxOpacity = typeof m.opacity === 'number' ? m.opacity : 1
              modelMats.push(m)
            }
          })

          mixer = new THREE.AnimationMixer(model)
          const clips = gltf.animations || []
          const clip = THREE.AnimationClip.findByName(clips, CLIP_NAME) || clips[0]
          if (clip) {
            const action = mixer.clipAction(clip)
            action.setLoop(THREE.LoopRepeat, Infinity)
            action.clampWhenFinished = false
            action.play()
            // pose frame 0 before measuring, so the box below is a real pose
            mixer.update(0)
          }

          /* Measure the asset instead of trusting it. The union of a few poses
           * across the clip is what gets recentred and normalised, so the
           * flapping wings can never grow out of the frame and none of the
           * numbers below depend on how the bird happened to be authored.
           *
           * Measured BEFORE it joins the rig, and that ordering is load-bearing:
           * gltf.scene arrives unparented with an identity transform, so this
           * reads a clean model-local box. The render loop has been spinning and
           * bobbing `yaw`/`bird` since the effect started — measure through them
           * and the recentre comes out wrong by however far the bird happened to
           * have turned while the 1.5MB glb was still downloading. */
          model.position.set(0, 0, 0)
          model.rotation.set(0, 0, 0)
          model.scale.setScalar(1)
          model.updateMatrixWorld(true)

          const box = new THREE.Box3()
          const one = new THREE.Box3()
          const samples = clip && clip.duration > 0 ? 5 : 1
          for (let i = 0; i < samples; i++) {
            if (clip && i > 0) {
              mixer.setTime((clip.duration * i) / samples)
              model.updateMatrixWorld(true)
            }
            try {
              one.setFromObject(model, true) // precise: follows the skin
            } catch (err) {
              one.setFromObject(model) // fall back to the bind-pose bounds
            }
            if (!one.isEmpty()) box.union(one)
          }
          if (clip) {
            mixer.setTime(0)
            model.updateMatrixWorld(true)
          }
          if (box.isEmpty()) box.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(1, 1, 1))

          const centre = box.getCenter(new THREE.Vector3())
          const size = box.getSize(new THREE.Vector3())
          const maxDim = Math.max(size.x, size.y, size.z) || 1

          // recentre first, then rotate: rotating an off-centre model about the
          // rig origin would swing it out of frame
          model.position.set(-centre.x, -centre.y, -centre.z)

          /* Which way is the nose? Ask the skeleton, not a magic number: glTF is
           * spec'd Y-up, so only the heading is unknown, and head-minus-tail
           * bones give it for any authoring orientation. Falls back to the
           * longest horizontal box axis if the rig has no recognisable names. */
          const head = new THREE.Vector3()
          const tail = new THREE.Vector3()
          let nHead = 0
          let nTail = 0
          let nBone = 0
          const wp = new THREE.Vector3()
          model.traverse((o) => {
            if (o.isBone) nBone++
          })
          model.traverse((o) => {
            // prefer the skeleton; only fall back to every node on a rigless glb
            if (nBone > 0 && !o.isBone) return
            const nm = o.name || ''
            if (/head|jaw|beak|neck/i.test(nm)) {
              o.getWorldPosition(wp)
              head.add(wp)
              nHead++
            } else if (/tail|pelvis|root/i.test(nm)) {
              o.getWorldPosition(wp)
              tail.add(wp)
              nTail++
            }
          })
          const fwd = new THREE.Vector3()
          if (nHead > 0 && nTail > 0) {
            fwd.copy(head.divideScalar(nHead)).sub(tail.divideScalar(nTail))
          }
          fwd.y = 0
          if (fwd.lengthSq() < 1e-8) fwd.set(size.x >= size.z ? 1 : 0, 0, size.x >= size.z ? 0 : 1)
          fwd.normalize()
          // rotate about Y so the nose ends up on -Z, three's "forward"
          fit.rotation.set(0, Math.PI - Math.atan2(fwd.x, fwd.z), 0)
          fit.scale.setScalar(FIT_SIZE / maxDim)
          // only now does it join the rig, with every number already solved
          fit.add(model)
          fit.updateMatrixWorld(true)

          st.fade = 0
          fadeVal.v = 0
          applyFade()
          fadeTween = gsap.to(fadeVal, {
            v: 1,
            duration: 0.7,
            ease: 'power2.out',
            onUpdate: () => {
              if (disposed || st.phase !== 'idle') return
              st.fade = fadeVal.v
              applyFade()
            },
          })

          setReady(true)
        } catch (err) {
          warn('could not prepare the model — falling back', err)
          setFailed(true)
        }
      },
      undefined,
      (err) => {
        if (disposed) return
        warn('could not load ' + MODEL_URL + ' — falling back', err)
        setFailed(true)
      },
    )

    /* ------------------------------------------------------------ the flight */
    const restore = () => {
      if (disposed) return
      st.phase = 'idle'
      st.tail = 0
      st.bank = 0
      st.lastP = 0
      st.emit = 0
      st.curve = null
      flyVal.p = 0
      if (mixer) mixer.timeScale = 1

      clearEmbers()

      // back into the column: same canvas, same context, just re-sized
      dom.classList.remove('phx-fly')
      if (dom.parentNode !== mount) mount.appendChild(dom)
      fitView()

      bird.position.set(0, 0, 0)
      bird.rotation.set(0, 0, 0)
      bird.scale.setScalar(1)
      // back to front-on, and forget whatever the visitor had dragged it to
      st.drag = 0
      st.dragVel = 0
      st.dragging = false
      yaw.rotation.set(0, FACE_CAM, 0)
      upC.set(0, 1, 0)

      st.fade = 0
      fadeVal.v = 0
      applyFade()
      if (fadeTween) fadeTween.kill()
      fadeTween = gsap.to(fadeVal, {
        v: 1,
        duration: 0.55,
        ease: 'power2.out',
        onUpdate: () => {
          if (disposed || st.phase !== 'idle') return
          st.fade = fadeVal.v
          applyFade()
        },
      })

      setFlying(false)
    }

    const startFlight = () => {
      if (disposed || st.phase !== 'idle' || !model) return
      st.phase = 'fly'
      st.hot = false
      stage.removeAttribute('data-hot')
      setFlying(true)

      // if the entry fade is still running, land it now — the flight owns the
      // opacity from here and must not inherit a half-faded bird
      if (fadeTween) {
        fadeTween.kill()
        fadeTween = null
      }
      fadeVal.v = 1
      st.fade = 1
      applyFade()

      /* Fold the idle spin into the bird's own orientation and zero the spin
       * group. worldQ = birdQ * yawQ, so this is a no-op on screen — but it
       * leaves a single quaternion for the flight to slerp away from. */
      bird.quaternion.multiply(yaw.quaternion)
      yaw.rotation.set(0, 0, 0)

      /* --- where the bird is, in CSS pixels, right now --- */
      syncCam()
      const rect = dom.getBoundingClientRect()
      const rw = rect.width || W
      const rh = rect.height || H
      vA.copy(bird.position).project(camera)
      const sx = rect.left + (vA.x * 0.5 + 0.5) * rw
      const sy = rect.top + (-vA.y * 0.5 + 0.5) * rh
      const d0 = -vB.copy(bird.position).applyMatrix4(camera.matrixWorldInverse).z

      /* --- promote the SAME canvas to the viewport --- */
      const vw = Math.max(1, window.innerWidth || document.documentElement.clientWidth || rw)
      const vh = Math.max(1, window.innerHeight || document.documentElement.clientHeight || rh)
      dom.classList.add('phx-fly')
      // to <body>, so no ancestor transform/filter can capture position:fixed
      document.body.appendChild(dom)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_FLY))
      renderer.setSize(vw, vh, false)
      camera.aspect = vw / vh
      camera.updateProjectionMatrix()
      syncCam()

      /* --- put it back under exactly the same pixels ---
       * Vertical fov is unchanged, so px-per-world-unit is (pxHeight / depth)
       * up to a constant: scaling the depth by the pixel-height ratio keeps the
       * bird the same size on screen, and unprojecting its old screen point at
       * that depth keeps it in the same place. Nothing about the model moves,
       * so the promotion cannot show a seam. */
      const k = vh / Math.max(1, rh)
      const dFly = d0 * k
      const nx0 = (sx / vw) * 2 - 1
      const ny0 = 1 - (sy / vh) * 2
      pointAt(nx0, ny0, dFly, vA)
      bird.position.copy(vA)
      vPrev.copy(vA)

      /* --- the arc: up, across toward the frame's centre, and away --- */
      const sgn = nx0 > 0 ? -1 : 1
      st.curve = new THREE.CatmullRomCurve3(
        [
          pointAt(nx0, ny0, dFly, new THREE.Vector3()),
          pointAt(nx0 + sgn * 0.06, ny0 + 0.42, dFly * 1.06, new THREE.Vector3()),
          pointAt(nx0 + sgn * 0.3, ny0 + 1.08, dFly * 1.34, new THREE.Vector3()),
          pointAt(nx0 + sgn * 0.48, ny0 + 1.9, dFly * 2.0, new THREE.Vector3()),
          pointAt(nx0 + sgn * 0.42, ny0 + 2.8, dFly * 3.1, new THREE.Vector3()),
        ],
        false,
        'centripetal',
        0.5,
      )
      // warm the arc-length table now rather than on the first flight frame
      st.curve.arcLengthDivisions = 220
      try {
        st.curve.getLengths()
      } catch (err) {
        /* the LUT will be built lazily instead */
      }

      /* Size the embers off the promoted framing so they read the same on any
       * screen. three's point shader is  px = size * (cssHeight / 2) / depth
       * (no fov term), so 11 css px at the start depth solves directly. Embers
       * dropped early then shrink honestly as the bird climbs away from them. */
      emMat.size = clamp((11 * 2 * dFly) / vh, 0.01, 4)

      upC.set(0, 1, 0)
      st.bank = 0
      st.lastP = 0
      st.emit = 0
      flyVal.p = 0
      if (mixer) mixer.timeScale = FLY_TIMESCALE

      if (flyTween) flyTween.kill()
      flyTween = gsap.to(flyVal, {
        p: 1,
        duration: st.flyD,
        ease: flightEase,
        onComplete: () => {
          if (disposed || st.phase !== 'fly') return
          st.phase = 'tail'
          st.tail = 0
        },
      })

      /* the page leaves on the same function over the same duration */
      const lenis = window.__lenis
      let scrolled = false
      if (lenis && typeof lenis.scrollTo === 'function') {
        try {
          lenis.scrollTo(0, { duration: st.flyD, force: true, lock: true, easing: flightEase })
          scrolled = true
        } catch (err) {
          warn('lenis.scrollTo refused the flight — using the native scroller', err)
        }
      }
      if (!scrolled) window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    apiRef.current = {
      fly: startFlight,
      hover: (on) => {
        if (disposed || st.phase !== 'idle') return
        st.hot = !!on && !coarse
        // owned imperatively, never rendered by React, so a re-render mid-hover
        // cannot clobber it
        if (st.hot) stage.setAttribute('data-hot', '1')
        else stage.removeAttribute('data-hot')
      },
      /* --- drag to turn the bird -------------------------------------- */
      dragStart: () => {
        if (disposed || st.phase !== 'idle') return
        st.dragging = true
        st.dragVel = 0
      },
      dragBy: (dx, dtMs) => {
        if (disposed || !st.dragging || st.phase !== 'idle') return
        const d = dx * DRAG_SENS
        st.drag += d
        // velocity in rad/s, so a flick keeps spinning briefly after release
        if (dtMs > 0) st.dragVel = (d / dtMs) * 1000
      },
      dragEnd: () => {
        if (disposed) return
        st.dragging = false
        // cap the throw so a violent flick can't spin it into a blur
        st.dragVel = Math.max(-9, Math.min(9, st.dragVel))
      },
    }

    /* ---------------------------------------------------------- visibility */
    let onScreen = true
    let tabVisible = !document.hidden
    const visIO =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              for (let i = 0; i < entries.length; i++) onScreen = entries[i].isIntersecting
            },
            { threshold: 0.01 },
          )
        : null
    if (visIO) visIO.observe(stage)
    const onVis = () => {
      tabVisible = !document.hidden
    }
    document.addEventListener('visibilitychange', onVis)

    /* -------------------------------------------------------------- resize */
    const layout = () => {
      if (disposed) return
      if (st.phase === 'idle') {
        fitView()
        return
      }
      const vw = Math.max(1, window.innerWidth || 1)
      const vh = Math.max(1, window.innerHeight || 1)
      renderer.setSize(vw, vh, false)
      camera.aspect = vw / vh
      camera.updateProjectionMatrix()
      syncCam()
    }
    let ro = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => layout())
      ro.observe(mount)
    }
    window.addEventListener('resize', layout)

    /* ---------------------------------------------------------- render loop */
    const clock = new THREE.Clock()
    let raf = 0
    let broken = false

    const stepEmbers = (dt, tailK) => {
      let alive = false
      for (let i = 0; i < EM_MAX; i++) {
        if (emLife[i] <= 0) continue
        emLife[i] -= dt
        const i3 = i * 3
        if (emLife[i] <= 0) {
          emCol[i3] = 0
          emCol[i3 + 1] = 0
          emCol[i3 + 2] = 0
          continue
        }
        alive = true
        emVel[i3 + 1] += EMBER_LIFT * dt
        emPos[i3] += emVel[i3] * dt
        emPos[i3 + 1] += emVel[i3 + 1] * dt
        emPos[i3 + 2] += emVel[i3 + 2] * dt
        const drag = 1 - Math.min(0.9, EMBER_DRAG * dt)
        emVel[i3] *= drag
        emVel[i3 + 1] *= drag
        emVel[i3 + 2] *= drag
        const f = emLife[i] / (emSpan[i] || 1)
        const g = f * f * (0.55 + 0.45 * f) * tailK
        emCol[i3] = emBase[i3] * g
        emCol[i3 + 1] = emBase[i3 + 1] * g
        emCol[i3 + 2] = emBase[i3 + 2] * g
      }
      emGeo.attributes.position.needsUpdate = true
      emGeo.attributes.color.needsUpdate = true
      embers.visible = alive
      return alive
    }

    const update = (dt) => {
      st.t += dt
      if (mixer) mixer.update(dt)

      if (st.phase === 'idle') {
        /* Sway around front-on instead of spinning a full circle. A continuous
         * revolution meant the bird spent most of its time showing its back or
         * a side; now it presents its front and turns just far enough to read
         * as three-dimensional. Dragging adds an offset on top, so the visitor
         * can turn it all the way round and inspect it, and it stays where
         * they left it. */
        if (!st.dragging) {
          // coast to a stop after a flick
          st.drag += st.dragVel * dt
          st.dragVel *= Math.pow(0.0015, dt)
          if (Math.abs(st.dragVel) < 0.002) st.dragVel = 0
        }
        st.spin = Math.sin(st.t * SWAY_RATE) * SWAY
        yaw.rotation.set(0, FACE_CAM + st.spin + st.drag, 0)
        // bob + a lazy roll and pitch, so it reads alive rather than motorised
        bird.position.set(0, Math.sin(st.t * 0.85) * 0.085, 0)
        bird.rotation.set(Math.sin(st.t * 0.53) * 0.045, 0, Math.sin(st.t * 0.71) * 0.07)
        const want = st.hot ? 1 : 0
        st.hover += (want - st.hover) * damp(0.11, dt)
        bird.scale.setScalar(1 + st.hover * 0.05)
        const li = 1 + st.hover * 0.45
        key.intensity = 2.1 * li
        fill.intensity = 1.45 * li
        rim.intensity = 1.15 * li
        if (embers.visible) stepEmbers(dt, 1)
        return
      }

      if (st.phase === 'fly') {
        const p = clamp(flyVal.p, 0, 1)
        const curve = st.curve
        if (!curve) return

        curve.getPointAt(p, vA)
        bird.position.copy(vA)

        /* orientation straight off the curve. A carried "up" is projected
         * perpendicular to the tangent every frame (parallel transport) rather
         * than using lookAt with a fixed up — climbing near-vertically would
         * make that degenerate and spin the bird on its axis. */
        curve.getTangentAt(p, vB)
        if (vB.lengthSq() < 1e-10) vB.set(0, 1, 0)
        axZ.copy(vB).multiplyScalar(-1) // nose is -Z
        upC.addScaledVector(axZ, -upC.dot(axZ))
        if (upC.lengthSq() < 1e-6) {
          upC.set(0, 0, 1).addScaledVector(axZ, -axZ.z)
          if (upC.lengthSq() < 1e-6) upC.set(1, 0, 0).addScaledVector(axZ, -axZ.x)
        }
        upC.normalize()
        axX.crossVectors(upC, axZ).normalize()
        axY.crossVectors(axZ, axX)
        m4.makeBasis(axX, axY, axZ)
        qT.setFromRotationMatrix(m4)

        // bank into the turn: how much the tangent is about to swing sideways
        curve.getTangentAt(Math.min(1, p + 0.06), vC)
        const turn = vC.x - vB.x
        st.bank += (clamp(-turn * 3.4, -0.9, 0.9) - st.bank) * damp(0.12, dt)
        qRoll.setFromAxisAngle(AXIS_Z, st.bank)
        qT.multiply(qRoll)
        bird.quaternion.slerp(qT, damp(0.17, dt))

        // the hover perk relaxes away under cover of the perspective shrink
        st.hover += (0 - st.hover) * damp(0.1, dt)
        bird.scale.setScalar(1 + st.hover * 0.05)

        st.fade = 1 - THREE.MathUtils.smoothstep(p, 0.62, 0.985)
        applyFade()

        // embers, spawned along the segment actually travelled this frame so a
        // fast pass does not leave gaps
        const dp = p - st.lastP
        st.lastP = p
        const speedK = dt > 0 ? clamp((dp / dt) * st.flyD, 0.15, 2.6) : 0
        const gate = p < 0.88 ? 1 : 0
        st.emit += dt * EM_RATE * speedK * gate
        let n = Math.floor(st.emit)
        if (n > 0) {
          st.emit -= n
          if (n > 24) n = 24
          for (let i = 0; i < n; i++) {
            const a = (i + 1) / n
            vC.copy(vPrev).lerp(vA, a)
            spawnEmber(vC.x, vC.y, vC.z, 0.34)
          }
        }
        vPrev.copy(vA)
        stepEmbers(dt, 1)
        return
      }

      /* tail — the bird is gone, the last embers burn out, then we restore */
      st.tail += dt
      st.fade = 0
      applyFade()
      const tailK = clamp(1 - st.tail / TAIL_S, 0, 1)
      const alive = stepEmbers(dt, tailK)
      if (st.tail >= TAIL_S || !alive) restore()
    }

    const animate = () => {
      raf = requestAnimationFrame(animate)
      // drained every frame so a hidden tab cannot bank up a huge delta and
      // snap the wing cycle forward when it comes back
      const dt = Math.min(0.05, clock.getDelta())
      const flying_ = st.phase !== 'idle'
      if (!flying_ && (!onScreen || !tabVisible)) return
      if (!broken) {
        try {
          update(dt)
        } catch (err) {
          broken = true
          warn('update failed — holding the last pose', err)
        }
      }
      try {
        renderer.render(scene, camera)
      } catch (err) {
        warn('render failed', err)
      }
    }
    // started exactly once; pausing happens inside the loop, never by
    // cancelling and re-issuing, so a second observer callback cannot double it
    animate()

    /* ------------------------------------------------------------- teardown */
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      apiRef.current = null

      if (flyTween) flyTween.kill()
      if (fadeTween) fadeTween.kill()
      gsap.killTweensOf(flyVal)
      gsap.killTweensOf(fadeVal)

      if (visIO) visIO.disconnect()
      if (ro) ro.disconnect()
      if (themeMo) themeMo.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('resize', layout)

      if (mixer) {
        mixer.stopAllAction()
        if (model) mixer.uncacheRoot(model)
        mixer = null
      }

      // everything inside the GLB, plus everything we made ourselves
      if (model) {
        model.traverse((o) => {
          if (o.geometry) o.geometry.dispose()
          const list = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
          for (let i = 0; i < list.length; i++) {
            const m = list[i]
            for (const slot in m) {
              const v = m[slot]
              if (v && v.isTexture) v.dispose()
            }
            m.dispose()
          }
        })
        if (model.parent) model.parent.remove(model)
        model = null
      }
      modelMats.length = 0
      emGeo.dispose()
      emMat.dispose()
      emTex.dispose()
      scene.clear()

      renderer.dispose()
      /* dispose() frees three's caches but NOT the GL context — without this the
       * browser's ~16-per-page cap is reached after a few StrictMode remounts
       * and the other 3D sections start going black instead of this one. */
      try {
        renderer.forceContextLoss()
      } catch (err) {
        /* WEBGL_lose_context unavailable — nothing further we can do */
      }
      // the canvas may be parked on <body> if we were torn down mid-flight
      if (dom.parentNode) dom.parentNode.removeChild(dom)
    }
  }, [mode, armed, failed])

  /* -------------------------------------------------------------- rendering */

  const onFly = () => {
    const api = apiRef.current
    if (api && api.fly) api.fly()
    else toTop()
  }

  /* Drag turns the bird; a clean press flies. The pointer is captured on the
   * button so a drag that wanders off the canvas still tracks, and `moved`
   * decides afterwards which gesture it was — that's why the flight is fired
   * from onClick rather than onPointerUp: keyboard Enter/Space still lands
   * here, and `moved` is false for it. */
  const dragRef = useRef({ id: null, x: 0, moved: 0, t: 0 })

  const onPointerDown = (e) => {
    const api = apiRef.current
    if (!api || !api.dragStart) return
    dragRef.current = { id: e.pointerId, x: e.clientX, moved: 0, t: e.timeStamp }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    api.dragStart()
  }

  const onPointerMove = (e) => {
    const d = dragRef.current
    const api = apiRef.current
    if (d.id !== e.pointerId || !api || !api.dragBy) return
    const dx = e.clientX - d.x
    d.moved += Math.abs(dx)
    api.dragBy(dx, e.timeStamp - d.t)
    d.x = e.clientX
    d.t = e.timeStamp
  }

  const onPointerUp = (e) => {
    const d = dragRef.current
    if (d.id !== e.pointerId) return
    d.id = null
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* ignore */ }
    if (apiRef.current && apiRef.current.dragEnd) apiRef.current.dragEnd()
  }

  const onClickHit = () => {
    // a real drag must not launch the flight
    if (dragRef.current.moved > CLICK_SLOP) {
      dragRef.current.moved = 0
      return
    }
    onFly()
  }

  if (mode !== 'gl' || failed) {
    return (
      <div className="phx-root" ref={rootRef}>
        <button type="button" className="phx-flat" onClick={toTop} data-hover>
          <i />
          Back to the top ↑
        </button>
      </div>
    )
  }

  return (
    <div className="phx-root" ref={rootRef} data-fly={flying ? '1' : '0'}>
      <div className="phx-stage" ref={stageRef}>
        <div className="phx-glow" aria-hidden="true" />
        {!ready && <div className="phx-seed" aria-hidden="true" />}
        <div className="phx-canvas" ref={mountRef} aria-hidden="true" />
        {/* Never disabled while flying: that would blur it mid-flight and lose
            the keyboard user's place. The CSS kills pointer-events and
            startFlight() refuses to re-enter, which is the real lock. */}
        <button
          type="button"
          className="phx-hit"
          aria-label="Fly back to the top of the page. Drag to turn the phoenix."
          aria-busy={flying ? 'true' : undefined}
          disabled={!ready}
          onClick={onClickHit}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onLostPointerCapture={onPointerUp}
          onPointerEnter={() => apiRef.current && apiRef.current.hover(true)}
          onPointerLeave={() => apiRef.current && apiRef.current.hover(false)}
          onFocus={() => apiRef.current && apiRef.current.hover(true)}
          onBlur={() => apiRef.current && apiRef.current.hover(false)}
        />
      </div>
      <p className="phx-cap">{caption}</p>
    </div>
  )
}
