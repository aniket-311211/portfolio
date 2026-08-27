import { useEffect, useRef, useState } from 'react'

/*
 * Experience — a cinematic "window on the work". The dropdown selects which
 * experience is showing; its badge and accomplishments render below, and each
 * accomplishment switches the ambient clip behind the window frame.
 *
 * Append to EXPERIENCES to add another role; the picker builds itself.
 */

const WINDOW_FRAME = '/images/exp-frame.webp'

const EXPERIENCES = [
  {
    org: 'Open Knowledge Initiative',
    location: 'IIIT Hyderabad',
    dates: 'May – June 2026',
    badge: 'Summer Internship — Wikimedia Open-Data & Digitization',
    statements: [
      {
        prop: 'Linked Open Data',
        title: 'Modeled 50+ literary works as linked open data',
        body: 'Published authors and works as structured, interlinked entities on Wikidata built a RDF knowledge graph with ontology compliant work–edition linkage.',
        label: 'Linked Open Data',
        video:
          '/video/exp-1.mp4',
      },
      {
        prop: 'Python ETL',
        title: 'Engineered a Python ETL pipeline for Batch Imports',
        body: 'Automated conversion of raw CSV metadata into QuickStatements commands; authored SPARQL queries against the Wikidata Query Service for gap analysis, entity resolution, deduplication and validation.',
        label: 'Python · ETL',
        video:
          '/video/exp-2.mp4',
      },
      {
        prop: 'OCR Digitization',
        title: 'Ran large scale digitization & data quality assurance',
        body: 'OCR text proofreading on Wikisource, DjVu media asset ingestion to Wikimedia Commons, and index-page construction linking scans to transcription workflows.',
        label: 'OCR · Digitization',
        video:
          '/video/exp-3.mp4',
      },
    ],
  },
]

const CSS = `
@keyframes exp-bob   { 0%, 100% { transform: translateY(0) scale(1.03); } 50% { transform: translateY(-6px) scale(1.03); } }
@keyframes exp-drift { from { transform: scale(1.06); } to { transform: scale(1.14); } }
.exp-cine { position: relative; width: 100%; height: 100svh; min-height: 640px; overflow: hidden; background: #05070a; color: var(--ivory); }
.exp-cine-video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; filter: saturate(0.9) brightness(0.82) contrast(1.05); transition: opacity 1000ms ease-in-out; animation: exp-drift 22s ease-in-out infinite alternate; will-change: opacity; }
.exp-cine-video.is-active { opacity: 1; }
.exp-cine-grade { position: absolute; inset: 0; z-index: 1; pointer-events: none; background: linear-gradient(180deg, rgba(5,10,7,0.62) 0%, rgba(5,10,7,0.14) 26%, rgba(5,10,7,0.30) 62%, rgba(5,10,7,0.86) 100%); }
.exp-cine-cast { position: absolute; inset: 0; z-index: 1; pointer-events: none; mix-blend-mode: overlay; background: radial-gradient(ellipse 120% 90% at 50% 42%, var(--glow), transparent 60%); }
.exp-cine-frame { position: absolute; inset: 0; z-index: 2; pointer-events: none; width: 100%; height: 100%; object-fit: cover; animation: exp-bob 3s ease-in-out infinite; will-change: transform; }
.exp-cine-content { position: absolute; inset: 0; z-index: 3; display: flex; flex-direction: column; padding: clamp(20px, 4.2vh, 42px) clamp(22px, 7vw, 110px); }
.exp-cine-center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.exp-cine-eyebrow { display: flex; align-items: center; gap: 11px; margin-top: clamp(-40px, -4.4vh, -14px); margin-bottom: clamp(26px, 4vh, 40px); font-family: var(--font-display); font-weight: 800; font-size: clamp(15px, 1.7vw, 19px); letter-spacing: 0.15em; text-transform: uppercase; color: #12ce73ff; text-shadow: 0 2px 10px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.85); }
.exp-cine-eyebrow .dia { color: #12ce73ff; }
.exp-cine-eyebrow .dash { opacity: 0.65; color: #12ce73ff; }

/* picker */
.exp-cine-pick { position: relative; z-index: 20; }
.exp-cine-trigger { display: inline-flex; align-items: center; gap: 20px; padding: 14px 24px; border-radius: 999px; cursor: pointer; background: rgba(8,14,10,0.44); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1px solid rgba(70,227,162,0.30); box-shadow: inset 0 1px 1px rgba(255,255,255,0.10), 0 10px 34px rgba(0,0,0,0.42); transition: border-color 0.3s; }
.exp-cine-trigger:hover { border-color: rgba(70,227,162,0.55); }
.exp-cine-trigger .tw { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; text-align: left; }
.exp-cine-trigger .row { display: flex; align-items: center; gap: 10px; }
.exp-cine-trigger .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent-bright); box-shadow: 0 0 10px rgba(70,227,162,0.9); }
.exp-cine-trigger .org { font-family: var(--font-display); font-weight: 500; font-size: clamp(1.1rem, 1.9vw, 1.5rem); letter-spacing: -0.01em; color: #f4f0e7; white-space: nowrap; }
.exp-cine-trigger .meta { padding-left: 17px; font-family: var(--font-mono); font-size: 11px; letter-spacing: 0.05em; color: var(--mist); }
.exp-cine-chev { font-size: 18px; color: #c9b78a; transition: transform 0.3s ease; }
.exp-cine-chev.is-open { transform: rotate(180deg); }

.exp-cine-menu { position: absolute; top: calc(100% + 12px); left: 50%; transform: translateX(-50%) translateY(-8px); min-width: 300px; max-width: min(92vw, 420px); padding: 7px; border-radius: 16px; z-index: 30; background: rgba(8,14,10,0.74); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); border: 1px solid rgba(239,234,224,0.14); box-shadow: 0 24px 54px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,255,255,0.08); display: flex; flex-direction: column; gap: 2px; text-align: left; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity 0.24s ease, transform 0.24s ease, visibility 0.24s; }
.exp-cine-menu.is-open { opacity: 1; visibility: visible; pointer-events: auto; transform: translateX(-50%) translateY(0); }
.exp-cine-menu-head { padding: 8px 12px 6px; font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--mist); }
.exp-cine-opt { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 15px; border-radius: 11px; cursor: pointer; background: transparent; border: 1px solid transparent; transition: background 0.3s, border-color 0.3s; }
.exp-cine-opt:hover { background: rgba(18,166,107,0.14); }
.exp-cine-opt.is-active { background: rgba(18,166,107,0.14); border-color: rgba(70,227,162,0.32); }
.exp-cine-opt .ow { display: flex; flex-direction: column; gap: 3px; text-align: left; }
.exp-cine-opt .org { font-family: var(--font-display); font-weight: 500; font-size: 1rem; letter-spacing: -0.01em; color: #f4f0e7; white-space: nowrap; }
.exp-cine-opt .meta { font-family: var(--font-mono); font-size: 10.5px; letter-spacing: 0.04em; color: var(--mist); }
.exp-cine-opt .odot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; background: transparent; }
.exp-cine-opt.is-active .odot { background: var(--accent-bright); box-shadow: 0 0 10px rgba(70,227,162,0.9); }
.exp-cine-backdrop { position: fixed; inset: 0; z-index: 10; }

.exp-cine-badge { margin-top: clamp(18px, 2.8vh, 26px); display: inline-flex; align-items: center; gap: 9px; padding: 8px 18px; border-radius: 999px; background: rgba(8,14,10,0.30); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid rgba(239,234,224,0.15); box-shadow: inset 0 1px 1px rgba(255,255,255,0.10); font-family: var(--font-mono); font-size: 11.5px; letter-spacing: 0.05em; color: #e6e0d4; text-shadow: 0 1px 12px rgba(0,0,0,0.6); }

.exp-cine-body { transition: opacity 0.26s ease, transform 0.26s ease; }
.exp-cine-body.is-fading { opacity: 0; transform: translateY(12px); }
.exp-cine-prop { margin-top: clamp(20px, 3.6vh, 36px); font-family: var(--font-mono); font-size: 13px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent-bright); text-shadow: 0 1px 14px rgba(0,0,0,0.7); }
.exp-cine-title { margin: 14px auto 0; max-width: min(20ch, 94%); font-family: var(--font-display); font-weight: 700; font-size: clamp(1.9rem, 4.8vw, 3.9rem); line-height: 1.02; letter-spacing: -0.02em; color: #f4f0e7; text-shadow: 0 6px 44px rgba(0,0,0,0.7); }
.exp-cine-lede { margin: clamp(16px, 2.6vh, 26px) auto 0; max-width: 56ch; font-size: clamp(1rem, 1.5vw, 1.18rem); line-height: 1.6; color: rgba(239,234,224,0.9); text-shadow: 0 2px 20px rgba(0,0,0,0.75); }

.exp-cine-switch-wrap { display: flex; flex-direction: column; align-items: center; gap: clamp(16px, 3vh, 26px); }
.exp-cine-switch { display: flex; align-items: stretch; justify-content: center; flex-wrap: wrap; gap: 6px; padding: 7px; border-radius: 20px; background: rgba(8,14,10,0.34); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid rgba(239,234,224,0.14); box-shadow: inset 0 1px 1px rgba(255,255,255,0.10); }
.exp-cine-btn { position: relative; display: flex; align-items: center; gap: 9px; padding: 11px 18px; border-radius: 14px; cursor: pointer; background: transparent; border: 1px solid transparent; transition: background 0.4s, border-color 0.4s, transform 0.3s; }
.exp-cine-btn:hover { transform: translateY(-2px); }
.exp-cine-btn.is-active { background: rgba(18,166,107,0.16); border-color: rgba(70,227,162,0.4); }
.exp-cine-btn .n { font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.06em; color: rgba(143,167,154,0.7); transition: color 0.4s; }
.exp-cine-btn.is-active .n { color: var(--accent-bright); }
.exp-cine-btn .l { font-size: clamp(12px, 1.3vw, 14px); white-space: nowrap; color: rgba(239,234,224,0.55); transition: color 0.4s; text-shadow: 0 1px 10px rgba(0,0,0,0.5); }
.exp-cine-btn.is-active .l { color: #f4f0e7; }
.exp-cine-btn .bar { position: absolute; left: 18px; right: 18px; bottom: 5px; height: 2px; border-radius: 2px; transform-origin: left; transform: scaleX(0); opacity: 0; background: linear-gradient(90deg, var(--accent), var(--accent-bright)); box-shadow: 0 0 12px rgba(70,227,162,0.7); transition: transform 0.45s cubic-bezier(0.6,0,0.2,1), opacity 0.4s; }
.exp-cine-btn.is-active .bar { transform: scaleX(1); opacity: 1; }
.exp-cine-cue { display: flex; align-items: center; gap: 12px; font-family: var(--font-mono); font-size: 11.5px; letter-spacing: 0.06em; color: var(--mist); text-shadow: 0 1px 10px rgba(0,0,0,0.7); }

html.reduced .exp-cine-video, html.reduced .exp-cine-frame { animation: none; }
html.reduced .exp-cine-frame { transform: scale(1.03); }
`

let injected = false
function useCineStyles() {
  useEffect(() => {
    if (injected) return
    const el = document.createElement('style')
    el.id = 'exp-cine-styles'
    el.textContent = CSS
    document.head.appendChild(el)
    injected = true
  }, [])
}

export default function Experience() {
  const rootRef = useRef(null)
  const [expIdx, setExpIdx] = useState(0)
  const [active, setActive] = useState(0)
  const [fading, setFading] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const locked = useRef(false)
  useCineStyles()

  function playAll() {
    setTimeout(() => {
      rootRef.current?.querySelectorAll('video').forEach((v) => {
        v.muted = true
        v.play?.().catch(() => { })
      })
    }, 60)
  }
  useEffect(() => { playAll() }, [expIdx])

  function pickExp(i) {
    setMenuOpen(false)
    if (i === expIdx || locked.current) return
    locked.current = true
    setFading(true)
    setTimeout(() => {
      setExpIdx(i)
      setActive(0)
      setFading(false)
    }, 260)
    setTimeout(() => { locked.current = false }, 1000)
  }

  function select(i) {
    if (i === active || locked.current) return
    locked.current = true
    setFading(true)
    setTimeout(() => {
      setActive(i)
      setFading(false)
    }, 260)
    setTimeout(() => { locked.current = false }, 1000)
  }

  const exp = EXPERIENCES[expIdx]
  const items = exp.statements
  const item = items[active]

  return (
    <section className="exp-cine" id="experience" ref={rootRef} aria-label="Experience">
      {items.map((s, i) => (
        <video
          key={`${expIdx}-${s.prop}`}
          className={`exp-cine-video${i === active ? ' is-active' : ''}`}
          src={s.video}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        />
      ))}

      <div className="exp-cine-grade" />
      <div className="exp-cine-cast" />
      <img className="exp-cine-frame" src={WINDOW_FRAME} alt="" aria-hidden="true" />

      <div className="exp-cine-content">
        {menuOpen && <div className="exp-cine-backdrop" onClick={() => setMenuOpen(false)} />}

        <div className="exp-cine-center">
          <div className="exp-cine-eyebrow">
            <span className="dia">◆</span>
            <span>experience</span>
            <span className="dash">—</span>
            <span>where I’ve worked</span>
          </div>

          {/* experience picker */}
          <div className="exp-cine-pick">
            <button
              className="exp-cine-trigger"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
            >
              <span className="tw">
                <span className="row">
                  <span className="dot" />
                  <span className="org">{exp.org}</span>
                </span>
                <span className="meta">{exp.location} · {exp.dates}</span>
              </span>
              <span className={`exp-cine-chev${menuOpen ? ' is-open' : ''}`}>▾</span>
            </button>

            <div className={`exp-cine-menu${menuOpen ? ' is-open' : ''}`} role="listbox">
              <div className="exp-cine-menu-head">choose an experience</div>
              {EXPERIENCES.map((e, i) => (
                <button
                  key={e.org}
                  className={`exp-cine-opt${i === expIdx ? ' is-active' : ''}`}
                  onClick={() => pickExp(i)}
                  role="option"
                  aria-selected={i === expIdx}
                >
                  <span className="ow">
                    <span className="org">{e.org}</span>
                    <span className="meta">{e.location} · {e.dates}</span>
                  </span>
                  <span className="odot" />
                </button>
              ))}
            </div>
          </div>

          <div className="exp-cine-badge">{exp.badge}</div>

          <div className={`exp-cine-body${fading ? ' is-fading' : ''}`}>
            <div className="exp-cine-prop">{item.prop}</div>
            <h2 className="exp-cine-title">{item.title}</h2>
            <p className="exp-cine-lede">{item.body}</p>
          </div>
        </div>

        <div className="exp-cine-switch-wrap">
          <div className="exp-cine-switch">
            {items.map((s, i) => (
              <button
                key={s.prop}
                className={`exp-cine-btn${i === active ? ' is-active' : ''}`}
                onClick={() => select(i)}
                aria-pressed={i === active}
              >
                <span className="n">0{i + 1}</span>
                <span className="l">{s.label}</span>
                <span className="bar" />
              </button>
            ))}
          </div>
          <div className="exp-cine-cue">
            <span>click to switch the view →</span>
          </div>
        </div>
      </div>
    </section>
  )
}
