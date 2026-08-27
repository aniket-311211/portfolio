import { useEffect } from 'react'
import gsap from 'gsap'
import { prefersReduced } from '../App.jsx'

/** Reveal any [data-fade] and .reveal-line>span inside the ref'd root on scroll. */
export function useSectionReveal(rootRef) {
  useEffect(() => {
    if (prefersReduced()) return
    const root = rootRef.current
    if (!root) return
    const ctx = gsap.context(() => {
      root.querySelectorAll('[data-fade]').forEach((el) => {
        gsap.to(el, {
          opacity: 1,
          y: 0,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 88%' },
        })
      })
      root.querySelectorAll('.reveal-line > span').forEach((el) => {
        gsap.to(el, {
          y: 0,
          duration: 1.1,
          ease: 'power4.out',
          scrollTrigger: { trigger: el.parentElement, start: 'top 86%' },
        })
      })
    }, root)
    return () => ctx.revert()
  }, [rootRef])
}

/** Small mono eyebrow label above section titles */
export function Triple({ t }) {
  return (
    <div className="triple" data-fade>
      <span className="t-prop">{t}</span>
    </div>
  )
}

/** Section heading with masked line reveal. Accepts array of lines; strings wrapped in ~tildes~ get the stage voice. */
export function SectionTitle({ lines }) {
  return (
    <h2 className="section-title">
      {lines.map((line, i) => (
        <span className="reveal-line" key={i}>
          <span>{renderVoice(line)}</span>
        </span>
      ))}
    </h2>
  )
}

export function renderVoice(text) {
  const parts = text.split(/~([^~]+)~/g)
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <em className="stage-voice" key={i}>
        {part}
      </em>
    ) : (
      part
    ),
  )
}
