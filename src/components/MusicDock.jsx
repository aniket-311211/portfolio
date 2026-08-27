import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { MUSIC } from '../data/content.js'
import { prefersReduced } from '../App.jsx'

/*
 * Music dock. Autoplay policy differs by browser, so playback is attempted in
 * three stages: unmuted autoplay; failing that a muted start (almost always
 * allowed) unmuted from the top on the first scroll or pointer move; failing
 * that the first real activation anywhere — click, tap or keypress.
 * Tracks auto-advance and wrap; skip cycles manually.
 */

// Safari keeps gesture-less unmutes silently "playing" with no sound, so it
// skips the soft-unmute stage and waits for a real tap.
const isSafari =
  typeof navigator !== 'undefined' &&
  /safari/i.test(navigator.userAgent) &&
  !/chrome|chromium|crios|android|edg/i.test(navigator.userAgent)

export default function MusicDock() {
  const audioRef = useRef(null)
  const idxRef = useRef(0)
  const [playing, setPlaying] = useState(false)
  const [idx, setIdx] = useState(0)
  const [dead, setDead] = useState(false)
  const failsRef = useRef(0)
  const userPausedRef = useRef(false)
  const armedRef = useRef(false)
  const softArmedRef = useRef(false)

  /* ---- stage 1: audible start of the current track ---- */
  const startCurrent = () => {
    const audio = audioRef.current
    audio.muted = false
    audio.src = MUSIC.tracks[idxRef.current].src
    audio.play().then(() => {
      failsRef.current = 0
      setPlaying(true)
      fadeTo(MUSIC.volume)
    }).catch((err) => {
      if (err && err.name === 'NotAllowedError') {
        mutedRoll() // stage 2: silent start, unmute on the first gesture
        return
      }
      failsRef.current++
      if (failsRef.current >= MUSIC.tracks.length) {
        setDead(true)
        setPlaying(false)
      } else {
        jump(1, true)
      }
    })
  }

  /* ---- stage 2: muted playback is allowed almost everywhere ---- */
  const mutedRoll = () => {
    const audio = audioRef.current
    audio.muted = true
    audio.play().then(() => {
      softArm()
      armActivation()
    }).catch(() => {
      audio.muted = false
      armActivation() // even muted was blocked (Brave shields); wait for a real tap
    })
  }

  /* ---- unmute on the first soft gesture (scroll / mouse move) ---- */
  const softArm = () => {
    if (softArmedRef.current || isSafari) return // Safari: real tap only
    softArmedRef.current = true
    const tryUnmute = () => {
      const audio = audioRef.current
      if (userPausedRef.current || !audio.muted) return
      if (audio.paused) return
      audio.muted = false
      audio.currentTime = 0 // start the song properly, from the top
      fadeTo(MUSIC.volume)
      setPlaying(true)
      // some browsers pause the element in response to a gesture-less unmute;
      // detect that and hand over to the real-activation path
      setTimeout(() => {
        if (audio.paused || audio.muted) setPlaying(false)
      }, 300)
    }
    ;['wheel', 'scroll', 'pointermove', 'touchstart'].forEach((ev) =>
      window.addEventListener(ev, tryUnmute, { once: true, passive: true }),
    )
  }

  /* ---- stage 3: the first real activation always wins ---- */
  const armActivation = () => {
    if (armedRef.current) return
    armedRef.current = true
    const arm = (e) => {
      if (userPausedRef.current) return
      // let the dock's own buttons handle their clicks without interference
      if (e.target && e.target.closest && e.target.closest('.music-dock')) return
      const audio = audioRef.current
      if (audio.paused) {
        startCurrent()
      } else if (audio.muted) {
        audio.muted = false
        audio.currentTime = 0
        fadeTo(MUSIC.volume)
        setPlaying(true)
      }
    }
    ;['pointerdown', 'keydown', 'touchend', 'click'].forEach((ev) =>
      window.addEventListener(ev, arm, { once: true, passive: true }),
    )
  }

  useEffect(() => {
    // each page load starts on a random track
    const start = Math.floor(Math.random() * MUSIC.tracks.length)
    idxRef.current = start
    setIdx(start)

    const audio = new Audio()
    audio.preload = 'auto'
    audio.volume = 0
    audioRef.current = audio

    const onEnded = () => jump(1, true)
    const onError = () => {
      failsRef.current++
      if (failsRef.current >= MUSIC.tracks.length) {
        setDead(true)
        setPlaying(false)
      } else {
        jump(1, true)
      }
    }
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('error', onError)

    const t = setTimeout(() => startCurrent(), 350)

    return () => {
      clearTimeout(t)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
      audio.pause()
      audio.src = ''
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fadeTo = (v, then) => {
    const audio = audioRef.current
    if (prefersReduced()) {
      audio.volume = v
      then?.()
      return
    }
    gsap.to(audio, { volume: v, duration: 0.6, ease: 'power1.inOut', onComplete: then })
  }

  const jump = (dir, keepPlaying) => {
    idxRef.current = (idxRef.current + dir + MUSIC.tracks.length) % MUSIC.tracks.length
    setIdx(idxRef.current)
    const audio = audioRef.current
    const shouldPlay = keepPlaying || !audio.paused
    if (shouldPlay) startCurrent()
    else audio.src = MUSIC.tracks[idxRef.current].src
  }

  const toggle = () => {
    if (dead) return
    const audio = audioRef.current
    if (audio.paused) {
      userPausedRef.current = false
      startCurrent()
    } else if (audio.muted) {
      // already rolling muted; this click is the gesture the browser wanted
      userPausedRef.current = false
      audio.muted = false
      audio.currentTime = 0
      fadeTo(MUSIC.volume)
      setPlaying(true)
    } else {
      userPausedRef.current = true
      fadeTo(0, () => {
        audio.pause()
        setPlaying(false)
      })
    }
  }

  return (
    <div className={`music-dock${dead ? ' is-dead' : ''}`} title={dead ? 'add tracks to public/music/' : `${MUSIC.tracks[idx].name} · ${idx + 1}/${MUSIC.tracks.length}`}>
      <button
        className={`md-play${playing ? ' on' : ''}`}
        onClick={toggle}
        aria-label={playing ? 'pause music' : 'play music'}
        data-hover
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <button className="md-skip" onClick={() => !dead && jump(1, playing)} aria-label="next track" data-hover>
        »
      </button>
      <span className={`md-eq${playing ? ' live' : ''}`} aria-hidden="true">
        <i /><i /><i />
      </span>
    </div>
  )
}
