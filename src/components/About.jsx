import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ABOUT, HERO } from '../data/content.js'
import { Triple, SectionTitle, useSectionReveal } from './shared.jsx'
import { prefersReduced } from '../App.jsx'

/*
 * About — the manifesto lights up word by word on scroll, key phrases set in
 * the golden stage-voice italic, closing on the quote.
 */

// split a manifesto string on ~gold~ markers into word spans
function renderManifesto(text) {
  const parts = text.split(/~([^~]+)~/g)
  const out = []
  parts.forEach((part, pi) => {
    const gold = pi % 2 === 1
    part.split(' ').forEach((word, wi) => {
      if (!word) return
      out.push(
        <span className={`w${gold ? ' hl' : ''}`} key={`${pi}-${wi}`}>
          {word}&nbsp;
        </span>,
      )
    })
  })
  return out
}

export default function About() {
  const rootRef = useRef(null)
  const photoRef = useRef(null)
  const imgRef = useRef(null)
  useSectionReveal(rootRef)

  useEffect(() => {
    if (prefersReduced()) return
    const ctx = gsap.context(() => {
      // photo curtain reveal
      gsap.to(photoRef.current, {
        clipPath: 'inset(0 0 0% 0)',
        duration: 1.3,
        ease: 'power4.inOut',
        scrollTrigger: { trigger: photoRef.current, start: 'top 80%' },
      })
      // inner parallax
      gsap.fromTo(
        imgRef.current,
        { yPercent: -8 },
        {
          yPercent: 8,
          ease: 'none',
          scrollTrigger: { trigger: photoRef.current, start: 'top bottom', end: 'bottom top', scrub: true },
        },
      )
      // manifesto: words light up as you scroll through them
      gsap.utils.toArray('.mani').forEach((p) => {
        gsap.to(p.querySelectorAll('.w'), {
          opacity: 1,
          y: 0,
          ease: 'none',
          stagger: 0.6,
          duration: 3,
          scrollTrigger: { trigger: p, start: 'top 82%', end: 'top 34%', scrub: 0.4 },
        })
      })
      // the closing quote
      gsap.fromTo(
        '.about-quote',
        { opacity: 0, y: 44, scale: 0.97 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 1,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.about-quote', start: 'top 84%' },
        },
      )
      // and its gold bar
      gsap.fromTo(
        '.about-quote',
        { '--bar': '0%' },
        { '--bar': '100%', duration: 1.1, ease: 'power3.inOut', scrollTrigger: { trigger: '.about-quote', start: 'top 84%' } },
      )
      // name lockup: the letters rise, then the surname wipes in
      gsap.to('.about-name .ch', {
        y: 0,
        rotate: 0,
        duration: 1,
        ease: 'power4.out',
        stagger: 0.045,
        scrollTrigger: { trigger: '.about-name', start: 'top 80%' },
      })
      gsap.to('.about-name .an-last', {
        clipPath: 'inset(0 0% 0 0%)',
        duration: 1.1,
        ease: 'power4.inOut',
        delay: 0.25,
        scrollTrigger: { trigger: '.about-name', start: 'top 80%' },
      })
    }, rootRef)
    return () => ctx.revert()
  }, [])

  return (
    <section className="section container" id="about" ref={rootRef}>
      <div className="section-head">
        <Triple t={ABOUT.triple} />
        <SectionTitle lines={['About']} />
      </div>

      <div className="about-grid">
        <figure className="about-photo" ref={photoRef} data-hover>
          <img ref={imgRef} src="/images/cover.webp" alt="Aniket Khatua speaking on stage with a microphone" loading="lazy" />
          <figcaption className="photo-tag">on the mic, as usual</figcaption>
        </figure>

        <div className="about-copy">
          <div className="about-name" aria-label="Aniket Khatua">
            <div className="triple an-eyebrow" data-fade>
              <span className="t-prop">{HERO.eyebrow}</span>
            </div>
            <span className="an-first" aria-hidden="true">
              {'ANIKET'.split('').map((c, i) => (
                <span className="ch-mask" key={i}>
                  <span className="ch">{c}</span>
                </span>
              ))}
            </span>
            <span className="an-last" aria-hidden="true">Khatua</span>
          </div>

          <p className="headline" data-fade>
            {ABOUT.headline[0]} <em>{ABOUT.headline[1]}</em>
          </p>

          {ABOUT.manifesto.map((text, i) => (
            <p className="mani" key={i}>{renderManifesto(text)}</p>
          ))}

          <blockquote className="about-quote">{ABOUT.quote}</blockquote>

          <div className="lang-block" data-fade>
            <div className="lang-label">languages spoken</div>
            <div className="lang-chips">
              {ABOUT.languages.map((l) => (
                <span className="chip" key={l}>{l}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
