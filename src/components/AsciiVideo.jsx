import { useEffect, useRef } from 'react'

/*
 * Hero backdrop: the video plays underneath and a live ASCII rendering of the
 * same video sits on top. The ASCII layer blends in while the cursor is moving
 * and dissolves back to the clean video when it rests.
 */

const RAMP = ' .,:;i1tfrxnuvczjXYUCLQ0OZ#MW&8%B@'
const CELL = 11
const ACTIVE_WINDOW = 750 // ms since last cursor move that counts as "active"

export default function AsciiVideo({ src, poster, activityRef }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const wrapRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const video = videoRef.current
    const ctx = canvas.getContext('2d', { alpha: false })
    const sample = document.createElement('canvas')
    const sctx = sample.getContext('2d', { willReadFrequently: true })

    let raf
    let visible = true
    let op = 0
    let cols = 0
    let rows = 0
    let cw = 0
    let ch = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)

    const resize = () => {
      const w = wrapRef.current.clientWidth
      const h = wrapRef.current.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = w + 'px'
      canvas.style.height = h + 'px'
      cw = CELL
      ch = CELL * 1.72
      cols = Math.ceil(w / cw)
      rows = Math.ceil(h / ch)
      sample.width = cols
      sample.height = rows
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.font = `${Math.round(ch * 0.82)}px 'JetBrains Mono', monospace`
      ctx.textBaseline = 'top'
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(wrapRef.current)

    const drawFrame = () => {
      const sw = video.videoWidth
      const sh = video.videoHeight
      if (!sw || !sh) return
      const scale = Math.max((cols * cw) / sw, (rows * ch) / sh)
      const dw = (sw * scale) / cw
      const dh = (sh * scale) / ch
      sctx.fillStyle = '#000'
      sctx.fillRect(0, 0, cols, rows)
      sctx.drawImage(video, (cols - dw) / 2, (rows - dh) / 2, dw, dh)
      const data = sctx.getImageData(0, 0, cols, rows).data

      ctx.fillStyle = '#050505'
      ctx.fillRect(0, 0, cols * cw, rows * ch)

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
          if (lum < 14) continue
          const c = RAMP[Math.min(RAMP.length - 1, ((lum / 255) * (RAMP.length - 1) + 1) | 0)]
          if (c === ' ') continue
          ctx.fillStyle = `rgb(${Math.min(255, r * 1.28) | 0},${Math.min(255, g * 1.28) | 0},${Math.min(255, b * 1.28) | 0})`
          ctx.fillText(c, x * cw, y * ch)
        }
      }
    }

    const loop = () => {
      const active = visible && performance.now() - (activityRef.current || 0) < ACTIVE_WINDOW
      op += ((active ? 1 : 0) - op) * 0.075
      if (op < 0.015) {
        op = 0
        canvas.style.opacity = '0'
      } else {
        canvas.style.opacity = op.toFixed(3)
        if (video.readyState >= 2) drawFrame()
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) video.play().catch(() => {})
      else video.pause()
    }, { threshold: 0.02 })
    io.observe(wrapRef.current)

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
    }
  }, [activityRef])

  return (
    <div className="hero-media" ref={wrapRef}>
      <video ref={videoRef} src={src} poster={poster} autoPlay muted loop playsInline preload="auto" />
      <canvas ref={canvasRef} className="ascii-canvas" />
    </div>
  )
}
