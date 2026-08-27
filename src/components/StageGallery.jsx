import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { STAGE } from '../data/content.js'
import { Triple, SectionTitle, useSectionReveal } from './shared.jsx'
import { prefersReduced } from '../App.jsx'

/*
 * Depth gallery — each image sits on its own z-layer and scroll drives the
 * camera through the stack: a photo rises out of the fog, fills the frame,
 * passes the lens, and sets the background colour on its way. Scroll velocity
 * tilts the planes; the pointer adds per-plane parallax.
 */

const GAP = 3.4 // z-distance between photos
const START_Z = 4 // camera start distance from first photo
const VIEW_D = 2.6 // distance at which a photo is "featured" (front & center)
const CAM_END = 0.94 // camera finishes near the end; short dwell on the last photo, then release
const X_DRIFT = [0.9, -1.0, 0.55, -0.6, 1.05, -0.85, 0.7, -0.5]
const Y_DRIFT = [0.25, -0.2, 0.35, -0.3, 0.15, 0.3, -0.25, 0.2]

// total camera travel: last photo ends exactly at the featured distance
const travelFor = (n) => GAP * (n - 1) + (START_Z - VIEW_D)

function DepthScene({ progressRef, velRef }) {
  const { camera, scene } = useThree()
  const groupRefs = useRef([])
  const matRefs = useRef([])
  const bgColor = useRef(new THREE.Color('#0b0805'))
  const targetColor = useRef(new THREE.Color('#0b0805'))

  const urls = useMemo(() => STAGE.gallery.map((g) => g.img), [])
  const textures = useLoader(THREE.TextureLoader, urls)

  const items = useMemo(() => {
    return textures.map((tex, i) => {
      tex.colorSpace = THREE.SRGBColorSpace
      const aspect = tex.image.width / tex.image.height
      let w, h
      if (aspect >= 1) {
        w = 3.0
        h = w / aspect
      } else {
        h = 2.2
        w = h * aspect
      }
      return {
        tex,
        w,
        h,
        x: X_DRIFT[i % X_DRIFT.length],
        y: Y_DRIFT[i % Y_DRIFT.length],
        z: -i * GAP,
        tint: new THREE.Color(STAGE.gallery[i].tint).multiplyScalar(0.55),
      }
    })
  }, [textures])

  // ambient dust drifting in the tunnel
  const dustGeo = useMemo(() => {
    const n = 260
    const arr = new Float32Array(n * 3)
    const total = GAP * STAGE.gallery.length + START_Z + 4
    for (let i = 0; i < n; i++) {
      arr[i * 3] = (Math.random() * 2 - 1) * 5.5
      arr[i * 3 + 1] = (Math.random() * 2 - 1) * 3.2
      arr[i * 3 + 2] = START_Z + 2 - Math.random() * total
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3))
    return g
  }, [])

  useEffect(() => {
    scene.background = bgColor.current
    scene.fog = new THREE.Fog(bgColor.current, 7, 15)
    return () => {
      scene.background = null
      scene.fog = null
    }
  }, [scene])

  useFrame((state) => {
    const n = items.length
    const travel = travelFor(n)
    // camera finishes early; the last stretch of scroll dwells on photo n
    const p = Math.min(1, progressRef.current / CAM_END)

    // camera glides through z, with soft mouse orbit
    const targetZ = START_Z - p * travel
    camera.position.z += (targetZ - camera.position.z) * 0.11
    camera.position.x += (state.pointer.x * 0.35 - camera.position.x) * 0.05
    camera.position.y += (state.pointer.y * 0.22 - camera.position.y) * 0.05
    camera.lookAt(0, 0, camera.position.z - 6)

    // velocity decays back to rest
    velRef.current *= 0.9
    const tilt = THREE.MathUtils.clamp(velRef.current, -1, 1)

    let nearest = 0
    let nearestD = Infinity

    items.forEach((it, i) => {
      const g = groupRefs.current[i]
      const m = matRefs.current[i]
      if (!g || !m) return
      const d = camera.position.z - it.z // distance ahead of camera

      // fade up out of the fog, and out again early — gone well before the
      // plane grows huge near the lens
      const farOp = THREE.MathUtils.clamp((12 - d) / 4.5, 0, 1)
      const nearOp = THREE.MathUtils.clamp((d - 1.1) / 1.1, 0, 1)
      m.opacity = Math.min(farOp, nearOp)

      // parallax, plus an upward exit that starts while the plane is mid-size
      const lift = d < 2.4 ? (2.4 - d) * 1.1 : 0
      g.position.x = it.x + state.pointer.x * 0.22
      g.position.y = it.y + state.pointer.y * 0.16 + lift
      g.rotation.x = tilt * 0.16
      g.rotation.y = state.pointer.x * 0.05

      if (d > 1.1 && d < nearestD) {
        nearestD = d
        nearest = i
      }
    })

    // mood background follows the photo in front of the lens
    targetColor.current.copy(items[nearest].tint)
    bgColor.current.lerp(targetColor.current, 0.035)
    if (scene.fog) scene.fog.color.copy(bgColor.current)
  })

  return (
    <>
      {items.map((it, i) => (
        <group key={i} ref={(el) => (groupRefs.current[i] = el)} position={[it.x, it.y, it.z]}>
          <mesh>
            <planeGeometry args={[it.w, it.h]} />
            <meshBasicMaterial
              ref={(el) => (matRefs.current[i] = el)}
              map={it.tex}
              transparent
              opacity={0}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      <points geometry={dustGeo}>
        <pointsMaterial color="#f6de9c" size={0.025} sizeAttenuation transparent opacity={0.5} depthWrite={false} />
      </points>
    </>
  )
}

/* ------------------ fallback: simple horizontal strip ------------------ */

function FlatGallery() {
  return (
    <div className="gallery-wrap native-scroll">
      <div className="gallery-track">
        {STAGE.gallery.map((g) => (
          <figure className={`gcard${g.wide ? '' : ' tall'}`} key={g.img}>
            <img src={g.img} alt={`${g.award} — ${g.event}`} loading="lazy" style={{ transform: 'none' }} />
            <figcaption className="gcard-meta">
              <span className="gcard-award">{g.award}</span>
              <div className="gcard-event">{g.event}</div>
              <p className="gcard-note">{g.note}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}

/* ------------------ section ------------------ */

export default function StageGallery() {
  const rootRef = useRef(null)
  const captionRef = useRef(null)
  const progressRef = useRef(0)
  const velRef = useRef(0)
  const [idx, setIdx] = useState(0)
  const [sceneLive, setSceneLive] = useState(false) // render only while on screen
  const reduced = useMemo(() => prefersReduced(), [])
  const total = STAGE.gallery.length
  useSectionReveal(rootRef)

  useEffect(() => {
    if (reduced) return
    const st = ScrollTrigger.create({
      trigger: rootRef.current,
      start: 'top top',
      end: '+=' + total * window.innerHeight * 0.72,
      pin: true,
      scrub: 0.5,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        progressRef.current = self.progress
        velRef.current = THREE.MathUtils.clamp(self.getVelocity() / 4500, -1.4, 1.4)
        // caption index derived from the SAME camera math as the 3D scene,
        // so the text always matches the photo in front of the lens
        const p = Math.min(1, self.progress / CAM_END)
        const camZ = START_Z - p * travelFor(total)
        const featured = Math.round((VIEW_D - camZ) / GAP)
        setIdx(THREE.MathUtils.clamp(featured, 0, total - 1))
      },
    })
    return () => st.kill()
  }, [reduced, total])

  /* Gate the 3D on visibility: on screen and tab focused. The generous
   * rootMargin spins it up just before it scrolls into view, because the pin
   * starts at the very top of the section and must not show a cold frame. */
  useEffect(() => {
    const el = rootRef.current
    if (!el) return undefined
    let onScreen = false
    const sync = () => setSceneLive(onScreen && !document.hidden)
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync() },
      { rootMargin: '60% 0px 60% 0px', threshold: 0.01 })
    io.observe(el)
    document.addEventListener('visibilitychange', sync)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  // caption crossfade on photo change
  useEffect(() => {
    if (reduced || !captionRef.current) return
    gsap.fromTo(captionRef.current, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' })
  }, [idx, reduced])

  const g = STAGE.gallery[idx]

  if (reduced) {
    return (
      <section className="section stage-sec" id="stage" ref={rootRef}>
        <div className="container stage-head">
          <div>
            <Triple t={STAGE.triple} />
            <SectionTitle lines={['The stage', '~record~']} />
          </div>
        </div>
        <FlatGallery />
      </section>
    )
  }

  return (
    <section className="stage-sec depth-mode" id="stage" ref={rootRef}>
      <div className="depth-canvas" aria-hidden="true">
        {/* frameloop 'never' while off screen or the tab is hidden: R3F stops
            rendering rather than drawing a scene nobody can see */}
        <Canvas dpr={[1, 1.75]} frameloop={sceneLive ? 'always' : 'never'} camera={{ position: [0, 0, START_Z], fov: 55, near: 0.1, far: 40 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
          <Suspense fallback={null}>
            <DepthScene progressRef={progressRef} velRef={velRef} />
          </Suspense>
        </Canvas>
      </div>

      <div className="depth-head container">
        <div>
          <Triple t={STAGE.triple} />
          <SectionTitle lines={['The stage', '~record~']} />
        </div>
        <div className="stage-count" data-fade>
          <b>{String(idx + 1).padStart(2, '0')}</b> / {String(total).padStart(2, '0')}
        </div>
      </div>

      <div className="depth-caption" ref={captionRef}>
        <span className="gcard-award">{g.award}</span>
        <div className="gcard-event">{g.event}</div>
        <p className="gcard-note">{g.note}</p>
      </div>

      <div className="depth-hint" aria-hidden="true">keep scrolling — the gallery is deep</div>
    </section>
  )
}
