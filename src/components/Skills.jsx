import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { SKILLS } from '../data/content.js'
import { prefersReduced } from '../App.jsx'

/*
 * SKILLS — "The Orrery"
 *
 * Each of the six categories is a lit, textured planet. Its skills orbit it
 * as glossy logo tiles. Drag to wander the system, click a planet (or a
 * category chip) to focus it, click a skill to open a 3D carousel that steps
 * through that category's logos one by one. Pale shooting stars drift past a
 * field of small white stars.
 *
 * Reads SKILLS.books from content.js (id, title, tint, items[{name, logo, line}]).
 */

// brighter accent per category (content.js tints are deep; these read as planets)
const TINTS = { languages:'#12a66b', web:'#2f8fd4', data:'#d9a441', db:'#3fb0a8', tools:'#c98a4b', design:'#d0567f' }

const CSS = `
.orrery { position:relative; width:100%; height:100svh; min-height:600px; overflow:hidden;
  background:radial-gradient(ellipse 120% 90% at 50% 12%, #0c1712, #070b09 60%, #040605);
  color:var(--ivory); user-select:none; touch-action:none; }
.orrery-canvas { position:absolute; inset:0; z-index:0; }
.orrery-canvas canvas { display:block; }
.orr-ui { position:absolute; z-index:3; }
.orr-head { top:clamp(20px,4.4vh,44px); left:0; width:100%; text-align:center; pointer-events:none; padding:0 20px; }
.orr-eyebrow { display:inline-flex; align-items:center; gap:10px; font-family:var(--font-mono); font-size:12px;
  letter-spacing:.22em; text-transform:uppercase; color:var(--mist); text-shadow:0 1px 12px rgba(0,0,0,.7); }
.orr-eyebrow .dia { color:var(--accent-bright); }
.orr-title { margin:12px 0 0; font-family:var(--font-display); font-weight:800; text-transform:uppercase;
  font-size:clamp(2.2rem,6vw,4.6rem); line-height:.94; letter-spacing:-.02em; color:var(--ivory); text-shadow:0 3px 26px rgba(0,0,0,.6); }
.orr-sub { margin:10px auto 0; max-width:44ch; font-family:var(--font-stage); font-style:italic;
  font-size:clamp(1rem,1.7vw,1.3rem); color:var(--mist); text-shadow:0 1px 14px rgba(0,0,0,.6); }
.orr-active { left:clamp(20px,5vw,64px); bottom:clamp(90px,16vh,130px); pointer-events:none; }
.orr-active-eyebrow { font-family:var(--font-mono); font-size:11px; letter-spacing:.16em; text-transform:uppercase;
  color:var(--accent-bright); text-shadow:0 1px 10px rgba(0,0,0,.8); }
.orr-active-name { margin-top:6px; font-family:var(--font-display); font-weight:800; text-transform:uppercase;
  font-size:clamp(1.4rem,3vw,2.4rem); line-height:1; letter-spacing:-.01em; text-shadow:0 2px 22px rgba(0,0,0,.75); }
.orr-active-count { margin-top:8px; font-family:var(--font-mono); font-size:12px; color:var(--mist); }
.orr-tip { z-index:4; left:0; top:0; opacity:0; transform:translate(-50%,calc(-100% - 16px)); pointer-events:none;
  transition:opacity .18s ease; max-width:240px; }
.orr-tip-inner { background:rgba(7,11,9,.82); backdrop-filter:blur(10px); border:1px solid rgba(70,227,162,.3);
  border-radius:10px; padding:10px 14px; box-shadow:0 14px 40px rgba(0,0,0,.5); }
.orr-tip-name { font-family:var(--font-display); font-weight:700; font-size:15px; letter-spacing:-.01em; color:var(--ivory); }
.orr-tip-line { margin-top:4px; font-size:12px; line-height:1.45; color:var(--mist); }
.orr-foot { bottom:clamp(18px,3.4vh,34px); left:50%; transform:translateX(-50%); display:flex; flex-direction:column;
  align-items:center; gap:12px; width:min(96vw,900px); padding:0 16px; }
.orr-chips { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; }
.orr-chips button { font-family:var(--font-mono); font-size:11px; padding:7px 13px; border-radius:999px; cursor:pointer;
  white-space:nowrap; background:transparent; color:var(--mist); border:1px solid var(--line); transition:all .3s; }
.orr-hint { font-family:var(--font-mono); font-size:9.5px; letter-spacing:.16em; text-transform:uppercase;
  color:var(--mist); text-shadow:0 1px 10px rgba(0,0,0,.7); animation:orr-bounce 1.9s ease-in-out infinite; }
@keyframes orr-bounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(5px)} }
.orr-detail { position:absolute; inset:0; z-index:6; opacity:0; visibility:hidden; transition:opacity .45s ease; pointer-events:none; }
.orr-detail.open { opacity:1; visibility:visible; pointer-events:auto; }
.orr-detail-close { position:absolute; top:clamp(18px,3.4vh,30px); right:clamp(18px,5vw,44px); font-family:var(--font-mono);
  font-size:11px; letter-spacing:.08em; color:var(--ivory); background:rgba(7,11,9,.6); border:1px solid rgba(239,234,224,.18);
  border-radius:999px; padding:9px 16px; cursor:pointer; backdrop-filter:blur(8px); }
.orr-detail-info { position:absolute; left:50%; bottom:clamp(58px,12vh,110px); transform:translateX(-50%); text-align:center;
  width:min(90vw,600px); padding:0 16px; }
.orr-detail-eyebrow { font-family:var(--font-mono); font-size:11px; letter-spacing:.16em; text-transform:uppercase;
  color:var(--accent-bright); text-shadow:0 1px 12px rgba(0,0,0,.8); }
.orr-detail-name { margin-top:8px; font-family:var(--font-display); font-weight:800; text-transform:uppercase;
  font-size:clamp(1.7rem,4vw,3rem); line-height:1; letter-spacing:-.015em; text-shadow:0 2px 24px rgba(0,0,0,.8); }
.orr-detail-line { margin:12px auto 0; max-width:46ch; font-size:clamp(.95rem,1.5vw,1.12rem); line-height:1.55;
  color:#c7d3cb; text-shadow:0 1px 16px rgba(0,0,0,.8); }
.orr-detail-nav { display:flex; gap:10px; justify-content:center; margin-top:22px; }
.orr-detail-nav button { font-family:var(--font-mono); font-size:12px; border-radius:999px; padding:9px 18px; cursor:pointer; }
.orr-detail-prev { color:var(--ivory); background:rgba(7,11,9,.5); border:1px solid rgba(239,234,224,.18); backdrop-filter:blur(8px); }
.orr-detail-next { color:var(--ink); background:var(--accent-bright); border:1px solid var(--accent-bright); }

/* reduced-motion / no-webgl fallback */
.orr-flat { position:relative; padding:clamp(90px,14vh,160px) var(--pad); }
.orr-flat-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:clamp(20px,3vw,40px); margin-top:40px; }
.orr-flat-cat h3 { font-family:var(--font-display); font-weight:800; text-transform:uppercase; font-size:1.3rem; margin-bottom:14px; }
.orr-flat-cat ul { list-style:none; padding:0; margin:0; display:flex; flex-wrap:wrap; gap:8px; }
.orr-flat-cat li { font-family:var(--font-mono); font-size:12px; padding:6px 12px; border:1px solid var(--line); border-radius:999px; color:var(--mist); }
`

let injected = false
function useStyles() {
  useEffect(() => {
    if (injected) return
    const el = document.createElement('style')
    el.id = 'orrery-styles'; el.textContent = CSS
    document.head.appendChild(el); injected = true
  }, [])
}

/* ---------- procedural textures ---------- */
function planetTex(tint) {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d'); const base = new THREE.Color(tint); const hex = (cl) => '#' + cl.getHexString()
  const dark = base.clone().multiplyScalar(0.32), light = base.clone().lerp(new THREE.Color(0xffffff), 0.4)
  g.fillStyle = hex(base); g.fillRect(0, 0, W, H)
  for (let i = 0; i < 300; i++) {
    const x = Math.random() * W, y = Math.random() * H, r = 6 + Math.random() * 48
    const cl = Math.random() < 0.5 ? dark : light
    g.globalAlpha = 0.05 + Math.random() * 0.14
    const rg = g.createRadialGradient(x, y, 0, x, y, r)
    rg.addColorStop(0, hex(cl)); rg.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 6.28); g.fill()
  }
  g.globalAlpha = 1
  for (let y = 0; y < H; y += 2) { if (Math.random() < 0.32) { g.fillStyle = 'rgba(0,0,0,' + (0.02 + Math.random() * 0.05) + ')'; g.fillRect(0, y, W, 1) } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c)
}
function starTex() {
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.9)')
  gr.addColorStop(0.5, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.fillRect(0, 0, S, S); return new THREE.CanvasTexture(c)
}
function streakTex() {
  const W = 256, H = 16, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')
  const gr = g.createLinearGradient(0, 0, W, 0)
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.35)')
  gr.addColorStop(0.95, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.fillRect(0, H * 0.36, W, H * 0.28); return new THREE.CanvasTexture(c)
}
function ringTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 8; const g = c.getContext('2d')
  const gr = g.createLinearGradient(0, 0, 512, 0)
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 512, 8)
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t
}
function orbTex(tint, logoUrl) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
  const draw = (img) => {
    g.clearRect(0, 0, S, S)
    const m = 26, x = m, y = m, w = S - 2 * m, h = S - 2 * m, r = 52
    g.save(); g.filter = 'blur(9px)'; rr(x, y + 8, w, h, r); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fill(); g.restore()
    const grd = g.createLinearGradient(0, y, 0, y + h)
    grd.addColorStop(0, '#28322d'); grd.addColorStop(0.5, '#141b17'); grd.addColorStop(1, '#080c0a')
    rr(x, y, w, h, r); g.fillStyle = grd; g.fill()
    g.save(); rr(x, y, w, h, r); g.clip()
    const gl = g.createLinearGradient(0, y, 0, y + h * 0.52)
    gl.addColorStop(0, 'rgba(255,255,255,0.34)'); gl.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gl; g.fillRect(x, y, w, h * 0.52); g.restore()
    rr(x + 1.5, y + 1.5, w - 3, h - 3, r - 1); g.lineWidth = 3; g.strokeStyle = tint; g.globalAlpha = 0.85; g.stroke(); g.globalAlpha = 1
    rr(x, y, w, h, r); g.lineWidth = 1.5; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke()
    if (img) { const pad = 64, mw = S - 2 * pad, mh = S - 2 * pad, ar = img.width / img.height; let dw = mw, dh = mw / ar; if (dh > mh) { dh = mh; dw = mh * ar } g.drawImage(img, (S - dw) / 2, (S - dh) / 2, dw, dh) }
    tex.needsUpdate = true
  }
  draw(null); const im = new Image(); im.onload = () => draw(im); im.src = logoUrl
  return tex
}

export default function Skills() {
  const rootRef = useRef(null)
  const canvasRef = useRef(null)
  const chipsRef = useRef(null)
  const tipRef = useRef(null); const tipNameRef = useRef(null); const tipLineRef = useRef(null)
  const nameRef = useRef(null); const countRef = useRef(null)
  const detailRef = useRef(null); const dEyebrowRef = useRef(null); const dNameRef = useRef(null); const dLineRef = useRef(null)
  const reduced = prefersReduced()
  useStyles()

  useEffect(() => {
    if (reduced) return
    const CATS = SKILLS.books.map((b) => ({ id: b.id, title: b.title, tint: TINTS[b.id] || b.tint, items: b.items }))
    const wrap = canvasRef.current
    let W = wrap.clientWidth || window.innerWidth
    let H = wrap.clientHeight || Math.max(600, window.innerHeight)

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x05070a, 0.012)
    const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 400)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(W, H); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    wrap.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0x53636e, 0.5))
    const key = new THREE.DirectionalLight(0xfff2d8, 1.2); key.position.set(7, 5, 9); scene.add(key)
    const rim = new THREE.DirectionalLight(0x88aaff, 0.35); rim.position.set(-9, -3, -7); scene.add(rim)

    const gTex = glowTex(), sTex = starTex(), rTex = ringTex()

    // starfield — small white glossy dots
    const starLayers = []
    const makeStars = (count, radMin, radMax, size, opacity) => {
      const pos = new Float32Array(count * 3), col = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        const r = radMin + Math.random() * (radMax - radMin), th = Math.random() * 6.28, ph = Math.acos(2 * Math.random() - 1)
        pos[i * 3] = r * Math.sin(ph) * Math.cos(th); pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th); pos[i * 3 + 2] = r * Math.cos(ph)
        const b = 0.82 + Math.random() * 0.18; col[i * 3] = b; col[i * 3 + 1] = b; col[i * 3 + 2] = Math.min(1, b + 0.02)
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
      const mat = new THREE.PointsMaterial({ map: sTex, size, sizeAttenuation: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true })
      const pts = new THREE.Points(geo, mat); scene.add(pts); starLayers.push({ pts, mat, base: opacity })
    }
    makeStars(1700, 90, 210, 0.5, 0.75); makeStars(520, 55, 165, 0.85, 0.9); makeStars(70, 45, 120, 1.35, 1.0)

    // shooting stars (children of camera so they stay in view)
    scene.add(camera)
    const shTex = streakTex()
    const shootLayer = new THREE.Group(); shootLayer.position.z = -70; camera.add(shootLayer)
    const shooters = []
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.5),
        new THREE.MeshBasicMaterial({ map: shTex, color: 0xdfe8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))
      shootLayer.add(m); shooters.push({ m, active: false, delay: 1.5 + Math.random() * 6 })
    }

    const planets = [], suns = [], catGroups = [], perRing = 5
    CATS.forEach((cat, ci) => {
      const pos = new THREE.Vector3(Math.cos(ci * 1.15) * 4.6, Math.sin(ci * 0.85) * 1.9, -ci * 10.5)
      const group = new THREE.Group(); group.position.copy(pos); scene.add(group)
      const tintC = new THREE.Color(cat.tint)
      const pTex = planetTex(cat.tint)
      const sun = new THREE.Mesh(new THREE.SphereGeometry(1.2, 48, 48),
        new THREE.MeshStandardMaterial({ map: pTex, bumpMap: pTex, bumpScale: 0.05, roughness: 0.94, metalness: 0.02, emissive: tintC.clone().multiplyScalar(0.4), emissiveIntensity: 0.35 }))
      sun.rotation.z = 0.35; sun.userData.cat = ci; group.add(sun); suns.push(sun)
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: gTex, color: tintC.clone().lerp(new THREE.Color(0xffffff), 0.25), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }))
      glow.scale.set(3.9, 3.9, 1); group.add(glow)

      const nRings = Math.ceil(cat.items.length / perRing)
      const rec = { group, sun, glow, tint: tintC, pos, maxR: 0, focus: ci === 0 ? 1 : 0, rings: [] }
      cat.items.forEach((it, ii) => {
        const ringIdx = Math.floor(ii / perRing)
        const inRing = cat.items.filter((_, k) => Math.floor(k / perRing) === ringIdx).length
        const posInRing = ii % perRing
        const R = 3.6 + ringIdx * 2.1; rec.maxR = Math.max(rec.maxR, R)
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25),
          new THREE.MeshBasicMaterial({ map: orbTex(cat.tint, it.logo), transparent: true, toneMapped: false }))
        mesh.renderOrder = 5; mesh.userData = { cat: ci, name: it.name, line: it.line, idxInCat: ii }; group.add(mesh)
        planets.push({ mesh, cat: ci, idxInCat: ii, baseAngle: (posInRing / inRing) * 6.283 + ringIdx * 0.6, R, speed: 0.16 + ringIdx * 0.05 + (ci % 2 ? 0.03 : 0), bob: Math.random() * 6.28 })
      })
      for (let r = 0; r < nRings; r++) {
        const R = 3.6 + r * 2.1
        const ringMesh = new THREE.Mesh(new THREE.RingGeometry(R - 0.015, R + 0.015, 96),
          new THREE.MeshBasicMaterial({ map: rTex, color: tintC, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }))
        ringMesh.rotation.x = -Math.PI / 2; group.add(ringMesh); rec.rings.push(ringMesh)
      }
      catGroups.push(rec)
    })

    const state = {
      active: 0, detail: null, detailGroup: null, detailCards: null,
      theta: 0.5, phi: 0.92, camTarget: catGroups[0].pos.clone().add(new THREE.Vector3(0, 0.6, 0)),
      camRadius: catGroups[0].maxR + 9, targetRadius: catGroups[0].maxR + 9,
      pointer: new THREE.Vector2(-2, -2), camT: null, idle: 0, lastT: 0,
    }
    const raycaster = new THREE.Raycaster()

    const setFocus = (i) => {
      state.active = i
      const cat = CATS[i], rec = catGroups[i]
      state.camTarget.copy(rec.pos).add(new THREE.Vector3(0, 0.6, 0))
      state.targetRadius = rec.maxR + 9
      nameRef.current.textContent = cat.title
      countRef.current.textContent = String(cat.items.length).padStart(2, '0') + (cat.items.length === 1 ? ' skill in orbit' : ' skills in orbit')
      chips.forEach((b, k) => {
        const on = k === i
        b.style.color = on ? 'var(--ink)' : 'var(--mist)'
        b.style.background = on ? 'var(--accent-bright)' : 'transparent'
        b.style.borderColor = on ? 'var(--accent-bright)' : 'var(--line)'
      })
    }
    const updateDetailText = () => {
      const d = state.detail; if (!d) return
      const cat = CATS[d.cat], it = cat.items[d.idx], n = cat.items.length
      dEyebrowRef.current.textContent = 'skill ' + String(d.idx + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0')
      dNameRef.current.textContent = it.name; dLineRef.current.textContent = it.line
    }
    const step = (dir) => {
      if (!state.detail) return
      const n = CATS[state.detail.cat].items.length
      state.detail.idx = (state.detail.idx + dir + n) % n; state.detail.t = 0; updateDetailText()
    }
    const openDetail = (catIdx, startIdx) => {
      if (catIdx !== state.active) setFocus(catIdx)
      const cat = CATS[catIdx]
      if (!state.detailGroup) { state.detailGroup = new THREE.Group(); scene.add(state.detailGroup) }
      const dg = state.detailGroup; while (dg.children.length) dg.remove(dg.children[0])
      state.detailCards = cat.items.map((it) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7),
          new THREE.MeshBasicMaterial({ map: orbTex(cat.tint, it.logo), transparent: true, toneMapped: false, depthWrite: false }))
        dg.add(m); return m
      })
      state.detail = { cat: catIdx, idx: startIdx || 0, idxS: startIdx || 0, t: 0 }
      updateDetailText(); detailRef.current.classList.add('open')
    }
    const closeDetail = () => {
      if (state.detailGroup) { while (state.detailGroup.children.length) state.detailGroup.remove(state.detailGroup.children[0]) }
      state.detailCards = null; state.detail = null; detailRef.current.classList.remove('open')
    }

    // interaction
    const dom = renderer.domElement
    let dragging = false, moved = 0, lastX = 0, lastY = 0, downT = 0
    const onDown = (e) => { dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; downT = Date.now(); state.idle = 0 }
    const onMove = (e) => {
      const r = dom.getBoundingClientRect()
      state.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1
      state.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1
      if (dragging) {
        const dx = e.clientX - lastX, dy = e.clientY - lastY; moved += Math.abs(dx) + Math.abs(dy)
        state.theta -= dx * 0.005; state.phi -= dy * 0.005
        state.phi = Math.max(0.55, Math.min(Math.PI - 0.55, state.phi))
        lastX = e.clientX; lastY = e.clientY; state.idle = 0
      }
    }
    const onUp = () => {
      dragging = false
      if (moved < 8 && Date.now() - downT < 400) {
        if (state.detail) { step(1); return }
        raycaster.setFromCamera(state.pointer, camera)
        const ph = raycaster.intersectObjects(planets.filter((p) => p.cat === state.active).map((p) => p.mesh), false)[0]
        if (ph) { openDetail(ph.object.userData.cat, ph.object.userData.idxInCat); return }
        const hit = raycaster.intersectObjects(suns, false)[0]
        if (hit) setFocus(hit.object.userData.cat)
      }
    }
    dom.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', onUp)
    /* Escape closes the skill overlay. It opens from a raycast click and
     * had no keyboard exit whatsoever — once open, the only way out was finding
     * and clicking "close ✕" with a mouse. Every other overlay on the site
     * (DemoGallery, PaperFlipbook) already honours Escape; this matches them. */
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && state.detail) closeDetail()
    }
    window.addEventListener('keydown', onKeyDown)
    const onResize = () => { W = wrap.clientWidth; H = wrap.clientHeight; if (!W || !H) return; camera.aspect = W / H; camera.updateProjectionMatrix(); renderer.setSize(W, H) }
    window.addEventListener('resize', onResize)

    // chips
    const chipWrap = chipsRef.current; chipWrap.innerHTML = ''
    const chips = CATS.map((cat, i) => {
      const b = document.createElement('button'); b.textContent = cat.title; b.onclick = () => setFocus(i); chipWrap.appendChild(b); return b
    })
    detailRef.current.querySelector('.orr-detail-close').onclick = closeDetail
    detailRef.current.querySelector('.orr-detail-prev').onclick = () => step(-1)
    detailRef.current.querySelector('.orr-detail-next').onclick = () => step(1)
    setFocus(0)

    const clock = new THREE.Clock(); let raf
    const tmp = new THREE.Vector3()

    /* Only draw when the orrery is actually on screen and the tab is
     * focused. The loop keeps ticking (so nothing desyncs) but skips the GPU
     * work, which is the expensive part — no visual change whatsoever. */
    let onScreen = true
    let tabVisible = !document.hidden
    const visIO = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting }, { threshold: 0.01 })
    visIO.observe(wrap)
    const onVis = () => { tabVisible = !document.hidden }
    document.addEventListener('visibilitychange', onVis)

    const animate = () => {
      raf = requestAnimationFrame(animate)
      if (!onScreen || !tabVisible) return
      const t = clock.getElapsedTime()
      const dt = Math.min(0.05, t - (state.lastT || t)); state.lastT = t
      const cam = camera

      catGroups.forEach((rec, i) => {
        const target = i === state.active ? 1 : 0
        rec.focus += (target - rec.focus) * 0.06
        const f = rec.focus
        rec.sun.material.emissiveIntensity = 0.22 + 0.5 * f
        rec.sun.rotation.y += dt * 0.08
        rec.glow.material.opacity = 0.14 + 0.3 * f
        rec.sun.scale.setScalar(0.85 + 0.35 * f)
        rec.rings.forEach((rm) => { rm.material.opacity = 0.08 + 0.22 * f })
      })

      const camPos = cam.position
      const detail = state.detail
      let hovered = null
      if (!detail) {
        raycaster.setFromCamera(state.pointer, cam)
        const hit = raycaster.intersectObjects(planets.filter((p) => p.cat === state.active).map((p) => p.mesh), false)[0]
        if (hit) hovered = hit.object
      }

      planets.forEach((p) => {
        const rec = catGroups[p.cat]
        const hiddenForDetail = detail && p.cat === detail.cat
        if (rec.focus < 0.02 || hiddenForDetail) { p.mesh.visible = false; return }
        p.mesh.visible = true
        const isHover = hovered === p.mesh
        if (!isHover) p.baseAngle += p.speed * dt * rec.focus
        const a = p.baseAngle
        const ox = Math.cos(a) * p.R, oz = Math.sin(a) * p.R, by = Math.sin(t * 0.6 + p.bob) * 0.12
        p.mesh.position.set(ox, by, oz)
        p.mesh.quaternion.copy(cam.quaternion)
        const dist = tmp.set(rec.pos.x + ox, rec.pos.y + by, rec.pos.z + oz).distanceTo(camPos)
        const dSun = rec.pos.distanceTo(camPos)
        const back = dist > dSun + 0.7 ? 0.45 : 1.0
        p.mesh.material.opacity = rec.focus * back
        p.mesh.scale.setScalar(1.35 * (isHover ? 1.45 : 1))
      })

      // shooting stars
      shooters.forEach((s) => {
        if (!s.active) {
          s.delay -= dt
          if (s.delay <= 0) {
            s.x = 18 + Math.random() * 34; s.y = 6 + Math.random() * 22
            const sp = 40 + Math.random() * 34
            s.vx = -sp * (0.85 + Math.random() * 0.3); s.vy = -sp * (0.25 + Math.random() * 0.3)
            s.life = 0; s.max = 1.0 + Math.random() * 0.8; s.active = true
            s.m.rotation.z = Math.atan2(s.vy, s.vx)
          }
        } else {
          s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt
          s.m.position.set(s.x, s.y, 0)
          s.m.material.opacity = Math.sin(Math.min(1, s.life / s.max) * Math.PI) * 0.32
          if (s.life >= s.max) { s.active = false; s.delay = 2.5 + Math.random() * 7; s.m.material.opacity = 0 }
        }
      })

      // detail carousel
      if (detail && state.detailCards) {
        const rec = catGroups[detail.cat]; const dg = state.detailGroup
        dg.position.copy(rec.pos).addScaledVector(tmp.copy(camPos).sub(rec.pos).normalize(), state.camRadius * 0.5)
        dg.quaternion.copy(cam.quaternion)
        detail.t += dt; if (detail.t > 2.4) step(1)
        detail.idxS += (detail.idx - detail.idxS) * 0.12
        state.detailCards.forEach((m, i) => {
          const rel = i - detail.idxS, ar = Math.abs(rel)
          m.position.set(rel * 2.15, 0, -ar * 1.4)
          m.rotation.set(0, THREE.MathUtils.clamp(-rel, -1.4, 1.4) * 0.5, 0)
          m.scale.setScalar(2.2 / (1 + ar * 0.55))
          m.material.opacity = Math.max(0, 1 - ar * 0.42)
          m.renderOrder = 20 - Math.round(ar)
        })
      }

      // tooltip
      if (hovered) {
        const d = hovered.userData
        tipNameRef.current.textContent = d.name; tipLineRef.current.textContent = d.line
        const v = hovered.getWorldPosition(new THREE.Vector3()).project(cam)
        const rect = dom.getBoundingClientRect()
        tipRef.current.style.left = (v.x * 0.5 + 0.5) * rect.width + 'px'
        tipRef.current.style.top = (-v.y * 0.5 + 0.5) * rect.height + 'px'
        tipRef.current.style.opacity = v.z < 1 ? '1' : '0'
        dom.style.cursor = 'pointer'
      } else {
        tipRef.current.style.opacity = '0'; dom.style.cursor = 'grab'
      }

      // camera orbit
      state.camRadius += (state.targetRadius - state.camRadius) * 0.06
      state.camT = state.camT || state.camTarget.clone()
      state.camT.lerp(state.camTarget, 0.06)
      const sinP = Math.sin(state.phi)
      cam.position.set(
        state.camT.x + state.camRadius * sinP * Math.cos(state.theta),
        state.camT.y + state.camRadius * Math.cos(state.phi),
        state.camT.z + state.camRadius * sinP * Math.sin(state.theta),
      )
      cam.lookAt(state.camT)
      renderer.render(scene, cam)
    }
    animate()

    return () => {
      cancelAnimationFrame(raf)
      dom.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('keydown', onKeyDown)   //
      window.removeEventListener('resize', onResize)
      visIO.disconnect()                                          //
      document.removeEventListener('visibilitychange', onVis)     //
      // dispose() frees three's caches but NOT the GL context; without
      // forceContextLoss the browser's ~16-context cap is hit after a few remounts
      // and other 3D sections go black. Cleanup only — nothing visual changed.
      renderer.dispose(); try { renderer.forceContextLoss() } catch (e) { /* no-op */ }
      if (dom.parentNode) dom.parentNode.removeChild(dom)
    }
  }, [reduced])

  if (reduced) {
    return (
      <section className="section orr-flat" id="skills" ref={rootRef} aria-label="Skills">
        <div className="container">
          <div className="triple"><span className="t-prop">{SKILLS.triple}</span></div>
          <h2 className="section-title">What I <span className="stage-voice">work with</span></h2>
          <div className="orr-flat-grid">
            {SKILLS.books.map((b) => (
              <div className="orr-flat-cat" key={b.id}>
                <h3>{b.title}</h3>
                <ul>{b.items.map((it) => <li key={it.name}>{it.name}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="orrery" id="skills" ref={rootRef} aria-label="Skills">
      <div className="orrery-canvas" ref={canvasRef} />

      <div className="orr-ui orr-head">
        <div className="orr-eyebrow"><span className="dia">◆</span> </div>
        <h2 className="orr-title">skills </h2>
        <p className="orr-sub">what I work with </p>
      </div>

      <div className="orr-ui orr-active">
        <div className="orr-active-eyebrow">now viewing</div>
        <div className="orr-active-name" ref={nameRef}>Languages</div>
        <div className="orr-active-count" ref={countRef}>09 skills in orbit</div>
      </div>

      <div className="orr-ui orr-tip" ref={tipRef}>
        <div className="orr-tip-inner">
          <div className="orr-tip-name" ref={tipNameRef}>—</div>
          <div className="orr-tip-line" ref={tipLineRef}>—</div>
        </div>
      </div>

      <div className="orr-ui orr-foot">
        <div className="orr-chips" ref={chipsRef} />
        <div className="orr-hint">drag to orbit · click a planet to focus · click a skill to open it</div>
      </div>

      <div className="orr-detail" ref={detailRef}>
        <button className="orr-detail-close">close ✕</button>
        <div className="orr-detail-info">
          <div className="orr-detail-eyebrow" ref={dEyebrowRef}>skill 01 / 09</div>
          <div className="orr-detail-name" ref={dNameRef}>—</div>
          <div className="orr-detail-line" ref={dLineRef}>—</div>
          <div className="orr-detail-nav">
            <button className="orr-detail-prev">‹ prev</button>
            <button className="orr-detail-next">next ›</button>
          </div>
        </div>
      </div>
    </section>
  )
}
