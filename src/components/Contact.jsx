import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { CONTACT } from '../data/content.js'
import { Triple, useSectionReveal } from './shared.jsx'
import { prefersReduced } from '../App.jsx'
import Phoenix from './Phoenix.jsx'

export default function Contact() {
  const rootRef = useRef(null)
  const btnWrapRef = useRef(null)
  const btnRef = useRef(null)
  const toastRef = useRef(null)
  useSectionReveal(rootRef)

  // magnetic button
  useEffect(() => {
    if (prefersReduced() || window.matchMedia('(pointer: coarse)').matches) return
    const wrap = btnWrapRef.current
    const btn = btnRef.current
    const qx = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3.out' })
    const qy = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3.out' })

    const onMove = (e) => {
      const r = wrap.getBoundingClientRect()
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height / 2)
      const dist = Math.hypot(dx, dy)
      if (dist < 180) {
        qx(dx * 0.22)
        qy(dy * 0.22)
      } else {
        qx(0)
        qy(0)
      }
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => window.removeEventListener('mousemove', onMove)
  }, [])

  const copyEmail = (e) => {
    e.preventDefault()
    navigator.clipboard?.writeText(CONTACT.email).then(() => {
      gsap.fromTo(
        toastRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.35, ease: 'power3.out', onComplete: () => {
          gsap.to(toastRef.current, { opacity: 0, y: 10, delay: 1.6, duration: 0.4 })
        } },
      )
    })
    // and still open the mail client
    setTimeout(() => (window.location.href = `mailto:${CONTACT.email}`), 350)
  }

  const reveal = { className: 'reveal-line' }

  return (
    <section className="section contact" id="contact" ref={rootRef}>
      <div className="container contact-grid">
        <div className="contact-copy">
          <div style={{ marginBottom: 26 }}>
            <Triple t={'get in touch'} />
          </div>

          <h2 className="contact-title">
            <span {...reveal}><span>Let’s build</span></span>
            <span {...reveal}><span><em>&amp; speak.</em></span></span>
          </h2>

          <p className="contact-sub" data-fade>
            Internships, hackathons, open-data collaborations — or a stage that needs hosting.
            The inbox is open.
          </p>

          <span style={{ display: 'inline-block' }} ref={btnWrapRef} data-fade>
            <a className="magnet-btn" href={`mailto:${CONTACT.email}`} ref={btnRef} onClick={copyEmail} data-hover>
              {CONTACT.email}
            </a>
          </span>

          {/* No data-fade on these: data-fade elements start at opacity 0 and
              stay invisible if their scroll trigger never fires. */}
          <div className="contact-links">
            <a className="social-btn" href={CONTACT.github} target="_blank" rel="noreferrer" data-hover>
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/>
              </svg>
              <span className="sb-text">
                <span className="sb-label">GitHub</span>
                <span className="sb-handle">@aniket-311211</span>
              </span>
              <span className="sb-arrow" aria-hidden="true">↗</span>
            </a>

            <a className="social-btn" href={CONTACT.linkedin} target="_blank" rel="noreferrer" data-hover>
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="M13.63 13.63h-2.37V9.9c0-.89-.02-2.03-1.24-2.03-1.24 0-1.43.97-1.43 1.97v3.79H6.22V6h2.27v1.04h.03c.32-.6 1.09-1.23 2.24-1.23 2.4 0 2.84 1.58 2.84 3.63v4.19ZM3.55 4.96a1.38 1.38 0 1 1 0-2.75 1.38 1.38 0 0 1 0 2.75Zm1.19 8.67H2.36V6h2.38v7.63ZM14.82 0H1.18C.53 0 0 .52 0 1.16v13.68C0 15.48.53 16 1.18 16h13.64c.65 0 1.18-.52 1.18-1.16V1.16C16 .52 15.47 0 14.82 0Z"/>
              </svg>
              <span className="sb-text">
                <span className="sb-label">LinkedIn</span>
                <span className="sb-handle">Aniket Khatua</span>
              </span>
              <span className="sb-arrow" aria-hidden="true">↗</span>
            </a>
          </div>
        </div>

        <div className="contact-bird" data-fade>
          <Phoenix />
        </div>
      </div>

      <div className="copy-toast" ref={toastRef}>email copied ✓</div>
    </section>
  )
}
