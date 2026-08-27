import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { HERO } from '../data/content.js'
import { prefersReduced } from '../App.jsx'
import AsciiVideo from './AsciiVideo.jsx'

/*
 * HERO — the video plays normally when the cursor rests; while the cursor
 * moves (and images pop along the trail), the background blends into a
 * live ASCII rendering of the same video, then settles back. Every trail
 * image carries a blueprint X + frame + spawn coordinates; a crosshair
 * with a live x/y readout follows the cursor.
 */

const SPAWN_DISTANCE = 135

export default function Hero({ booted }) {
  const rootRef = useRef(null)
  const contentRef = useRef(null)
  const bgRef = useRef(null)
  const rotatorRef = useRef(null)
  const trailLayerRef = useRef(null)
  const activityRef = useRef(0) // timestamp of last cursor movement in hero
  const xhV = useRef(null)
  const xhH = useRef(null)
  const xhLabel = useRef(null)

  /* ---------- cursor trail + crosshair + ascii activity ---------- */
  useEffect(() => {
    if (prefersReduced() || window.matchMedia('(pointer: coarse)').matches) return
    const layer = trailLayerRef.current
    const items = Array.from(layer.children)
    if (!items.length) return

    let last = null
    let acc = 0
    let cursor = 0
    let z = 1

    const spawn = (x, y) => {
      const el = items[cursor % items.length]
      cursor++
      z++
      const coords = el.querySelector('.ti-coords')
      if (coords) coords.textContent = `x ${Math.round(x)} · y ${Math.round(y)}`
      const rot = gsap.utils.random(-8, 8)
      gsap.killTweensOf(el)
      gsap.set(el, {
        left: x,
        top: y,
        xPercent: -50,
        yPercent: -50,
        width: gsap.utils.random(180, 250),
        zIndex: z,
        rotation: rot * 1.6,
        scale: 0.35,
        opacity: 0,
        y: 0,
      })
      gsap
        .timeline()
        .to(el, { scale: 1, opacity: 1, rotation: rot, duration: 0.45, ease: 'expo.out' })
        .to(el, { opacity: 0, scale: 0.9, y: 44, duration: 0.55, ease: 'power2.in' }, '+=0.3')
    }

    const onMove = (e) => {
      const r = rootRef.current.getBoundingClientRect()
      const inside = e.clientY <= r.bottom && r.bottom > 0
      const x = e.clientX
      const y = e.clientY - r.top

      if (inside) activityRef.current = performance.now() // wakes the ASCII blend

      if (xhV.current) {
        const show = inside ? 1 : 0
        xhV.current.style.opacity = show
        xhH.current.style.opacity = show
        xhLabel.current.style.opacity = show
        if (inside) {
          xhV.current.style.transform = `translateX(${x}px)`
          xhH.current.style.transform = `translateY(${y}px)`
          xhLabel.current.style.transform = `translate(${x + 14}px, ${y + 14}px)`
          xhLabel.current.textContent = `[ ${Math.round(x)} , ${Math.round(y)} ]`
        }
      }

      if (!inside) return
      if (last) {
        acc += Math.hypot(x - last.x, y - last.y)
        if (acc > SPAWN_DISTANCE) {
          acc = 0
          spawn(x, y)
        }
      } else {
        spawn(x, y)
      }
      last = { x, y }
    }

    window.addEventListener('mousemove', onMove, { passive: true })
    return () => {
      window.removeEventListener('mousemove', onMove)
      items.forEach((el) => gsap.killTweensOf(el))
    }
  }, [])

  /* ---------- scroll: content drifts, backdrop gently zooms ---------- */
  useEffect(() => {
    if (prefersReduced()) return
    const st = ScrollTrigger.create({
      trigger: rootRef.current,
      start: 'top top',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress
        if (contentRef.current) gsap.set(contentRef.current, { y: p * -60, opacity: 1 - p * 0.9 })
        if (bgRef.current) gsap.set(bgRef.current, { scale: 1 + p * 0.12 })
      },
    })
    return () => st.kill()
  }, [])

  /* ---------- entrance ---------- */
  useEffect(() => {
    if (!booted) return
    if (prefersReduced()) {
      gsap.set('.hero [data-fade]', { opacity: 1, y: 0 })
      return
    }
    const tl = gsap.timeline({ delay: 0.2 })
    tl.to('.hero [data-fade]', { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1 })
    return () => tl.kill()
  }, [booted])

  /* ---------- role rotator ---------- */
  useEffect(() => {
    if (!booted || !rotatorRef.current) return
    const spans = rotatorRef.current.querySelectorAll('span')
    if (!spans.length) return
    // clear anything a previous mount / hot reload left mid-flight
    gsap.killTweensOf(spans)
    gsap.set(spans, { opacity: 0, y: '60%', rotateX: -70 })
    if (prefersReduced()) {
      gsap.set(spans[0], { opacity: 1, y: 0, rotateX: 0 })
      return
    }
    const tl = gsap.timeline({ repeat: -1, delay: 1 })
    spans.forEach((sp) => {
      /* Reset every word at the top of each step, not just the one leaving.
       * An interrupted tween (dropped frame, backgrounded tab, HMR) would
       * otherwise leave an older word printing on top of the next one. */
      tl.set(spans, { opacity: 0, y: '60%', rotateX: -70, overwrite: 'auto' })
        .to(sp, { opacity: 1, y: 0, rotateX: 0, duration: 0.5, ease: 'power3.out', overwrite: 'auto' })
        .to(sp, { opacity: 0, y: '-60%', rotateX: 70, duration: 0.45, ease: 'power3.in', overwrite: 'auto' }, '+=1.7')
    })
    return () => {
      tl.kill()
      gsap.killTweensOf(spans)
    }
  }, [booted])

  const reduced = prefersReduced()

  return (
    <header className="hero hero-video" id="top" ref={rootRef}>
      {/* The only h1 on the page. The hero's largest type is an aria-hidden
          decorative rotator, so without this there is no document heading for
          search engines or screen readers. Hidden visually, by design. */}
      <h1 className="sr-only">
        Aniket Khatua — full-stack developer, data engineer and orator
      </h1>

      <div className="hero-bg" ref={bgRef} aria-hidden="true">
        {reduced ? (
          <img src={HERO.poster} alt="" />
        ) : (
          <AsciiVideo src={HERO.video} poster={HERO.poster} activityRef={activityRef} />
        )}
        <div className="hero-grade" />
      </div>

      <div className="xhair" aria-hidden="true">
        <i className="xhair-v" ref={xhV} />
        <i className="xhair-h" ref={xhH} />
        <span className="xhair-label" ref={xhLabel} />
      </div>

      <div className="trail-layer" ref={trailLayerRef} aria-hidden="true">
        {HERO.trail.map((item) => (
          <div className="trail-item" key={item.src}>
            <img src={item.src} alt="" loading="eager" draggable="false" />
            <span className="ti-coords" />
          </div>
        ))}
      </div>

      <div className="hero-content-v" ref={contentRef}>
        <div className="hero-sub" data-fade>
          <span className="amp">currently&nbsp;a</span>
          <span className="role-rotator" ref={rotatorRef}>
            {HERO.roles.map((r) => (
              <span key={r.text} className={r.voice}>{r.text}</span>
            ))}
          </span>
        </div>
      </div>

      <div className="scroll-cue" aria-hidden="true">
        scroll
        <i />
      </div>
    </header>
  )
}
