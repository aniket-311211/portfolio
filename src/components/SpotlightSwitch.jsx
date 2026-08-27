import { useEffect, useMemo, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { STAGE } from '../data/content.js'
import { prefersReduced } from '../App.jsx'

/**
 * The theme switch: one pinned scene in two acts.
 * Act I  — the stage lights come up, "SHIPS." gives way to "speaks.", and the
 * site's tokens warm from emerald to brass (body.gold).
 * Act II — under the same beam the photo blends to the guitar and "speaks."
 * hands over to "plays.", then the pin releases into the gallery.
 */
export default function SpotlightSwitch() {
  const rootRef = useRef(null)
  const beamRef = useRef(null)
  const p1Ref = useRef(null)
  const p2Ref = useRef(null)
  const codeRef = useRef(null)
  const s1Ref = useRef(null)
  const s2Ref = useRef(null)
  const b1Ref = useRef(null)
  const b2Ref = useRef(null)
  const eb1Ref = useRef(null)
  const eb2Ref = useRef(null)

  // pre-computed dust motes (stable random)
  const motes = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        left: 18 + ((i * 61) % 64) + '%',
        top: 24 + ((i * 37) % 52) + '%',
        delay: ((i * 0.53) % 6).toFixed(2) + 's',
        duration: (5 + ((i * 0.91) % 5)).toFixed(2) + 's',
      })),
    [],
  )

  useEffect(() => {
    const setGold = (on) => document.body.classList.toggle('gold', on)

    if (prefersReduced()) {
      const st = ScrollTrigger.create({
        trigger: rootRef.current,
        start: 'top 60%',
        onEnter: () => setGold(true),
        onLeaveBack: () => setGold(false),
      })
      return () => {
        st.kill()
        setGold(false)
      }
    }

    const ctx = gsap.context(() => {
      const photoOpacity = window.matchMedia('(max-width: 900px)').matches ? 0.4 : 0.95

      // timeline positions run 0→10 across the whole pinned scroll
      const tl = gsap.timeline({
        defaults: { ease: 'power2.out' },
        scrollTrigger: {
          trigger: rootRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.5,
          onUpdate: (self) => setGold(self.progress > 0.16),
          onLeaveBack: () => setGold(false),
        },
      })

      /* ---- Act I ---- */
      tl.to(beamRef.current, { opacity: 1, scaleY: 1, duration: 2 }, 0)
        .fromTo(p1Ref.current, { opacity: 0, y: 120 }, { opacity: photoOpacity, y: 0, duration: 1.8 }, 0.8)
        .to(codeRef.current, { opacity: 0, yPercent: -55, rotateX: 60, duration: 0.6, ease: 'power2.in' }, 2.0)
        .to(s1Ref.current, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, 2.5)
        .fromTo(b1Ref.current, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.7 }, 2.9)
        .to({}, { duration: 1.4 }) // dwell on "speaks."

      /* ---- Act II: same beam, the photo blends to the guitar ---- */
      tl.to(p1Ref.current, { opacity: 0, scale: 1.04, duration: 1.3, ease: 'power1.inOut' }, 5.2)
        .fromTo(p2Ref.current, { opacity: 0, scale: 1.06 }, { opacity: photoOpacity, scale: 1, duration: 1.4, ease: 'power1.inOut' }, 5.5)
        .to(eb1Ref.current, { opacity: 0, y: -12, duration: 0.5, ease: 'power2.in' }, 5.2)
        .fromTo(eb2Ref.current, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5 }, 5.7)
        .to(s1Ref.current, { opacity: 0, yPercent: -55, rotateX: 60, duration: 0.6, ease: 'power2.in' }, 5.3)
        .to(s2Ref.current, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, 5.9)
        .to(b1Ref.current, { opacity: 0, y: -20, duration: 0.5, ease: 'power2.in' }, 5.3)
        .fromTo(b2Ref.current, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.7 }, 6.1)
        .to({}, { duration: 3.2 }) // dwell on "plays." before the gallery

    }, rootRef)

    return () => {
      ctx.revert()
      setGold(false)
    }
  }, [])

  return (
    <section className="switch" ref={rootRef} aria-label="The engineer speaks — and plays">
      <div className="switch-stage">
        <div className="beam" ref={beamRef} aria-hidden="true" />
        <div className="dust" aria-hidden="true">
          {motes.map((m, i) => (
            <i key={i} style={{ left: m.left, top: m.top, animationDelay: m.delay, animationDuration: m.duration }} />
          ))}
        </div>

        <figure className="switch-photo">
          <img className="sp1" ref={p1Ref} src={STAGE.intro.image} alt="Aniket speaking on stage under the lights" loading="lazy" />
          <img className="sp2" ref={p2Ref} src={STAGE.encore.image} alt={STAGE.encore.alt} loading="lazy" />
        </figure>

        <div className="switch-copy">
          <div className="triple switch-eyebrows" style={{ opacity: 0.85, marginBottom: 22 }}>
            <span className="t-prop eb1" ref={eb1Ref}>{STAGE.switchEyebrow}</span>
            <span className="t-prop eb2" ref={eb2Ref}>{STAGE.encore.eyebrow}</span>
          </div>
          <h2 className="switch-line">
            THE ENGINEER
            <br />
            <span className="flip">
              <span className="w-code" ref={codeRef}>SHIPS.</span>
              <span className="w-stage" ref={s1Ref}>speaks.</span>
              <span className="w-stage w-stage2" ref={s2Ref}>plays.</span>
            </span>
          </h2>
          <div className="switch-bodies">
            <p className="switch-body sb1" ref={b1Ref}>{STAGE.intro.body}</p>
            <p className="switch-body sb2" ref={b2Ref}>{STAGE.encore.body}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
