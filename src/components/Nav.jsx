import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { NAV } from '../data/content.js'
import MusicDock from './MusicDock.jsx'

export default function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const progressRef = useRef(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })

    const st = ScrollTrigger.create({
      start: 0,
      end: () => document.documentElement.scrollHeight - window.innerHeight,
      onUpdate: (self) => {
        if (progressRef.current) gsap.set(progressRef.current, { scaleX: self.progress })
      },
    })
    return () => {
      window.removeEventListener('scroll', onScroll)
      st.kill()
    }
  }, [])

  const go = (e, id) => {
    e.preventDefault()
    const el = document.getElementById(id)
    if (!el) return
    if (window.__lenis) window.__lenis.scrollTo(el, { offset: 0, duration: 1.4 })
    else el.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <nav className={`nav${scrolled ? ' scrolled' : ''}`} aria-label="Main navigation">
      <a href="#top" className="nav-logo" onClick={(e) => { e.preventDefault(); window.__lenis?.scrollTo(0, { duration: 1.4 }) }}>
        <span className="diamond">◆</span> aniket_khatua
      </a>
      <div className="nav-right">
        <div className="nav-links">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} onClick={(e) => go(e, n.id)}>
              {n.label}
            </a>
          ))}
        </div>
        <MusicDock />
      </div>
      <span className="nav-progress" ref={progressRef} />
    </nav>
  )
}
