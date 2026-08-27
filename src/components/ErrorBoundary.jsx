import { Component } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/*
 * SectionBoundary — one failure domain per animated section. A throw collapses
 * that section to a static card and keeps its anchor id, so Nav still resolves
 * the link and the rest of the page carries on.
 *
 * Scope: React boundaries only catch throws from render, lifecycle methods and
 * constructors — not from event handlers, rAF/timeout callbacks or rejected
 * promises. Drum3D and Phoenix guard their own draw loops for that reason.
 */

export default class SectionBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error, info) {
    // the only signal a visitor's broken section leaves behind, and it names
    // the section that died
    // eslint-disable-next-line no-console
    console.error(`section "${this.props.name || 'unknown'}" crashed — showing its fallback`, error, info)
  }

  componentDidUpdate(_prevProps, prevState) {
    // the section just collapsed from full height to a small card, so every
    // ScrollTrigger below it is measuring against a stale page height
    if (!prevState.failed && this.state.failed) {
      requestAnimationFrame(() => {
        try {
          ScrollTrigger.refresh()
        } catch {
          /* refresh is best-effort; never throw out of a fallback */
        }
      })
    }
  }

  render() {
    if (!this.state.failed) return this.props.children

    const { id, name } = this.props
    return (
      <section
        className="section container section-fallback"
        {...(id ? { id } : {})}
        aria-label={name || 'Section unavailable'}
      >
        <p className="section-fallback-note">
          <span aria-hidden="true">◆</span>{' '}
          {name ? `The ${name} scene could not load in this browser.` : 'This scene could not load in this browser.'}{' '}
          Everything else on the page still works.
        </p>
      </section>
    )
  }
}
