import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { PROJECTS } from '../data/content.js'
import Drum3D from './drum/Drum3D.jsx'
import DemoGallery from './drum/DemoGallery.jsx'
import PaperFlipbook from './drum/PaperFlipbook.jsx'

/*
 * PROJECTS — the drum experience.
 *
 * drum  → spin the cylinder, pick a project
 * click → the panel flattens, cracks and shatters (inside Drum3D)
 * then  → Manas Swasthya opens its demo-reel gallery,
 * Native Voice AI opens its research paper as a flipbook
 * back  → returns to the drum, which resets via resetKey
 */

const CSS = `
/* The section owns the backdrop so the drum's canvas can stay transparent and
   the wordmark can sit BEHIND it. The drum is solid, so it occludes the type
   exactly like the reference. Drum3D's root is z-index 5; keep this below it. */
.pdrum { position: relative; background: var(--ink); overflow: hidden; }
.pdrum-eyebrow {
  position: absolute; top: clamp(74px, 11vh, 116px); left: 0; right: 0; z-index: 3;
  text-align: center; pointer-events: none;
  font-family: var(--font-mono); font-size: 12px; letter-spacing: 0.22em;
  text-transform: uppercase; color: var(--mist);
}
.pdrum-head {
  position: absolute; top: 31%; left: 0; right: 0; z-index: 0;
  transform: translateY(-50%); text-align: center; pointer-events: none;
}
/* Rendered as SVG with an explicit textLength: the wordmark is fitted to the
   viewport by construction, so it can never overflow — whatever the font
   metrics, the fallback face, or the viewport width. */
.pdrum-ghost {
  display: block; width: 92vw; margin: 0 auto; overflow: visible;
  fill: #ffffff; user-select: none;
}
.pdrum-ghost text {
  font-family: var(--font-stage); font-weight: 700; font-style: normal;
}
@media (max-width: 720px) { .pdrum-head { top: 27%; } .pdrum-ghost { width: 94vw; } }
`

let injected = false
function useStyles() {
  useEffect(() => {
    if (injected) return
    // a stale module flag after HMR would otherwise append a second <style>
    if (document.getElementById('pdrum-styles')) {
      injected = true
      return
    }
    const el = document.createElement('style')
    el.id = 'pdrum-styles'
    el.textContent = CSS
    document.head.appendChild(el)
    injected = true
  }, [])
}

export default function Projects() {
  const [openId, setOpenId] = useState(null)
  const [resetKey, setResetKey] = useState(0)
  const rootRef = useRef(null)
  const backRafRef = useRef(0)
  useStyles()

  // the data module is not trusted to be shaped correctly at render time
  const items = Array.isArray(PROJECTS?.items) ? PROJECTS.items.filter(Boolean) : []
  const open = openId ? items.find((p) => p.id === openId) || null : null

  /* Re-entrancy is tracked on a ref updated synchronously, not on the
   * openId state. Two calls landing in the same tick both read the same stale
   * state, and putting the guard inside a setState updater is worse still —
   * StrictMode deliberately double-invokes updaters, so a setResetKey nested in
   * one would fire twice. The ref dedupes correctly and stays pure. */
  const openIdRef = useRef(null)

  // The shatter timeline hands off once (it has its own `opened` latch), but the
  // reduced-motion fallback renders plain buttons that are trivial to
  // double-click. First open wins; anything after it is dropped.
  const handleOpen = useCallback((id) => {
    if (!id || openIdRef.current !== null) return
    openIdRef.current = id
    setOpenId(id)
  }, [])

  const handleBack = useCallback(() => {
    if (openIdRef.current === null) return // ignore a repeated back press
    openIdRef.current = null
    setOpenId(null)
    setResetKey((k) => k + 1)
    // bring the drum back into view after the detail view unmounts
    cancelAnimationFrame(backRafRef.current)
    backRafRef.current = requestAnimationFrame(() => {
      const el = rootRef.current
      if (!el) return
      // force:true — a detail view may have left lenis stopped, and a
      // stopped lenis silently ignores scrollTo, stranding the user mid-page
      if (window.__lenis) window.__lenis.scrollTo(el, { duration: 1, force: true })
      else el.scrollIntoView({ behavior: 'smooth' })
      /* Closing an overlay unmounts whatever had focus, which dumps
       * focus on <body> — the next Tab restarts from the top of the document.
       * Park it on the section instead so keyboard and screen-reader users
       * resume where they left off. preventScroll because the scrollTo above
       * already owns the scroll position. */
      try {
        el.focus({ preventScroll: true })
      } catch {
        /* focus is a nicety, never a reason to throw */
      }
    })
  }, [])

  useEffect(() => () => cancelAnimationFrame(backRafRef.current), [])

  /* Swapping drum (100svh) <-> gallery (~9 x 100vh) <-> flipbook moves
   * every ScrollTrigger below this section by thousands of pixels. StageGallery
   * is pinned, so without a refresh its pin start/end stay stale and the pin
   * snaps to the wrong scroll range. Refresh after the swap has been committed
   * AND painted, in both directions. Never ScrollTrigger.getAll().kill() — that
   * would take out Hero, Skills, SpotlightSwitch and StageGallery with it. */
  useEffect(() => {
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => ScrollTrigger.refresh())
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [openId])

  // a project whose payload is missing must not open — the detail views
  // would mount empty, and DemoGallery's back dock only appears once its
  // ScrollTriggers report the stack on screen, which never happens with 0 cards.
  // That would strand the user in a blank section with no visible way out.
  const demoReady = !!open && open.kind === 'demos' && Array.isArray(open.demos) && open.demos.length > 0
  const paperReady = !!open && open.kind === 'paper' && Array.isArray(open.pages) && open.pages.length > 0
  const showDrum = !demoReady && !paperReady
  // self-heal: an id that resolves to nothing renderable is dropped, so
  // it can never wedge handleOpen's "first open wins" guard permanently shut
  const stuck = openId !== null && showDrum
  useEffect(() => {
    if (!stuck) return
    openIdRef.current = null
    setOpenId(null)
  }, [stuck])

  return (
    // tabIndex -1 so handleBack can restore focus here; not tabbable
    <section className="pdrum" id="projects" ref={rootRef} tabIndex={-1}>
      {showDrum && (
        <>
          <div className="pdrum-eyebrow" aria-hidden="true">{PROJECTS?.triple}</div>
          <div className="pdrum-head" aria-hidden="true">
            <svg className="pdrum-ghost" viewBox="0 0 1000 210" preserveAspectRatio="xMidYMid meet" role="presentation">
              <text
                x="500"
                y="168"
                fontSize="200"
                textAnchor="middle"
                textLength="990"
                lengthAdjust="spacingAndGlyphs"
              >
                PROJECTS
              </text>
            </svg>
          </div>
        </>
      )}

      {showDrum && <Drum3D projects={items} onOpen={handleOpen} resetKey={resetKey} />}

      {demoReady && (
        <DemoGallery
          project={{ id: open.id, name: open.name, tint: open.tint }}
          items={open.demos}
          onBack={handleBack}
        />
      )}

      {paperReady && (
        <PaperFlipbook
          project={{ id: open.id, name: open.name, tint: open.tint, paperTitle: open.paperTitle }}
          pages={open.pages}
          onBack={handleBack}
        />
      )}
    </section>
  )
}
