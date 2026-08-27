import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger' // page height changes on swap
import { prefersReduced } from '../../App.jsx'

/*
 * PAPER FLIPBOOK — the conceptual research paper, read like a real book.
 *
 * View model (wide / spread mode), for N pages indexed 0..N-1:
 *   view 0        -> single page, index 0 (the cover, sitting in the RIGHT slot,
 *                    with the whole spread nudged +25% so it reads as centered)
 *   view v >= 1   -> spread: left = 2v-1, right = 2v  (null past the end -> end-plate)
 *   lastView      -> ceil((N-1)/2)   [N=16 -> 8, so page 16 lands alone on the left]
 *
 * A flip is keyed by the LOWER of the two views it connects, so one descriptor
 * serves both directions:
 *   leaf(k): front = right(k), back = left(k+1) = 2k+1
 *            underLeft = left(k), underRight = right(k+1)
 *   forward  k -> k+1 : rotateY   0 -> -180
 *   backward k+1 -> k : rotateY -180 -> 0
 * The first frame of a flip is pixel-identical to the view it leaves, and the
 * last frame to the view it enters, so nothing pops.
 *
 * Narrow (<820px) stays single-page the whole way: view === page index.
 */

const DUR = 0.85
const PAPER_TITLE =
  'Native Voice AI: An Integrated Platform for Automated Multilingual Video Localization'

const CSS = `
/* --ar is 695/900 — the portrait aspect of the scanned research page */
.flipbk { --ar:.7722; --pcap:min(78vh,900px); --pw:min(calc(var(--pcap) * var(--ar)),44vw);
  --ph:calc(var(--pw) / var(--ar)); --tint:#123047;
  position:relative; min-height:100svh; display:flex; flex-direction:column; align-items:center;
  justify-content:center; gap:clamp(16px,3vh,34px);
  padding:clamp(56px,8vh,104px) 16px clamp(118px,16vh,152px);
  background:#050907; color:var(--ivory); overflow:hidden; isolation:isolate; }
@media (max-width:819px){ .flipbk { --pw:min(calc(var(--pcap) * var(--ar)),86vw); } }

.flipbk-glow { position:absolute; left:50%; top:47%; width:min(160vw,1600px); aspect-ratio:1;
  transform:translate(-50%,-50%); background:radial-gradient(circle,var(--tint),transparent 62%);
  opacity:.42; filter:blur(70px); pointer-events:none; z-index:0; }
.flipbk-vign { position:absolute; inset:0; pointer-events:none; z-index:0;
  background:radial-gradient(ellipse 78% 62% at 50% 46%,transparent 40%,rgba(3,6,5,.72) 100%); }

/* ---------- header ---------- */
.flipbk-head { position:relative; z-index:2; text-align:center; max-width:min(92vw,940px); pointer-events:none; }
.flipbk-eyebrow { display:inline-flex; align-items:center; gap:9px; margin:0; font-family:var(--font-mono);
  font-size:11px; letter-spacing:.22em; text-transform:uppercase; color:var(--mist);
  text-shadow:0 1px 12px rgba(0,0,0,.8); }
.flipbk-eyebrow .flipbk-dia { color:var(--accent-bright); }
.flipbk-title { margin:12px 0 0; font-family:var(--font-display); font-weight:700;
  font-size:clamp(1.05rem,2.05vw,1.68rem); line-height:1.18; letter-spacing:-.015em;
  color:var(--ivory); text-shadow:0 3px 26px rgba(0,0,0,.7); text-wrap:balance; }
@media (max-width:819px){ .flipbk-head { max-width:94vw; } .flipbk-title { font-size:clamp(.95rem,3.6vw,1.2rem); } }

/* ---------- stage / book ---------- */
.flipbk-stage { position:relative; z-index:1; width:100%; display:flex; align-items:center;
  justify-content:center; perspective:2200px; perspective-origin:50% 46%;
  touch-action:pan-y; user-select:none; -webkit-user-select:none; }
.flipbk-book { position:relative; z-index:1; transform-style:preserve-3d;
  opacity:0; transition:opacity .34s ease; }
.flipbk.is-ready .flipbk-book { opacity:1; }
.flipbk-spread { position:relative; display:flex; width:calc(var(--pw) * 2); height:var(--ph);
  transform-style:preserve-3d; will-change:transform; }
.flipbk.is-narrow .flipbk-spread { width:var(--pw); }

.flipbk-slot { position:relative; flex:0 0 var(--pw); width:var(--pw); height:var(--ph);
  background:#0b0f0d; box-shadow:0 34px 90px rgba(0,0,0,.62), 0 2px 0 rgba(0,0,0,.4); }
.flipbk-slot.is-empty { background:transparent; box-shadow:none; }
.flipbk-slot img, .flipbk-face img { display:block; width:100%; height:100%; object-fit:cover;
  pointer-events:none; -webkit-user-drag:none; user-select:none; }

/* stacked hairlines on the outer edges — a thick document */
.flipbk-edge { position:absolute; top:7px; bottom:7px; width:1px; pointer-events:none; z-index:2; }
.flipbk-edge-r { right:-1px; box-shadow:2px 0 0 rgba(239,234,224,.11), 5px 0 0 rgba(239,234,224,.075),
  8px 0 0 rgba(239,234,224,.05), 11px 0 0 rgba(239,234,224,.03), 14px 0 0 rgba(239,234,224,.018); }
.flipbk-edge-l { left:-1px; box-shadow:-2px 0 0 rgba(239,234,224,.11), -5px 0 0 rgba(239,234,224,.075),
  -8px 0 0 rgba(239,234,224,.05), -11px 0 0 rgba(239,234,224,.03), -14px 0 0 rgba(239,234,224,.018); }

.flipbk-gutter { position:absolute; left:50%; top:0; height:100%; width:86px; transform:translateX(-50%);
  pointer-events:none; z-index:4; background:linear-gradient(90deg,rgba(0,0,0,0) 0%,rgba(0,0,0,.30) 32%,
  rgba(0,0,0,.66) 50%,rgba(0,0,0,.30) 68%,rgba(0,0,0,0) 100%); }

/* ---------- the flipping leaf ---------- */
.flipbk-leaf { --flipbk-shade:0; position:absolute; top:0; left:50%; width:var(--pw); height:var(--ph);
  transform-origin:left center; transform-style:preserve-3d; z-index:6; pointer-events:none;
  will-change:transform; }
.flipbk.is-narrow .flipbk-leaf { left:0; }
.flipbk-face { position:absolute; inset:0; overflow:hidden; background:#0b0f0d;
  backface-visibility:hidden; -webkit-backface-visibility:hidden;
  box-shadow:0 30px 80px rgba(0,0,0,.6); }
.flipbk-face-back { transform:rotateY(180deg); }
/* moving shading gradient — opacity peaks at 90 degrees */
.flipbk-face::after { content:''; position:absolute; inset:0; pointer-events:none;
  opacity:var(--flipbk-shade); }
.flipbk-face-front::after { background:linear-gradient(90deg,rgba(0,0,0,.82) 0%,rgba(0,0,0,.34) 42%,
  rgba(0,0,0,.06) 74%,rgba(255,255,255,.10) 100%); }
.flipbk-face-back::after { background:linear-gradient(270deg,rgba(0,0,0,.82) 0%,rgba(0,0,0,.34) 42%,
  rgba(0,0,0,.06) 74%,rgba(255,255,255,.10) 100%); }

/* ---------- end plate ---------- */
.flipbk-endplate { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center;
  justify-content:center; gap:14px; text-align:center; padding:24px;
  background:linear-gradient(180deg,rgba(12,20,16,.9),rgba(5,9,7,.94));
  border:1px solid var(--line); }
.flipbk-endplate .rule { width:44px; height:1px; background:var(--accent-bright); opacity:.8; }
.flipbk-endplate .txt { font-family:var(--font-mono); font-size:11px; letter-spacing:.26em;
  text-transform:uppercase; color:var(--accent-bright); }
.flipbk-endplate .sub { font-family:var(--font-stage); font-style:italic;
  font-size:clamp(.95rem,1.5vw,1.2rem); color:var(--mist); max-width:24ch; }

/* ---------- click zones ---------- */
.flipbk-zone { position:absolute; top:0; bottom:0; width:50%; z-index:3; background:transparent;
  border:0; padding:0; appearance:none; }
.flipbk-zone-prev { left:0; cursor:w-resize; }
.flipbk-zone-next { right:0; cursor:e-resize; }
.flipbk-zone.is-off { cursor:default; }

/* ---------- bottom pill ---------- */
.flipbk-bar { position:absolute; left:50%; bottom:clamp(18px,3.2vh,32px); transform:translateX(-50%);
  z-index:20; display:flex; align-items:center; gap:clamp(8px,1.3vw,16px);
  padding:8px 10px; max-width:calc(100vw - 20px);
  background:rgba(8,14,10,.55); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px);
  border:1px solid var(--line); border-radius:999px; box-shadow:0 20px 54px rgba(0,0,0,.55); }
.flipbk-btn { display:inline-flex; align-items:center; justify-content:center; gap:7px;
  min-width:36px; height:36px; padding:0 13px; border-radius:999px; cursor:pointer;
  font-family:var(--font-mono); font-size:11.5px; letter-spacing:.06em; color:var(--ivory);
  background:rgba(239,234,224,.05); border:1px solid var(--line);
  transition:background .25s ease, color .25s ease, border-color .25s ease, opacity .25s ease; }
.flipbk-btn:hover:not(:disabled) { background:rgba(70,227,162,.14); border-color:rgba(70,227,162,.4);
  color:var(--accent-bright); }
.flipbk-btn:disabled { opacity:.3; cursor:default; }
.flipbk-btn-zoom { letter-spacing:.14em; }
.flipbk-meta { display:flex; flex-direction:column; line-height:1.15; padding:0 4px; min-width:0; }
.flipbk-meta .lab { font-family:var(--font-mono); font-size:9px; letter-spacing:.24em;
  text-transform:uppercase; color:var(--accent-bright); }
.flipbk-meta .nm { font-family:var(--font-display); font-weight:600; font-size:13px;
  letter-spacing:-.01em; color:var(--ivory); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
  max-width:26ch; }
.flipbk-count { font-family:var(--font-mono); font-size:12px; letter-spacing:.06em; color:var(--mist);
  white-space:nowrap; padding:0 2px; font-variant-numeric:tabular-nums; }
.flipbk-sep { width:1px; height:22px; background:var(--line); flex:0 0 1px; }
.flipbk-endchip { font-family:var(--font-mono); font-size:9.5px; letter-spacing:.2em;
  text-transform:uppercase; color:var(--accent-bright); white-space:nowrap; }
@media (max-width:819px){
  .flipbk-bar { gap:7px; padding:7px 8px; }
  .flipbk-meta .nm { max-width:12ch; font-size:12px; }
  .flipbk-btn { padding:0 10px; font-size:11px; }
  .flipbk-hide-sm { display:none; }
}

.flipbk-hint { position:relative; z-index:2; font-family:var(--font-mono); font-size:9.5px;
  letter-spacing:.2em; text-transform:uppercase; color:var(--mist); opacity:.62; pointer-events:none;
  text-align:center; }

/* ---------- zoom overlay ---------- */
.flipbk-zoom { position:fixed; inset:0; z-index:80; display:flex; align-items:flex-start;
  justify-content:center; padding:clamp(14px,3vh,44px); overflow:auto; cursor:zoom-out;
  background:rgba(3,6,5,.92); backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px);
  animation:flipbk-fade .22s ease; -webkit-overflow-scrolling:touch; }
@keyframes flipbk-fade { from { opacity:0 } to { opacity:1 } }
.flipbk-zoom img { display:block; margin:auto; width:min(94vw,820px); height:auto;
  background:#0b0f0d; box-shadow:0 40px 120px rgba(0,0,0,.8); -webkit-user-drag:none; }
.flipbk-zoom-bar { position:fixed; left:50%; bottom:clamp(16px,3vh,28px); transform:translateX(-50%);
  z-index:2; display:flex; align-items:center; gap:10px; padding:7px 9px; cursor:default;
  background:rgba(8,14,10,.62); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px);
  border:1px solid var(--line); border-radius:999px; }

/* ---------- reduced motion ---------- */
.flipbk-reduced { justify-content:flex-start; }
.flipbk-grid { position:relative; z-index:2; display:grid; width:min(1100px,94vw);
  grid-template-columns:repeat(auto-fill,minmax(240px,1fr)); gap:clamp(14px,2vw,26px); }
.flipbk-cell { position:relative; display:block; padding:0; border:1px solid var(--line);
  background:#0b0f0d; cursor:zoom-in; overflow:hidden; }
.flipbk-cell img { display:block; width:100%; height:auto; }
.flipbk-cell .n { position:absolute; left:8px; bottom:8px; font-family:var(--font-mono); font-size:10px;
  letter-spacing:.1em; color:var(--ivory); background:rgba(5,9,7,.72); border:1px solid var(--line);
  border-radius:999px; padding:3px 9px; }
.flipbk-reduced .flipbk-bar { position:sticky; bottom:clamp(18px,3vh,30px); margin-top:34px;
  left:auto; transform:none; }
`

let injected = false
function useStyles() {
  useEffect(() => {
    if (injected) return
    // a stale module flag after HMR used to append a second <style>
    if (document.getElementById('flipbk-styles')) {
      injected = true
      return
    }
    const el = document.createElement('style')
    el.id = 'flipbk-styles'
    el.textContent = CSS
    document.head.appendChild(el)
    injected = true
  }, [])
}

const pad = (n) => String(n).padStart(2, '0')

export default function PaperFlipbook({ project, pages, onBack }) {
  useStyles()

  const list = useMemo(() => (Array.isArray(pages) ? pages : []), [pages])
  const N = list.length
  const reduced = useMemo(() => prefersReduced(), [])
  const name = project?.name || 'Paper'
  const tint = project?.tint || '#123047'

  const [narrow, setNarrow] = useState(false)
  const [ready, setReady] = useState(false)
  const [view, setView] = useState(0)
  const [flip, setFlip] = useState(null) // { v, dir } — v is the LOWER view of the pair
  const [zoom, setZoom] = useState(null) // page index | null

  const bookRef = useRef(null)
  const spreadRef = useRef(null)
  const gutterRef = useRef(null)
  const leafRef = useRef(null)

  const viewRef = useRef(0)
  const narrowRef = useRef(false)
  const zoomRef = useRef(null)
  const lockRef = useRef(false)
  const queueRef = useRef(0)
  const swallowRef = useRef(false)
  const ptrRef = useRef({ x: 0, y: 0, active: false })
  const preloadedRef = useRef(new Set())
  const stoppedRef = useRef(null) // holds the Lenis instance we stopped
  const goRef = useRef(() => {})
  const sectionRef = useRef(null)

  useEffect(() => { zoomRef.current = zoom }, [zoom])

  /* ---------------- page-index scheme ---------------- */

  const lastView = narrow
    ? Math.max(0, N - 1)
    : Math.max(0, Math.ceil(Math.max(0, N - 1) / 2))

  const leftIdx = useCallback(
    (v) => {
      if (narrow || v <= 0) return null
      const i = 2 * v - 1
      return i < N ? i : null
    },
    [narrow, N]
  )

  const rightIdx = useCallback(
    (v) => {
      if (v < 0) return null
      const i = narrow ? v : v <= 0 ? 0 : 2 * v
      return i < N ? i : null
    },
    [narrow, N]
  )

  // back face of the leaf keyed by lower view k: the page that lands on the left
  const backIdx = useCallback(
    (k) => {
      const i = narrow ? k + 1 : 2 * k + 1
      return i >= 0 && i < N ? i : null
    },
    [narrow, N]
  )

  const shiftOf = useCallback((v) => (!narrow && v === 0 ? 25 : 0), [narrow])
  const gutOf = useCallback((v) => (!narrow && v >= 1 ? 1 : 0), [narrow])

  /* ---------------- advance / retreat ---------------- */

  const go = useCallback(
    (dir) => {
      if (reduced || N === 0 || !dir) return
      if (zoomRef.current !== null) return
      if (lockRef.current) {
        queueRef.current = dir
        return
      }
      const v = viewRef.current
      const target = v + dir
      if (target < 0 || target > lastView) return
      lockRef.current = true
      setFlip({ v: dir === 1 ? v : target, dir })
    },
    [reduced, N, lastView]
  )

  useEffect(() => {
    goRef.current = go
  })

  /* ---------------- responsive mode + remap ---------------- */

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 819px)')

    narrowRef.current = mq.matches
    setNarrow(mq.matches)
    setReady(true)

    const onChange = () => {
      const next = mq.matches
      const prev = narrowRef.current
      if (next === prev) return
      narrowRef.current = next

      // canonical "page I am looking at" carries across modes
      const v = viewRef.current
      const page = prev ? v : v <= 0 ? 0 : 2 * v - 1
      const raw = next ? page : page <= 0 ? 0 : Math.ceil(page / 2)
      const last = next
        ? Math.max(0, N - 1)
        : Math.max(0, Math.ceil(Math.max(0, N - 1) / 2))
      const clamped = Math.min(Math.max(raw, 0), last)

      lockRef.current = false
      queueRef.current = 0
      viewRef.current = clamped
      setView(clamped)
      setNarrow(next)
      setFlip(null)
    }

    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [N])

  /* ---------------- resting transform ---------------- */

  useEffect(() => {
    if (reduced || flip) return
    const spread = spreadRef.current
    if (spread) gsap.set(spread, { xPercent: shiftOf(view) })
    if (gutterRef.current) gsap.set(gutterRef.current, { opacity: gutOf(view) })
  }, [view, flip, reduced, shiftOf, gutOf])

  /* ---------------- the flip ---------------- */

  useEffect(() => {
    if (!flip) return
    const leaf = leafRef.current
    const spread = spreadRef.current
    const gutter = gutterRef.current

    const { v: k, dir } = flip
    const startV = dir === 1 ? k : k + 1
    const endV = dir === 1 ? k + 1 : k

    const settle = () => {
      lockRef.current = false
      viewRef.current = endV
      setView(endV)
      setFlip(null)
      const q = queueRef.current
      queueRef.current = 0
      if (q) requestAnimationFrame(() => goRef.current(q))
    }

    if (!leaf || !spread) {
      settle()
      return
    }

    gsap.set(leaf, {
      rotationY: dir === 1 ? 0 : -180,
      z: 0,
      opacity: 1,
      '--flipbk-shade': 0,
    })

    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, onComplete: settle })

    tl.to(leaf, { rotationY: dir === 1 ? -180 : 0, duration: DUR }, 0)
      // lift off the stack so the leaf never z-fights the pages underneath
      .to(leaf, { z: 54, duration: DUR / 2, ease: 'power2.out' }, 0)
      .to(leaf, { z: 0, duration: DUR / 2, ease: 'power2.in' }, DUR / 2)
      // shading peaks at 90 degrees
      .to(leaf, { '--flipbk-shade': 0.64, duration: DUR / 2, ease: 'power1.in' }, 0)
      .to(leaf, { '--flipbk-shade': 0, duration: DUR / 2, ease: 'power1.out' }, DUR / 2)
      .fromTo(
        spread,
        { xPercent: shiftOf(startV) },
        { xPercent: shiftOf(endV), duration: DUR },
        0
      )

    if (gutter) {
      tl.fromTo(
        gutter,
        { opacity: gutOf(startV) },
        { opacity: gutOf(endV), duration: DUR * 0.7 },
        DUR * 0.15
      )
    }

    // single-page mode: the leaf has nowhere to land, so it peels away
    if (narrow) tl.to(leaf, { opacity: 0, duration: DUR * 0.34, ease: 'power1.in' }, DUR * 0.62)

    return () => { tl.kill() }
  }, [flip, narrow, shiftOf, gutOf])

  /* ---------------- preload ahead (and a little behind) ---------------- */

  useEffect(() => {
    if (N === 0) return
    const cur = narrow ? view : view <= 0 ? 0 : 2 * view
    const want = []
    for (let i = cur + 1; i <= cur + 4; i++) if (i < N) want.push(i)
    for (let i = Math.max(0, cur - 2); i < cur; i++) want.push(i)
    const seen = preloadedRef.current
    want.forEach((i) => {
      if (seen.has(i) || !list[i]) return
      seen.add(i)
      const img = new Image()
      img.decoding = 'async'
      img.src = list[i]
    })
  }, [view, narrow, N, list])

  /* ---------------- keyboard ---------------- */

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (zoomRef.current !== null) setZoom(null)
        else if (typeof onBack === 'function') onBack()
        return
      }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      if (zoomRef.current !== null) {
        e.preventDefault()
        setZoom((z) =>
          e.key === 'ArrowRight' ? Math.min(N - 1, z + 1) : Math.max(0, z - 1)
        )
        return
      }
      if (reduced) return
      e.preventDefault()
      go(e.key === 'ArrowRight' ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onBack, N, reduced])

  /* ---------------- park the book in view on mount ---------------- */

  /* DemoGallery does this; the flipbook did not. Opening the paper
   * replaced a 100svh drum with a 100svh book while the scroll position stayed
   * wherever the drum had been left, so the reader could land mid-book with the
   * header off screen. force:true because the drum's shatter timeline may still
   * have lenis stopped at the instant this mounts — a stopped lenis silently
   * swallows scrollTo. The refresh re-measures the pinned triggers below. */
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return undefined
    const lenis = window.__lenis
    if (lenis && typeof lenis.scrollTo === 'function') {
      lenis.scrollTo(el, { immediate: true, force: true })
    } else if (typeof el.scrollIntoView === 'function') {
      el.scrollIntoView()
    }
    const raf = requestAnimationFrame(() => ScrollTrigger.refresh())
    return () => {
      cancelAnimationFrame(raf)
      requestAnimationFrame(() => ScrollTrigger.refresh())
    }
  }, [])

  /* ---------------- scroll lock while zoomed ---------------- */

  // stoppedRef now holds the exact instance we stopped rather than a
  // boolean. window.__lenis is a shared singleton that App replaces on remount;
  // calling .start() on whoever occupies the global later could leave the one we
  // actually froze frozen — i.e. a page that never scrolls again.
  const releaseLenis = useCallback(() => {
    const l = stoppedRef.current
    stoppedRef.current = null
    if (l && typeof l.start === 'function') {
      try {
        l.start()
      } catch (err) {
        /* instance already destroyed — the page falls back to native scroll */
      }
    }
  }, [])

  useEffect(() => {
    if (zoom !== null) {
      const lenis = window.__lenis
      if (lenis && !stoppedRef.current && typeof lenis.stop === 'function') {
        lenis.stop()
        stoppedRef.current = lenis
      }
    } else {
      releaseLenis()
    }
  }, [zoom, releaseLenis])

  useEffect(
    () => () => {
      releaseLenis()
      const live = [leafRef.current, spreadRef.current, gutterRef.current].filter(Boolean)
      if (live.length) gsap.killTweensOf(live)
    },
    [releaseLenis]
  )

  /* ---------------- pointer / swipe ---------------- */

  const onPointerDown = (e) => {
    swallowRef.current = false
    ptrRef.current = { x: e.clientX, y: e.clientY, active: true }
  }
  const onPointerUp = (e) => {
    if (!ptrRef.current.active) return
    ptrRef.current.active = false
    const dx = e.clientX - ptrRef.current.x
    const dy = e.clientY - ptrRef.current.y
    if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      swallowRef.current = true // this gesture is a swipe, not a click
      go(dx < 0 ? 1 : -1)
    }
  }
  const onPointerCancel = () => {
    ptrRef.current.active = false
  }

  const zoneClick = (dir) => (e) => {
    if (swallowRef.current) {
      swallowRef.current = false // that gesture was a swipe, already handled
      return
    }
    if (e.detail > 1) return // second half of a double-click — see zoneZoom
    go(dir)
  }

  // A double-click's first click has already kicked off a flip. Roll it back so
  // the zoom opens on the page that was actually double-clicked.
  const zoneZoom = (side) => () => {
    if (flip) {
      const { v: k, dir } = flip
      const startV = dir === 1 ? k : k + 1
      const live = [leafRef.current, spreadRef.current, gutterRef.current].filter(Boolean)
      if (live.length) gsap.killTweensOf(live)
      lockRef.current = false
      queueRef.current = 0
      viewRef.current = startV
      setView(startV)
      setFlip(null)
    }
    const target =
      side === 'left'
        ? curLeft !== null
          ? curLeft
          : curRight
        : curRight !== null
          ? curRight
          : curLeft
    if (target !== null) setZoom(target)
  }

  /* ---------------- derived render state ---------------- */

  const baseV = flip ? flip.v : view
  const staticLeft = leftIdx(baseV)
  const staticRight = flip ? rightIdx(flip.v + 1) : rightIdx(view)
  const leafFront = flip ? rightIdx(flip.v) : null
  const leafBack = flip ? backIdx(flip.v) : null

  const curLeft = leftIdx(view)
  const curRight = rightIdx(view)
  const atEnd = view >= lastView
  const counter = (() => {
    const nums = []
    if (curLeft !== null) nums.push(pad(curLeft + 1))
    if (curRight !== null) nums.push(pad(curRight + 1))
    if (!nums.length) nums.push('--')
    return nums.join('–') + ' / ' + pad(N)
  })()
  const zoomTarget = curRight !== null ? curRight : curLeft !== null ? curLeft : 0

  const altFor = (i) => name + ' research paper — page ' + (i + 1) + ' of ' + N

  /* ---------------- pieces ---------------- */

  const Head = (
    <header className="flipbk-head">
      <p className="flipbk-eyebrow">
        <span className="flipbk-dia">&#9671;</span> conceptual research paper
      </p>
      <h2 className="flipbk-title">{project?.paperTitle || PAPER_TITLE}</h2>
    </header>
  )

  const EndPlate = (
    <div className="flipbk-endplate">
      <span className="rule" />
      <span className="txt">end of paper</span>
      <span className="sub">{name}</span>
    </div>
  )

  const ZoomLayer =
    zoom !== null && list[zoom] ? (
      <div
        className="flipbk-zoom"
        role="dialog"
        aria-modal="true"
        aria-label={'Page ' + (zoom + 1) + ' enlarged'}
        onClick={() => setZoom(null)}
      >
        <img src={list[zoom]} alt={altFor(zoom)} draggable={false} decoding="async" />
        <div className="flipbk-zoom-bar" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="flipbk-btn"
            aria-label="Previous page"
            disabled={zoom <= 0}
            onClick={() => setZoom((z) => Math.max(0, z - 1))}
          >
            &#8249;
          </button>
          <span className="flipbk-count">
            {pad(zoom + 1)} / {pad(N)}
          </span>
          <button
            type="button"
            className="flipbk-btn"
            aria-label="Next page"
            disabled={zoom >= N - 1}
            onClick={() => setZoom((z) => Math.min(N - 1, z + 1))}
          >
            &#8250;
          </button>
          <span className="flipbk-sep" />
          <button type="button" className="flipbk-btn" onClick={() => setZoom(null)}>
            close
          </button>
        </div>
      </div>
    ) : null

  /* ---------------- reduced motion ---------------- */

  if (reduced) {
    return (
      <section className="flipbk flipbk-reduced" ref={sectionRef} style={{ '--tint': tint }}>
        <div className="flipbk-glow" aria-hidden="true" />
        <div className="flipbk-vign" aria-hidden="true" />
        {Head}
        <div className="flipbk-grid">
          {list.map((src, i) => (
            <button
              type="button"
              className="flipbk-cell"
              key={src + i}
              onClick={() => setZoom(i)}
              aria-label={'Enlarge page ' + (i + 1)}
            >
              <img src={src} alt={altFor(i)} draggable={false} loading="lazy" decoding="async" />
              <span className="n">{pad(i + 1)}</span>
            </button>
          ))}
        </div>
        <div className="flipbk-bar">
          <button
            type="button"
            className="flipbk-btn"
            onClick={() => onBack?.()}
            aria-label="Back"
          >
            &#8592; <span className="flipbk-hide-sm">back</span>
          </button>
          <span className="flipbk-sep" />
          <span className="flipbk-meta">
            <span className="lab">Paper</span>
            <span className="nm">{name}</span>
          </span>
          <span className="flipbk-sep" />
          <span className="flipbk-count">{pad(N)} pages</span>
        </div>
        {ZoomLayer}
      </section>
    )
  }

  /* ---------------- book ---------------- */

  return (
    <section
      className={
        'flipbk' + (narrow ? ' is-narrow' : '') + (ready ? ' is-ready' : '')
      }
      ref={sectionRef}
      style={{ '--tint': tint }}
    >
      <div className="flipbk-glow" aria-hidden="true" />
      <div className="flipbk-vign" aria-hidden="true" />

      {Head}

      <div
        className="flipbk-stage"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <div className="flipbk-book" ref={bookRef}>
          <div className="flipbk-spread" ref={spreadRef}>
            {!narrow && (
              <div className={'flipbk-slot' + (staticLeft === null ? ' is-empty' : '')}>
                {staticLeft !== null && (
                  <>
                    <img
                      src={list[staticLeft]}
                      alt={altFor(staticLeft)}
                      draggable={false}
                      decoding="async"
                    />
                    <span className="flipbk-edge flipbk-edge-l" aria-hidden="true" />
                  </>
                )}
              </div>
            )}

            <div className="flipbk-slot">
              {staticRight !== null ? (
                <img
                  src={list[staticRight]}
                  alt={altFor(staticRight)}
                  draggable={false}
                  decoding="async"
                />
              ) : (
                EndPlate
              )}
              <span className="flipbk-edge flipbk-edge-r" aria-hidden="true" />
            </div>

            {!narrow && <div className="flipbk-gutter" ref={gutterRef} aria-hidden="true" />}

            {flip && (
              <div className="flipbk-leaf" ref={leafRef} aria-hidden="true">
                <div className="flipbk-face flipbk-face-front">
                  {leafFront !== null ? (
                    <img
                      src={list[leafFront]}
                      alt={altFor(leafFront)}
                      draggable={false}
                      decoding="async"
                    />
                  ) : (
                    EndPlate
                  )}
                </div>
                <div className="flipbk-face flipbk-face-back">
                  {leafBack !== null ? (
                    <img
                      src={list[leafBack]}
                      alt={altFor(leafBack)}
                      draggable={false}
                      decoding="async"
                    />
                  ) : (
                    EndPlate
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* not `disabled` — a disabled button swallows the pointer events that
            drive swipe + double-click-to-zoom; go() already guards the bounds */}
        <button
          type="button"
          className={'flipbk-zone flipbk-zone-prev' + (view <= 0 ? ' is-off' : '')}
          aria-label="Previous page"
          aria-disabled={view <= 0}
          onClick={zoneClick(-1)}
          onDoubleClick={zoneZoom('left')}
        />
        <button
          type="button"
          className={'flipbk-zone flipbk-zone-next' + (atEnd ? ' is-off' : '')}
          aria-label="Next page"
          aria-disabled={atEnd}
          onClick={zoneClick(1)}
          onDoubleClick={zoneZoom('right')}
        />
      </div>

      <p className="flipbk-hint">
        {atEnd ? 'end of paper' : 'click a side, swipe, or use ← →'}
      </p>

      <div className="flipbk-bar">
        <button type="button" className="flipbk-btn" onClick={() => onBack?.()} aria-label="Back">
          &#8592; <span className="flipbk-hide-sm">back</span>
        </button>
        <span className="flipbk-sep" />
        <span className="flipbk-meta">
          <span className="lab">Paper</span>
          <span className="nm">{name}</span>
        </span>
        <span className="flipbk-sep" />
        <span className="flipbk-count">{counter}</span>
        <span className="flipbk-sep" />
        <button
          type="button"
          className="flipbk-btn"
          aria-label="Flip back"
          disabled={view <= 0}
          onClick={() => go(-1)}
        >
          &#8249;
        </button>
        <button
          type="button"
          className="flipbk-btn"
          aria-label="Flip forward"
          disabled={atEnd}
          onClick={() => go(1)}
        >
          &#8250;
        </button>
        <button
          type="button"
          className="flipbk-btn flipbk-btn-zoom"
          onClick={() => setZoom(zoomTarget)}
          aria-label="Zoom current page"
        >
          ZOOM
        </button>
      </div>

      {ZoomLayer}
    </section>
  )
}
