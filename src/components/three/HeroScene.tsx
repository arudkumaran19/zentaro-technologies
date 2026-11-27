import { Component, type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { ParticleGlobeLayer, type GlobePointerState } from './ParticleGlobe'

class WebGLErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}

// Official Zentaro Technologies mark traced coordinates (px, y-down)
const MARK = { w: 770, h: 505 }
const UPPER_SEVEN: Array<[number, number]> = [
  [105, 107],
  [511, 107],
  [320, 351],
  [483, 351],
  [766, 2],
  [187, 2],
]
const LOWER_CRADLE: Array<[number, number]> = [
  [2, 503],
  [660, 503],
  [765, 368],
  [232, 404],
  [426, 151],
  [281, 147],
]
const MARK_WIDTH = 1.7
const MARK_UNIT = MARK_WIDTH / MARK.w

function createMarkPieceGeometry(pts: Array<[number, number]>, depth = 0.2, bevel = 0.026): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape(
    pts.map((p) => new THREE.Vector2((p[0] - MARK.w / 2) * MARK_UNIT, (MARK.h / 2 - p[1]) * MARK_UNIT)),
  )
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 6,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    steps: 1,
    curveSegments: 1,
  })
  geo.translate(0, 0, -depth / 2)
  return geo
}

function createBrushedSurfaceTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 512
  cv.height = 512
  const cx = cv.getContext('2d')
  if (cx) {
    cx.fillStyle = '#E6ECF5'
    cx.fillRect(0, 0, 512, 512)
    for (let yy = 0; yy < 512; yy++) {
      const s = 212 + Math.floor(Math.random() * 42)
      cx.fillStyle = `rgb(${s},${s},${s})`
      cx.fillRect(0, yy, 512, 1)
    }
    for (let q = 0; q < 220; q++) {
      const s2 = 205 + Math.floor(Math.random() * 48)
      cx.fillStyle = `rgba(${s2},${s2},${s2},0.45)`
      cx.fillRect(Math.random() * 512, Math.floor(Math.random() * 512), 40 + Math.random() * 200, 1)
    }
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  tex.center.set(0.5, 0.5)
  tex.rotation = Math.atan2(349, 446)
  tex.repeat.set(1.6, 1.6)
  return tex
}

function DynamicCursorLight({
  pointerRef,
  reducedMotion,
}: {
  pointerRef: React.RefObject<GlobePointerState>
  reducedMotion: boolean
}) {
  const lightRef = useRef<THREE.PointLight>(null)
  const posRef = useRef({ x: 2.2, y: 1.4 })

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05)
    const ptr = pointerRef.current
    const targetX = !reducedMotion && ptr.active ? ptr.x * 3.8 : 2.2
    const targetY = !reducedMotion && ptr.active ? ptr.y * 2.6 + 0.8 : 1.4
    posRef.current.x = THREE.MathUtils.damp(posRef.current.x, targetX, 3.8, dt)
    posRef.current.y = THREE.MathUtils.damp(posRef.current.y, targetY, 3.8, dt)
    if (lightRef.current) {
      lightRef.current.position.set(posRef.current.x, posRef.current.y, 4.4)
    }
  })

  return <pointLight ref={lightRef} intensity={2.0} distance={14} decay={1.6} color="#8BA9FF" />
}

function ZentaroCenterSculpture({
  paused,
  reducedMotion,
  pointerRef,
  scrollOffsetRef,
}: {
  paused: boolean
  reducedMotion: boolean
  pointerRef: React.RefObject<GlobePointerState>
  scrollOffsetRef: React.RefObject<number>
}) {
  const sculptRef = useRef<THREE.Group>(null)
  const motionRef = useRef({ rx: 0.06, ry: -0.14, px: 0, py: 0 })

  const brushedMap = useMemo(() => createBrushedSurfaceTexture(), [])
  const upperGeo = useMemo(() => createMarkPieceGeometry(UPPER_SEVEN, 0.3, 0.034), [])
  const lowerGeo = useMemo(() => createMarkPieceGeometry(LOWER_CRADLE, 0.3, 0.034), [])
  const lowerEdgesGeo = useMemo(() => new THREE.EdgesGeometry(lowerGeo, 35), [lowerGeo])
  const upperEdgesGeo = useMemo(() => new THREE.EdgesGeometry(upperGeo, 35), [upperGeo])

  // Top "7" part: bright satin architectural white front cap faithful to the official logo
  const whiteTopSevenMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#F8FAFF',
        emissive: '#EEF3FF',
        emissiveIntensity: 0.28,
        metalness: 0.14,
        roughness: 0.24,
        roughnessMap: brushedMap,
        bumpMap: brushedMap,
        bumpScale: 0.0025,
        clearcoat: 0.72,
        clearcoatRoughness: 0.14,
        sheen: 0.45,
        sheenColor: '#FFFFFF',
        envMapIntensity: 1.45,
      }),
    [brushedMap],
  )

  // Top "7" extruded side walls & bevels: cool brushed metallic silver-cobalt so angle changes pop in 3D
  const whiteSideMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#B6C7E8',
        emissive: '#1B2D6B',
        emissiveIntensity: 0.08,
        metalness: 0.64,
        roughness: 0.28,
        roughnessMap: brushedMap,
        bumpMap: brushedMap,
        bumpScale: 0.003,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
        envMapIntensity: 1.55,
      }),
    [brushedMap],
  )

  // Bottom cradle part: deep glossy Zentaro cobalt blue
  const cobaltMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#0B3FD0',
        metalness: 0.72,
        roughness: 0.22,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
        emissive: '#06207A',
        emissiveIntensity: 0.35,
        envMapIntensity: 1.6,
      }),
    [],
  )

  // Bottom cradle side walls & bevels: deeper royal indigo-cobalt for crisp edge separation
  const cobaltSideMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#052278',
        metalness: 0.82,
        roughness: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        emissive: '#02103D',
        emissiveIntensity: 0.22,
        envMapIntensity: 1.75,
      }),
    [],
  )

  const cobaltEdgeMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#4C8DFF',
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      }),
    [],
  )

  const whiteEdgeMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      brushedMap.dispose()
      upperGeo.dispose()
      lowerGeo.dispose()
      lowerEdgesGeo.dispose()
      upperEdgesGeo.dispose()
      whiteTopSevenMat.dispose()
      whiteSideMat.dispose()
      cobaltMat.dispose()
      cobaltSideMat.dispose()
      cobaltEdgeMat.dispose()
      whiteEdgeMat.dispose()
    }
  }, [
    brushedMap,
    upperGeo,
    lowerGeo,
    lowerEdgesGeo,
    upperEdgesGeo,
    whiteTopSevenMat,
    whiteSideMat,
    cobaltMat,
    cobaltSideMat,
    cobaltEdgeMat,
    whiteEdgeMat,
  ])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1)
    if (!sculptRef.current) return

    const restRx = 0.06
    const restRy = -0.14
    const ptr = pointerRef.current
    const targetRx = !reducedMotion && ptr.active ? restRx - ptr.y * 0.2 : restRx
    const targetRy = !reducedMotion && ptr.active ? restRy + ptr.x * 0.34 : restRy
    const targetPx = !reducedMotion && ptr.active ? ptr.x * 0.09 : 0
    const targetPy = !reducedMotion && ptr.active ? ptr.y * 0.055 : 0

    motionRef.current.rx = THREE.MathUtils.damp(motionRef.current.rx, targetRx, 5.2, dt)
    motionRef.current.ry = THREE.MathUtils.damp(motionRef.current.ry, targetRy, 5.2, dt)
    motionRef.current.px = THREE.MathUtils.damp(motionRef.current.px, targetPx, 4.6, dt)
    motionRef.current.py = THREE.MathUtils.damp(motionRef.current.py, targetPy, 4.6, dt)

    const t = paused || reducedMotion ? 0 : state.clock.elapsedTime
    const scrollShift = reducedMotion ? 0 : scrollOffsetRef.current * 0.1

    sculptRef.current.rotation.y = Math.sin(t * 0.35) * 0.06 + motionRef.current.ry
    sculptRef.current.rotation.x = Math.sin(t * 0.28) * 0.02 + motionRef.current.rx
    sculptRef.current.position.x = motionRef.current.px
    sculptRef.current.position.y = Math.sin(t * 0.65) * 0.02 + motionRef.current.py - scrollShift
    sculptRef.current.position.z = 2.08 - scrollShift * 0.5
  })

  return (
    <group ref={sculptRef} position={[0, 0, 2.08]} rotation={[0.06, -0.14, 0]}>
      <mesh geometry={upperGeo} material={[whiteTopSevenMat, whiteSideMat]} position={[0, 0, 0.014]} />
      <lineSegments geometry={upperEdgesGeo} material={whiteEdgeMat} position={[0, 0, 0.014]} />
      <mesh geometry={lowerGeo} material={[cobaltMat, cobaltSideMat]} position={[0, 0, -0.012]} />
      <lineSegments geometry={lowerEdgesGeo} material={cobaltEdgeMat} position={[0, 0, -0.012]} />
    </group>
  )
}

interface RingConfig {
  r: number
  t: number
  rot: [number, number, number]
  sz: number
  sx: number
  color: string
  metalness: number
  roughness: number
  opacity: number
}

const RING_CONFIGS: RingConfig[] = [
  {
    r: 1.8,
    t: 0.011,
    rot: [Math.PI * 0.36, 0.24, 0.15],
    sz: 0.06,
    sx: 0.015,
    color: '#C8CED8',
    metalness: 1,
    roughness: 0.3,
    opacity: 0.9,
  },
  {
    r: 1.93,
    t: 0.008,
    rot: [-Math.PI * 0.28, -0.42, 0.52],
    sz: -0.045,
    sx: 0.012,
    color: '#2F5BE0',
    metalness: 0.8,
    roughness: 0.28,
    opacity: 0.85,
  },
  {
    r: 2.05,
    t: 0.006,
    rot: [Math.PI * 0.14, 0.64, -0.38],
    sz: 0.032,
    sx: -0.01,
    color: '#C9AE86',
    metalness: 0.95,
    roughness: 0.3,
    opacity: 0.6,
  },
]

function OrbitalRingsLayer({
  paused,
  reducedMotion,
  pointerRef,
  scrollOffsetRef,
}: {
  paused: boolean
  reducedMotion: boolean
  pointerRef: React.RefObject<GlobePointerState>
  scrollOffsetRef: React.RefObject<number>
}) {
  const clusterRef = useRef<THREE.Group>(null)
  const ringRefs = useRef<Array<THREE.Mesh | null>>([])
  const tiltRef = useRef({ x: 0, y: 0 })

  const ringsData = useMemo(
    () =>
      RING_CONFIGS.map((cfg) => ({
        cfg,
        geo: new THREE.TorusGeometry(cfg.r, cfg.t, 14, 200),
        mat: new THREE.MeshStandardMaterial({
          color: cfg.color,
          metalness: cfg.metalness,
          roughness: cfg.roughness,
          transparent: true,
          opacity: cfg.opacity,
          envMapIntensity: 1.4,
        }),
      })),
    [],
  )

  useEffect(() => {
    return () => {
      ringsData.forEach(({ geo, mat }) => {
        geo.dispose()
        mat.dispose()
      })
    }
  }, [ringsData])

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.1)
    const ptr = pointerRef.current

    const targetX = !reducedMotion && ptr.active ? -ptr.y * 0.14 : 0
    const targetY = !reducedMotion && ptr.active ? ptr.x * 0.18 : 0
    tiltRef.current.x = THREE.MathUtils.damp(tiltRef.current.x, targetX, 3.2, dt)
    tiltRef.current.y = THREE.MathUtils.damp(tiltRef.current.y, targetY, 3.2, dt)

    if (clusterRef.current) {
      const scrollShift = reducedMotion ? 0 : scrollOffsetRef.current * 0.14
      clusterRef.current.rotation.x = tiltRef.current.x
      clusterRef.current.rotation.y = tiltRef.current.y
      clusterRef.current.position.y = -scrollShift
    }

    if (!paused && !reducedMotion) {
      ringsData.forEach(({ cfg }, idx) => {
        const mesh = ringRefs.current[idx]
        if (!mesh) return
        mesh.rotation.z += dt * cfg.sz
        mesh.rotation.x += dt * cfg.sx
      })
    }
  })

  return (
    <group ref={clusterRef}>
      {ringsData.map(({ cfg, geo, mat }, idx) => (
        <mesh
          key={cfg.color}
          ref={(el) => {
            ringRefs.current[idx] = el
          }}
          geometry={geo}
          material={mat}
          rotation={cfg.rot}
        />
      ))}
    </group>
  )
}

function AmbientDatumField({ paused, reducedMotion }: { paused: boolean; reducedMotion: boolean }) {
  const pointsRef = useRef<THREE.Points>(null)

  const geo = useMemo(() => {
    const positions = new Float32Array(120 * 3)
    for (let j = 0; j < 120; j++) {
      const t2 = (j / 120) * Math.PI * 2 + (j % 5) * 0.4
      const rr = 2.5 + ((j * 17) % 100) / 70
      positions[j * 3] = Math.cos(t2) * rr
      positions[j * 3 + 1] = (((j * 29) % 100) / 100 - 0.5) * 3.8
      positions[j * 3 + 2] = Math.sin(t2) * rr - 0.5
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return g
  }, [])

  const mat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: '#D8DCE5',
        size: 0.026,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      geo.dispose()
      mat.dispose()
    }
  }, [geo, mat])

  useFrame((_state, delta) => {
    if (paused || reducedMotion || !pointsRef.current) return
    pointsRef.current.rotation.y += Math.min(delta, 0.1) * 0.03
  })

  return <points ref={pointsRef} geometry={geo} material={mat} frustumCulled={false} />
}

function StaticEmblemFallback() {
  return (
    <div className="hero-scene-static">
      <div className="hero-static-globe">
        <img src="/images/zentaro-mark.webp" alt="ZENTARO Technologies brand mark" width="128" height="87" />
      </div>
    </div>
  )
}

export default function HeroScene({
  paused = false,
  reducedMotion = false,
}: {
  paused?: boolean
  reducedMotion?: boolean
}) {
  const [systemReducedMotion, setSystemReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )
  const stageRef = useRef<HTMLDivElement>(null)
  const pointerRef = useRef<GlobePointerState>({ x: 0, y: 0, active: false })
  const heroPointerRef = useRef<GlobePointerState>({ x: 0, y: 0, active: false })
  const scrollOffsetRef = useRef(0)
  const [stageVisible, setStageVisible] = useState(true)
  const effectiveReducedMotion = reducedMotion || systemReducedMotion
  const staticMode = paused || effectiveReducedMotion || !stageVisible
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      setSystemReducedMotion(mq.matches)
      if (mq.matches) {
        pointerRef.current.active = false
        heroPointerRef.current.active = false
      }
    }
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  useEffect(() => {
    const el = stageRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setStageVisible(entry.isIntersecting)
        }
      },
      { rootMargin: '120px 0px', threshold: 0.01 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 768)
    window.addEventListener('resize', onResize, { passive: true })
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (staticMode || typeof window === 'undefined') {
      heroPointerRef.current.active = false
      return
    }
    const syncViewportPointer = (clientX: number, clientY: number) => {
      const vw = window.innerWidth || 1
      const vh = window.innerHeight || 1
      heroPointerRef.current.x = THREE.MathUtils.clamp((clientX / vw) * 2 - 1, -1, 1)
      heroPointerRef.current.y = THREE.MathUtils.clamp(-((clientY / vh) * 2 - 1), -1, 1)
      heroPointerRef.current.active = true
    }
    const onPointerMove = (event: globalThis.PointerEvent) => syncViewportPointer(event.clientX, event.clientY)
    const onPointerDown = (event: globalThis.PointerEvent) => syncViewportPointer(event.clientX, event.clientY)
    const onPointerLeaveWindow = () => {
      heroPointerRef.current.active = false
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    document.addEventListener('mouseleave', onPointerLeaveWindow)
    window.addEventListener('blur', onPointerLeaveWindow)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('mouseleave', onPointerLeaveWindow)
      window.removeEventListener('blur', onPointerLeaveWindow)
    }
  }, [staticMode])

  useEffect(() => {
    if (effectiveReducedMotion) {
      scrollOffsetRef.current = 0
      return
    }
    const onScroll = () => {
      scrollOffsetRef.current = Math.min(window.scrollY, 640) / 640
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [effectiveReducedMotion])

  const updatePointer = (clientX: number, clientY: number, currentTarget: HTMLDivElement) => {
    const rect = currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    pointerRef.current.x = ((clientX - rect.left) / rect.width) * 2 - 1
    pointerRef.current.y = -(((clientY - rect.top) / rect.height) * 2 - 1)
    pointerRef.current.active = true
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (staticMode) return
    updatePointer(event.clientX, event.clientY, event.currentTarget)
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (staticMode) return
    updatePointer(event.clientX, event.clientY, event.currentTarget)
  }

  const handlePointerLeave = () => {
    pointerRef.current.active = false
  }

  const handleBulgeSample = (maxDisplacement: number) => {
    if (stageRef.current) {
      stageRef.current.dataset.globeBulge = String(maxDisplacement)
    }
  }

  return (
    <div
      ref={stageRef}
      className="hero-scene"
      data-globe-bulge="0"
      role="img"
      aria-label="Interactive three-dimensional ZENTARO connectivity particle globe surrounding the white and cobalt Z sculpture"
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
    >
      <WebGLErrorBoundary fallback={<StaticEmblemFallback />}>
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.1, isMobileViewport ? 8.2 : 7.2], fov: 36 }}
          frameloop={staticMode ? 'demand' : 'always'}
          gl={{
            antialias: true,
            alpha: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.1,
            powerPreference: 'high-performance',
          }}
          fallback={<StaticEmblemFallback />}
        >
          {/* Studio environment (cobalt key, cool white fill, warm champagne rim) */}
          <ambientLight intensity={0.34} color="#FFFFFF" />
          <directionalLight position={[-4, 3, 6]} intensity={1.7} color="#4F7DFF" />
          <directionalLight position={[4, 5, 5]} intensity={1.45} color="#F2F6FF" />
          <directionalLight position={[3.5, -1.5, -3]} intensity={0.9} color="#D8BC94" />
          <DynamicCursorLight pointerRef={heroPointerRef} reducedMotion={effectiveReducedMotion} />

          <Environment resolution={256}>
            <group>
              <Lightformer form="rect" intensity={5.0} color="#FAF8F3" position={[0, 10, 6]} scale={[16, 5, 1]} />
              <Lightformer form="rect" intensity={4.0} color="#4F7DFF" position={[-11, 2, 6]} scale={[9, 7, 1]} />
              <Lightformer form="rect" intensity={2.4} color="#D8BC94" position={[11, -2, 3]} scale={[5, 7, 1]} />
              <Lightformer form="rect" intensity={2.2} color="#3457D5" position={[0, -10, 6]} scale={[10, 3, 1]} />
              <Lightformer form="rect" intensity={1.6} color="#E7ECF5" position={[8, 8, -8]} scale={[8, 4, 1]} />
            </group>
          </Environment>

          {/* Interactive Gaussian-deforming Fibonacci particle globe */}
          <ParticleGlobeLayer
            paused={paused || !stageVisible}
            reducedMotion={effectiveReducedMotion}
            pointerRef={pointerRef}
            scrollOffsetRef={scrollOffsetRef}
            radius={1.62}
            particleCount={isMobileViewport ? 500 : 800}
            position={[0, 0, 0]}
            onBulgeSample={handleBulgeSample}
          />

          {/* Three dual-axis tilted metallic orbital rings */}
          <OrbitalRingsLayer
            paused={paused || !stageVisible}
            reducedMotion={effectiveReducedMotion}
            pointerRef={heroPointerRef}
            scrollOffsetRef={scrollOffsetRef}
          />

          {/* Outer ambient datum coordinate field */}
          <AmbientDatumField paused={paused || !stageVisible} reducedMotion={effectiveReducedMotion} />

          {/* Two-piece traced Zentaro Z sculpture (crisp white top "7" + deep cobalt lower cradle) */}
          <ZentaroCenterSculpture
            paused={paused || !stageVisible}
            reducedMotion={effectiveReducedMotion}
            pointerRef={heroPointerRef}
            scrollOffsetRef={scrollOffsetRef}
          />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  )
}
