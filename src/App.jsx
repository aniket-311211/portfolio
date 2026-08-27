import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

import Preloader from './components/Preloader.jsx'
import Cursor from './components/Cursor.jsx'
import Nav from './components/Nav.jsx'
import Hero from './components/Hero.jsx'
import About from './components/About.jsx'
import Experience from './components/Experience.jsx'
import SpotlightSwitch from './components/SpotlightSwitch.jsx'
import SectionBoundary from './components/ErrorBoundary.jsx'

/* Every section that pulls in three.js (~600 kB minified) is below the fold, so
 * each one loads as its own chunk and the hero can paint without the WebGL
 * stack. warmChunks() prefetches them once the preloader is done. */
const Projects = lazy(() => import('./components/Projects.jsx'))
const Skills = lazy(() => import('./components/Skills.jsx'))
const StageGallery = lazy(() => import('./components/StageGallery.jsx'))
const Contact = lazy(() => import('./components/Contact.jsx'))

const warmChunks = () =>
  Promise.all([
    import('./components/Projects.jsx'),
    import('./components/Skills.jsx'),
    import('./components/StageGallery.jsx'),
    import('./components/Contact.jsx'),
  ]).catch(() => {
    /* a chunk that will not download is handled by SectionBoundary on render */
  })

gsap.registerPlugin(ScrollTrigger)

export const prefersReduced = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* Reserves a viewport of space so a lazy section swapping in barely moves the
 * page, and keeps the anchor id alive for the nav while it loads. */
function SectionSkeleton({ id }) {
  return <div id={id} className="section-skeleton" aria-hidden="true" />
}

/* boundary + suspense in one wrapper, so no section can be added without a
 * failure domain around it */
function Section({ id, name, children }) {
  return (
    <SectionBoundary id={id} name={name}>
      <Suspense fallback={<SectionSkeleton id={id} />}>{children}</Suspense>
    </SectionBoundary>
  )
}

export default function App() {
  const [booted, setBooted] = useState(false)
  const lenisRef = useRef(null)

  useEffect(() => {
    if (prefersReduced()) document.documentElement.classList.add('reduced')

    const lenis = new Lenis({ smoothWheel: true, lerp: 0.09 })
    lenisRef.current = lenis
    window.__lenis = lenis

    lenis.on('scroll', ScrollTrigger.update)
    const raf = (time) => lenis.raf(time * 1000)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)

    const onLoad = () => ScrollTrigger.refresh()
    window.addEventListener('load', onLoad)

    return () => {
      gsap.ticker.remove(raf)
      lenis.destroy()
      window.removeEventListener('load', onLoad)
      // never leave a destroyed instance on the global: detail views read
      // window.__lenis to stop/start scroll and would freeze the page
      if (window.__lenis === lenis) window.__lenis = null
      // no global ScrollTrigger.kill() here — children kill their own triggers,
      // and a blanket kill would take out every other section's as well
    }
  }, [])

  // lock scroll during preloader
  useEffect(() => {
    const lenis = lenisRef.current
    if (!lenis) return
    if (!booted) lenis.stop()
    else {
      lenis.start()
      // sections mounted behind the preloader — recalc triggers
      requestAnimationFrame(() => ScrollTrigger.refresh())
      /* Pull the 3D chunks down while the visitor reads the hero, then
       * re-measure: each lazy section replaces a 100svh skeleton with its real
       * height (StageGallery alone is ~8 viewports once pinned), which moves
       * every trigger below it. Two rAFs so the swap is committed and painted. */
      warmChunks().then(() => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => ScrollTrigger.refresh()),
        )
      })
    }
  }, [booted])

  return (
    <>
      {!booted && <Preloader onDone={() => setBooted(true)} />}
      {/* first tab stop — skips the nav and the music dock on every load */}
      <a className="skip-link" href="#main">Skip to content</a>
      <Cursor />
      <Nav />
      {/* tabIndex -1 so the skip link moves focus here, not just the scroll
          position */}
      <main id="main" tabIndex={-1}>
        <SectionBoundary id="top" name="hero">
          <Hero booted={booted} />
        </SectionBoundary>
        <SectionBoundary id="about" name="about">
          <About />
        </SectionBoundary>
        <SectionBoundary id="experience" name="experience">
          <Experience />
        </SectionBoundary>
        <Section id="projects" name="projects">
          <Projects />
        </Section>
        <Section id="skills" name="skills">
          <Skills />
        </Section>
        <SectionBoundary name="spotlight">
          <SpotlightSwitch />
        </SectionBoundary>
        <Section id="stage" name="stage gallery">
          <StageGallery />
        </Section>
        <Section id="contact" name="contact">
          <Contact />
        </Section>
      </main>
    </>
  )
}
