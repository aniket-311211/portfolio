import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { prefersReduced } from '../../App.jsx'

/*
 * DEMO GALLERY — the paper-fold reel.
 *
 * A vertical stack of full-bleed 16:9 cards living in normal page flow.
 * Each card sits on its own 3D stage; as it travels through the viewport
 * its leading edge bows away, flattens dead-centre, then the trailing edge
 * curls off as it exits — a sheet of paper turning over.
 *
 * Everything visual is driven by one ScrollTrigger per card writing straight
 * to the DOM (gsap.set / style.setProperty). React state only ever changes on
 * discrete events: which card is centred, which video is playing, dock on/off.
 */

gsap.registerPlugin(ScrollTrigger)

/* ---------- fold constants (single place to re-tune the signature) ---------- */
const ROT_ENTER = -14 // deg, leading edge tipped as the card comes up
const ROT_EXIT = 10 // deg, trailing edge curling away
const Z_RECEDE = -80 // px, how far the card falls back at the extremes
const SCALE_ENTER = 0.94
const SCALE_EXIT = 0.97
const RADIUS_FLAT = 14 // px at centre
const RADIUS_FOLDED = 34 // px while folded
const CENTRE_BAND = 0.08 // |progress - .5| window that counts as "centred"

const lerp = (a, b, t) => a + (b - a) * t
const smoothstep = (t) => t * t * (3 - 2 * t)
const pad2 = (n) => String(n).padStart(2, '0')

/* ------------------------------- styles ---------------------------------- */

const CSS = `
.dgal {
  position: relative;
  padding: clamp(72px, 11vh, 132px) 0 clamp(120px, 20vh, 240px);
  background:
    radial-gradient(120% 62% at 50% 0%, color-mix(in srgb, var(--dgal-tint, #0e3a27) 46%, transparent), transparent 68%),
    var(--ink);
}
.dgal::after {
  content: '';
  position: absolute; inset: 0;
  pointer-events: none;
  background: radial-gradient(90% 55% at 50% 118%, color-mix(in srgb, var(--dgal-tint, #0e3a27) 32%, transparent), transparent 70%);
}

/* ---------- header ---------- */
.dgal-head {
  position: relative; z-index: 2;
  padding-inline: var(--pad);
  max-width: 1480px;
  margin: 0 auto clamp(44px, 8vh, 92px);
}
.dgal-eyebrow {
  display: block;
  font-family: var(--font-mono);
  font-size: 10px; letter-spacing: 0.24em; text-transform: uppercase;
  color: var(--accent-bright);
}
.dgal-title {
  font-family: var(--font-display);
  font-weight: 800; text-transform: uppercase;
  font-size: clamp(2.1rem, 7vw, 5.4rem);
  line-height: 0.94; letter-spacing: -0.02em;
  margin: 0.3em 0 0.24em;
}
.dgal-count {
  font-family: var(--font-stage); font-style: italic;
  font-size: clamp(0.98rem, 1.6vw, 1.24rem);
  color: var(--mist);
}

/* ---------- the stack ---------- */
.dgal-stack {
  position: relative; z-index: 2;
  display: flex; flex-direction: column; align-items: center;
  gap: 14vh;
  perspective: 1400px;
  perspective-origin: 50% 50%;
}
/* the slot is the real stage: keeping the vanishing point on each card
   (rather than on the centre of a very tall parent) is what stops the
   fold from shearing on cards far from the middle of the stack. */
.dgal-slot {
  width: 100%;
  display: flex; justify-content: center;
  perspective: 1400px;
  perspective-origin: 50% 50%;
}
.dgal-fold {
  width: min(1100px, 92vw);
  transform-style: preserve-3d;
  transform-origin: 50% 50%;
  will-change: transform;
}

/* ---------- card ---------- */
.dgal-card {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 14px;
  background: var(--moss);
  border: 1px solid var(--line);
  cursor: pointer;
  isolation: isolate;
  box-shadow: 0 40px 90px -50px rgba(0, 0, 0, 0.95);
}
.dgal-media {
  position: absolute; inset: 0;
  width: 100%; height: 100%;
  object-fit: cover;
  display: block;
}
.dgal-video { z-index: 1; }
.dgal-poster {
  z-index: 2;
  opacity: 1;
  transition: opacity 0.55s cubic-bezier(0.4, 0, 0.2, 1);
}
.dgal-card.is-playing .dgal-poster { opacity: 0; }

/* the crease — strongest while folded, gone at centre */
.dgal-card::before {
  content: '';
  position: absolute; inset: 0; z-index: 4;
  pointer-events: none;
  background:
    linear-gradient(180deg, rgba(246, 222, 156, 0.18) 0%, rgba(246, 222, 156, 0) 7%),
    linear-gradient(180deg, rgba(0, 0, 0, 0.8) 0%, rgba(0, 0, 0, 0.36) 20%, rgba(0, 0, 0, 0) 46%),
    linear-gradient(0deg, rgba(0, 0, 0, 0.42) 0%, rgba(0, 0, 0, 0) 26%);
  opacity: var(--dgal-shade, 0);
}
/* legibility veil for the caption */
.dgal-veil {
  position: absolute; inset: 0; z-index: 3;
  pointer-events: none;
  background: linear-gradient(0deg, rgba(7, 11, 9, 0.92) 0%, rgba(7, 11, 9, 0.52) 26%, rgba(7, 11, 9, 0) 58%);
}

/* ---------- caption ---------- */
.dgal-meta {
  position: absolute; z-index: 5;
  left: clamp(18px, 3.2vw, 44px);
  bottom: clamp(16px, 3vw, 38px);
  right: clamp(18px, 3.2vw, 44px);
  max-width: min(56ch, 74%);
  pointer-events: none;
}
.dgal-idx {
  display: block;
  font-family: var(--font-mono);
  font-size: 10px; letter-spacing: 0.2em;
  color: var(--accent-bright);
}
.dgal-name {
  font-family: var(--font-display);
  font-weight: 800; text-transform: uppercase;
  font-size: clamp(1.25rem, 3vw, 2.4rem);
  line-height: 1.02; letter-spacing: -0.01em;
  margin: 0.36em 0 0.28em;
}
.dgal-line {
  font-family: var(--font-body);
  font-size: clamp(0.84rem, 1.15vw, 1rem);
  line-height: 1.5;
  color: rgba(239, 234, 224, 0.76);
}

/* ---------- play pill ---------- */
.dgal-play {
  position: absolute; z-index: 6;
  top: clamp(14px, 2.2vw, 26px);
  right: clamp(14px, 2.2vw, 26px);
  display: inline-flex; align-items: center; gap: 8px;
  padding: 9px 16px;
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase;
  color: var(--ivory);
  background: rgba(8, 14, 10, 0.55);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--line);
  cursor: pointer;
  transition: background 0.32s, color 0.32s, border-color 0.32s;
}
.dgal-play:hover {
  background: var(--accent-bright);
  border-color: transparent;
  color: var(--ink);
}
.dgal-card.is-playing .dgal-play {
  background: rgba(8, 14, 10, 0.72);
  color: var(--accent-bright);
}

/* ---------- fixed dock ---------- */
.dgal-dock {
  position: fixed; z-index: 60;
  left: 50%;
  bottom: clamp(16px, 3vh, 30px);
  display: flex; align-items: center; gap: 13px;
  padding: 8px 20px 8px 8px;
  background: rgba(8, 14, 10, 0.55);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--line);
  border-radius: 999px;
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, 16px);
  transition: opacity 0.45s ease, transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.dgal-dock.is-on {
  opacity: 1;
  pointer-events: auto;
  transform: translate(-50%, 0);
}
.dgal-back {
  width: 38px; height: 38px;
  flex: none;
  border-radius: 50%;
  display: grid; place-items: center;
  background: rgba(239, 234, 224, 0.06);
  border: 1px solid var(--line);
  color: var(--ivory);
  font-family: var(--font-mono); font-size: 15px; line-height: 1;
  cursor: pointer;
  transition: background 0.3s, color 0.3s;
}
.dgal-back:hover { background: var(--accent-bright); color: var(--ink); }
.dgal-thumb {
  width: 34px; height: 34px;
  flex: none;
  border-radius: 50%;
  border: 1px solid var(--line);
  background-color: var(--moss);
  background-size: cover;
  background-position: center;
}
.dgal-dockmeta { display: flex; flex-direction: column; line-height: 1.16; }
.dgal-docklabel {
  font-family: var(--font-stage); font-style: italic;
  font-size: 12px; color: var(--mist);
}
.dgal-dockname {
  font-family: var(--font-display); font-weight: 800;
  font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase;
}
.dgal-dockidx {
  font-family: var(--font-mono);
  font-size: 10px; letter-spacing: 0.1em;
  color: var(--mist);
  padding-left: 12px;
  border-left: 1px solid var(--line);
  align-self: stretch;
  display: flex; align-items: center;
}

/* ---------- reduced motion: flat list, no folds, no scrubbing ---------- */
.dgal.is-flat .dgal-stack { perspective: none; gap: 8vh; }
.dgal.is-flat .dgal-slot { perspective: none; }
.dgal.is-flat .dgal-fold { transform: none; will-change: auto; }
.dgal.is-flat .dgal-card { border-radius: 12px; }
.dgal.is-flat .dgal-card::before { opacity: 0; }
.dgal.is-flat .dgal-poster { transition: opacity 0.2s linear; }
.dgal.is-flat .dgal-dock { opacity: 1; pointer-events: auto; transform: translate(-50%, 0); transition: none; }

@media (max-width: 760px) {
  .dgal-stack { gap: 9vh; }
  .dgal-meta { max-width: 88%; }
  .dgal-dockidx { display: none; }
  .dgal-dock { gap: 10px; padding: 7px 16px 7px 7px; }
}
`

let injected = false
function useStyles() {
  useEffect(() => {
    if (injected) return
    if (document.getElementById('dgal-styles')) {
      injected = true
      return
    }
    const el = document.createElement('style')
    el.id = 'dgal-styles'
    el.textContent = CSS
    document.head.appendChild(el)
    injected = true
  }, [])
}

/* ------------------------------ component -------------------------------- */

export default function DemoGallery({ project, items, onBack }) {
  useStyles()

  const reduced = useMemo(() => prefersReduced(), [])
  const list = useMemo(() => (Array.isArray(items) ? items : []), [items])
  const total = list.length
  const proj = project || {}

  const sectionRef = useRef(null)
  const stackRef = useRef(null)
  const foldRefs = useRef([])
  const cardRefs = useRef([])
  const videoRefs = useRef([])

  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState(-1)
  const [dockOn, setDockOn] = useState(reduced)

  // mirrors of the state that scroll/observer callbacks read — these keep the
  // per-frame handlers free of stale closures *and* free of setState churn.
  const activeRef = useRef(0)
  const playingRef = useRef(-1)
  const backRef = useRef(onBack)

  useEffect(() => {
    backRef.current = onBack
  }, [onBack])

  /* ---- playback: one at a time, always muted (site music must survive) ---- */

  const stop = useCallback((i) => {
    const v = videoRefs.current[i]
    if (v) {
      try {
        v.pause()
      } catch (err) {
        /* element already torn down */
      }
    }
    if (playingRef.current === i) {
      playingRef.current = -1
      setPlaying(-1)
    }
  }, [])

  const toggle = useCallback(
    (i) => {
      const cur = playingRef.current
      if (cur === i) {
        stop(i)
        return
      }
      if (cur > -1) stop(cur)

      const v = videoRefs.current[i]
      if (!v) return
      // React can drop the `muted` attribute on hydration,
      // and this gallery must never touch page audio.
      v.muted = true
      v.defaultMuted = true
      v.volume = 0

      playingRef.current = i
      setPlaying(i)

      const p = v.play()
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (playingRef.current === i) {
            playingRef.current = -1
            setPlaying(-1)
          }
        })
      }
    },
    [stop]
  )

  // hard-enforce muted on every video whenever the set changes
  useEffect(() => {
    videoRefs.current.forEach((v) => {
      if (!v) return
      v.muted = true
      v.defaultMuted = true
      v.volume = 0
    })
  }, [total])

  /* ---- bring the gallery into view on mount, then re-measure ---- */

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
      /* Tearing this gallery down collapses the page by ~9 viewport
       * heights. Every ScrollTrigger below #projects (SpotlightSwitch, and
       * StageGallery which is PINNED) keeps its stale start/end until something
       * re-measures. Projects.jsx now refreshes on every swap; this is the
       * belt-and-braces for the component being unmounted any other way. */
      requestAnimationFrame(() => ScrollTrigger.refresh())
    }
  }, [])

  /* ---- the fold: one scrubbed ScrollTrigger per card ---- */

  useEffect(() => {
    if (reduced || !total) return undefined

    foldRefs.current.length = total
    cardRefs.current.length = total
    videoRefs.current.length = total

    const triggers = []

    // progress 0 = card top at viewport bottom, 1 = card bottom at viewport
    // top, so 0.5 is dead-centre for any card height. Everything below is a
    // pure function of that number.
    const apply = (i, progress) => {
      const fold = foldRefs.current[i]
      const card = cardRefs.current[i]
      if (!fold || !card) return

      const d = (progress - 0.5) * 2 // -1 entering .. 0 centred .. +1 exiting
      const mag = Math.min(1, Math.abs(d))
      const k = smoothstep(mag) // eased: flat through the middle, folds hard at the edges

      gsap.set(fold, {
        rotateX: (d < 0 ? ROT_ENTER : ROT_EXIT) * k,
        z: Z_RECEDE * k,
        scale: lerp(1, d < 0 ? SCALE_ENTER : SCALE_EXIT, k),
        force3D: true,
      })
      // pseudo-element crease + corner radius ride the same curve.
      // Written straight to style: cheaper than a gsap.set per frame and it
      // keeps the CSS custom property out of GSAP's property parser.
      card.style.setProperty('--dgal-shade', k.toFixed(3))
      card.style.borderRadius = lerp(RADIUS_FLAT, RADIUS_FOLDED, k).toFixed(1) + 'px'

      // which card is centred — discrete, so at most one setState per card pass
      if (Math.abs(progress - 0.5) < CENTRE_BAND && activeRef.current !== i) {
        activeRef.current = i
        setActive(i)
      }
    }

    for (let i = 0; i < total; i += 1) {
      const fold = foldRefs.current[i]
      if (!fold) continue
      const idx = i
      const st = ScrollTrigger.create({
        trigger: fold,
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => apply(idx, self.progress),
        onRefresh: (self) => apply(idx, self.progress),
      })
      apply(idx, st.progress)
      triggers.push(st)
    }

    // dock lives only while the stack is on screen; onToggle fires on crossing
    // rather than per frame, so this never re-renders during a scrub.
    const stack = stackRef.current
    if (stack) {
      const dockST = ScrollTrigger.create({
        trigger: stack,
        start: 'top 78%',
        end: 'bottom 45%',
        invalidateOnRefresh: true,
        onToggle: (self) => setDockOn(self.isActive),
      })
      setDockOn(dockST.isActive)
      triggers.push(dockST)
    }

    return () => {
      triggers.forEach((t) => t.kill())
    }
  }, [reduced, total])

  /* ---- auto-pause anything that leaves the viewport ---- */

  useEffect(() => {
    if (!total) return undefined
    const cards = cardRefs.current.slice(0, total).filter(Boolean)
    if (!cards.length) return undefined

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const i = cardRefs.current.indexOf(entry.target)
          if (i < 0) return
          const visible = entry.isIntersecting && entry.intersectionRatio >= 0.35
          if (!visible && playingRef.current === i) stop(i)
          // in flat mode there are no ScrollTriggers, so the dock rides this instead
          if (reduced && visible && activeRef.current !== i) {
            activeRef.current = i
            setActive(i)
          }
        })
      },
      { threshold: [0, 0.35, 0.7] }
    )

    cards.forEach((c) => io.observe(c))
    return () => io.disconnect()
  }, [reduced, total, stop])

  /* ---- escape returns to the project ---- */

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && typeof backRef.current === 'function') backRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /* ---- park every video on unmount ---- */

  useEffect(
    () => () => {
      videoRefs.current.forEach((v) => {
        if (!v) return
        try {
          v.pause()
        } catch (err) {
          /* noop */
        }
      })
      playingRef.current = -1
    },
    []
  )

  const handleBack = useCallback(() => {
    if (typeof backRef.current === 'function') backRef.current()
  }, [])

  const current = list[Math.min(active, Math.max(total - 1, 0))] || null

  return (
    <section
      className={`dgal${reduced ? ' is-flat' : ''}`}
      ref={sectionRef}
      style={{ '--dgal-tint': proj.tint || '#0e3a27' }}
      aria-label={`${proj.name || 'Project'} demo gallery`}
    >
      <header className="dgal-head">
        <span className="dgal-eyebrow">demo reel</span>
        <h2 className="dgal-title">{proj.name || 'Untitled'}</h2>
        <p className="dgal-count">
          {total} walkthrough{total === 1 ? '' : 's'}
        </p>
      </header>

      <div className="dgal-stack" ref={stackRef}>
        {list.map((it, i) => {
          const isPlaying = playing === i
          return (
            <div className="dgal-slot" key={it.slug || i}>
              <div className="dgal-fold" ref={(el) => (foldRefs.current[i] = el)}>
                {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
                <article
                  className={`dgal-card${isPlaying ? ' is-playing' : ''}`}
                  ref={(el) => (cardRefs.current[i] = el)}
                  onClick={() => toggle(i)}
                >
                  <video
                    className="dgal-media dgal-video"
                    /* mute at attach time too. The [total] effect and
                       toggle() both enforce it, but neither runs before the
                       element exists — and MusicDock's soundtrack must never be
                       ducked by a demo reel. */
                    ref={(el) => {
                      videoRefs.current[i] = el
                      if (el) {
                        el.muted = true
                        el.defaultMuted = true
                        el.volume = 0
                      }
                    }}
                    src={it.src}
                    poster={it.poster}
                    muted
                    playsInline
                    loop
                    preload="none"
                    disablePictureInPicture
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                  <img
                    className="dgal-media dgal-poster"
                    src={it.poster}
                    alt={it.title || ''}
                    loading={i === 0 ? 'eager' : 'lazy'}
                    decoding="async"
                    draggable="false"
                  />

                  <span className="dgal-veil" aria-hidden="true" />

                  <button
                    type="button"
                    className="dgal-play"
                    aria-pressed={isPlaying}
                    aria-label={`${isPlaying ? 'Pause' : 'Play'} ${it.title || 'demo'}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      toggle(i)
                    }}
                  >
                    {isPlaying ? 'PAUSE ❚❚' : 'PLAY ▸'}
                  </button>

                  <div className="dgal-meta">
                    <span className="dgal-idx">
                      {pad2(i + 1)} / {pad2(total)}
                    </span>
                    <h3 className="dgal-name">{it.title}</h3>
                    <p className="dgal-line">{it.line}</p>
                  </div>
                </article>
              </div>
            </div>
          )
        })}
      </div>

      <div className={`dgal-dock${dockOn ? ' is-on' : ''}`}>
        <button type="button" className="dgal-back" onClick={handleBack} aria-label="Back to project">
          {'←'}
        </button>
        <span
          className="dgal-thumb"
          aria-hidden="true"
          style={current && current.poster ? { backgroundImage: `url(${current.poster})` } : undefined}
        />
        <span className="dgal-dockmeta">
          <span className="dgal-docklabel">Details</span>
          <span className="dgal-dockname">GALLERY</span>
        </span>
        <span className="dgal-dockidx">
          {pad2(Math.min(active + 1, Math.max(total, 1)))} / {pad2(total)}
        </span>
      </div>
    </section>
  )
}
