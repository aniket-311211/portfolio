import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { prefersReduced } from '../App.jsx'

const LINES = [
  { text: '> booting aniket-khatua.dev', ok: ' … ok' },
  { text: '> developer mode', ok: ' ✓' },
  { text: '> stage mode — MUN · debate · hosting', ok: ' ✓' },
  { text: '> lights · camera · cursor', ok: ' ▶' },
]

export default function Preloader({ onDone }) {
  const rootRef = useRef(null)
  const barRef = useRef(null)
  const countRef = useRef(null)
  const lineRefs = useRef([])
  const done = useRef(false)

  useEffect(() => {
    if (prefersReduced()) {
      onDone()
      return
    }

    const finish = () => {
      if (done.current) return
      done.current = true
      gsap.to(rootRef.current, {
        clipPath: 'inset(0 0 100% 0)',
        duration: 0.9,
        ease: 'power4.inOut',
        onComplete: onDone,
      })
    }

    // typewriter
    let charTimer
    let li = 0
    const typeLine = () => {
      if (li >= LINES.length) return
      const el = lineRefs.current[li]
      const { text, ok } = LINES[li]
      let ci = 0
      charTimer = setInterval(() => {
        ci++
        el.innerHTML = text.slice(0, ci)
        if (ci >= text.length) {
          clearInterval(charTimer)
          el.innerHTML = text + `<span class="ok">${ok}</span>`
          li++
          setTimeout(typeLine, 90)
        }
      }, 12)
    }
    typeLine()

    // progress
    const state = { p: 0 }
    const tween = gsap.to(state, {
      p: 100,
      duration: 2.4,
      ease: 'power2.inOut',
      onUpdate: () => {
        const v = Math.round(state.p)
        if (barRef.current) barRef.current.style.width = v + '%'
        if (countRef.current) countRef.current.textContent = v + '%'
      },
      onComplete: () => setTimeout(finish, 250),
    })

    // safety: never trap the user longer than 4.5s
    const safety = setTimeout(finish, 4500)

    return () => {
      clearInterval(charTimer)
      clearTimeout(safety)
      tween.kill()
    }
  }, [onDone])

  return (
    <div className="preloader" ref={rootRef} style={{ clipPath: 'inset(0 0 0% 0)' }} aria-label="Loading">
      <div className="preloader-inner">
        {LINES.map((_, i) => (
          <div className="boot-line" key={i} ref={(el) => (lineRefs.current[i] = el)} />
        ))}
        <div className="boot-line">
          <span className="boot-caret" />
        </div>
        <div className="boot-bar">
          <i ref={barRef} />
        </div>
        <div className="boot-count">
          <span>aniket-khatua.dev</span>
          <b ref={countRef}>0%</b>
        </div>
      </div>
    </div>
  )
}
