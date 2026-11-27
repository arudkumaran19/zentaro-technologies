import { Component, type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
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

function createBrushedMetalTexture(angleRad = 0): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#D6DCE6'
    ctx.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 512; y++) {
      const band = Math.sin(y * 0.45) * 6
      const grain = Math.floor(Math.random() * 24) - 12
      const shade = Math.max(186, Math.min(238, Math.round(212 + band + grain)))
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`
      ctx.fillRect(0, y, 512, 1)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.center.set(0.5, 0.5)
  texture.rotation = angleRad
  texture.repeat.set(2.4, 2.4)
  return texture
}

function createRefinedZGeometry(depth = 0.36, bevelSize = 0.048, bevelThickness = 0.052, bevelSegments = 14) {
  const shape = new THREE.Shape()
  shape.moveTo(-1.14, 0.76)
  shape.lineTo(1.14, 0.76)
  shape.lineTo(1.14, 0.31)
  shape.lineTo(-0.32, -0.31)
  shape.lineTo(1.14, -0.31)
  shape.lineTo(1.14, -0.76)
  shape.lineTo(-1.14, -0.76)
  shape.lineTo(-1.14, -0.31)
  shape.lineTo(0.32, 0.31)
  shape.lineTo(-1.14, 0.31)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments: 28,
  })
  geo.center()
  return geo
}

// Precision brushed-silver central diagonal stroke inset cleanly inside the cobalt Z perimeter
function createSilverDiagonalGeometry(depth = 0.396, bevelSize = 0.022, bevelThickness = 0.048, bevelSegments = 12) {
  const slopeRunPerRise = 1.46 / 0.62
  const horizInset = 0.092
  const yLimit = 0.298

  const xLeftAt = (y: number) => -1.14 + horizInset + (y + 0.31) * slopeRunPerRise
  const xRightAt = (y: number) => -0.32 - horizInset + (y + 0.31) * slopeRunPerRise

  const shape = new THREE.Shape()
  shape.moveTo(xLeftAt(yLimit), yLimit)
  shape.lineTo(xRightAt(yLimit), yLimit)
  shape.lineTo(xRightAt(-yLimit), -yLimit)
  shape.lineTo(xLeftAt(-yLimit), -yLimit)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments: 20,
  })
  geo.center()
  return geo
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
  const rootRef = useRef<THREE.Group>(null)
  const pointer = useRef({ x: 0.14, y: -0.34, posX: 0, posY: 0 })

  const diagonalAngle = Math.atan2(0.62, 1.46)
  const brushedMap = useMemo(() => createBrushedMetalTexture(diagonalAngle), [diagonalAngle])
  const cobaltBodyGeo = useMemo(() => createRefinedZGeometry(0.36, 0.048, 0.052, 14), [])
  const electricBevelGeo = useMemo(() => createRefinedZGeometry(0.388, 0.0465, 0.032, 10), [])
  const silverDiagonalGeo = useMemo(() => createSilverDiagonalGeometry(0.396, 0.022, 0.048, 12), [])

  useEffect(() => {
    return () => {
      brushedMap.dispose()
      cobaltBodyGeo.dispose()
      electricBevelGeo.dispose()
      silverDiagonalGeo.dispose()
    }
  }, [brushedMap, cobaltBodyGeo, electricBevelGeo, silverDiagonalGeo])

  // 1. Main outer Z structure & extrusion sides: Deep glossy Cobalt ceramic / anodized metal (#0739C9)
  const cobaltCeramic = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#0739C9',
        metalness: 0.28,
        roughness: 0.14,
        clearcoat: 0.96,
        clearcoatRoughness: 0.06,
        reflectivity: 0.96,
        ior: 1.58,
        envMapIntensity: 1.95,
      }),
    [],
  )

  // 2. Subtle electric-blue bevel shoulder edge highlight
  const electricEdgeMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#2B6BFF',
        emissive: '#0B46E8',
        emissiveIntensity: 0.22,
        metalness: 0.65,
        roughness: 0.16,
        clearcoat: 0.85,
        envMapIntensity: 1.7,
      }),
    [],
  )

  // 3. Central diagonal face: Bright Satin White / Brushed Metallic Silver (#F4F7FC) clearly separated from blue
  const brushedSilver = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#F4F7FC',
        metalness: 0.28,
        roughness: 0.24,
        roughnessMap: brushedMap,
        bumpMap: brushedMap,
        bumpScale: 0.0024,
        clearcoat: 0.65,
        clearcoatRoughness: 0.1,
        sheen: 0.45,
        sheenColor: '#FFFFFF',
        envMapIntensity: 1.65,
      }),
    [brushedMap],
  )

  useEffect(() => {
    return () => {
      cobaltCeramic.dispose()
      electricEdgeMat.dispose()
      brushedSilver.dispose()
    }
  }, [cobaltCeramic, electricEdgeMat, brushedSilver])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    if (!rootRef.current) return

    const ptr = pointerRef.current
    const restX = 0.14
    const restY = -0.34
    const targetRotX = !reducedMotion && ptr.active ? restX - ptr.y * 0.1 : restX
    const targetRotY = !reducedMotion && ptr.active ? restY + ptr.x * 0.15 : restY
    const targetPosX = !reducedMotion && ptr.active ? ptr.x * 0.05 : 0
    const targetPosY = !reducedMotion && ptr.active ? ptr.y * 0.032 : 0

    pointer.current.x = THREE.MathUtils.damp(pointer.current.x, targetRotX, 3.2, dt)
    pointer.current.y = THREE.MathUtils.damp(pointer.current.y, targetRotY, 3.2, dt)
    pointer.current.posX = THREE.MathUtils.damp(pointer.current.posX, targetPosX, 3.2, dt)
    pointer.current.posY = THREE.MathUtils.damp(pointer.current.posY, targetPosY, 3.2, dt)

    const t = paused || reducedMotion ? 0 : state.clock.elapsedTime
    const scrollShift = reducedMotion ? 0 : scrollOffsetRef.current * 0.1
    rootRef.current.rotation.x = pointer.current.x + Math.sin(t * 0.22) * 0.018
    rootRef.current.rotation.y = pointer.current.y + Math.sin(t * 0.17) * 0.055
    rootRef.current.rotation.z = 0.015
    rootRef.current.position.x = pointer.current.posX
    rootRef.current.position.y = pointer.current.posY + Math.sin(t * 0.42) * 0.012 + 0.02 - scrollShift
    rootRef.current.position.z = 0.26 - scrollShift * 0.6
  })

  return (
    <group ref={rootRef} scale={0.7} rotation={[0.14, -0.34, 0.015]} position={[0, 0.02, 0.26]}>
      {/* Main extruded deep cobalt Z body (top bar, bottom bar, outer perimeter & side walls) */}
      <mesh geometry={cobaltBodyGeo} material={cobaltCeramic} castShadow receiveShadow />
      {/* Subtle electric-blue bevel shoulder highlight */}
      <mesh geometry={electricBevelGeo} material={electricEdgeMat} />
      {/* Distinct precision-machined brushed-silver central diagonal stroke (front & rear faces) */}
      <mesh geometry={silverDiagonalGeo} material={brushedSilver} castShadow receiveShadow />
    </group>
  )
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

  return <pointLight ref={lightRef} intensity={2.2} distance={14} decay={1.6} color="#8BA9FF" />
}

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
  const silverRingRef = useRef<THREE.Group>(null)
  const champagneRingRef = useRef<THREE.Group>(null)
  const trackRingRef = useRef<THREE.Group>(null)
  const tiltRef = useRef({ x: 0.04, y: -0.06 })

  const silverRingMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#E8EEF7',
        metalness: 0.72,
        roughness: 0.2,
        clearcoat: 0.52,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.85,
      }),
    [],
  )

  const champagneRingMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#C8AC82',
        emissive: '#B89B72',
        emissiveIntensity: 0.08,
        metalness: 0.92,
        roughness: 0.2,
        clearcoat: 0.42,
        envMapIntensity: 1.75,
      }),
    [],
  )

  const cobaltTrackMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#5B80FF',
        emissive: '#3457D5',
        emissiveIntensity: 0.18,
        metalness: 0.58,
        roughness: 0.22,
        transparent: true,
        opacity: 0.56,
      }),
    [],
  )

  const beaconMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#EDF2FF',
      }),
    [],
  )

  useEffect(() => {
    return () => {
      silverRingMat.dispose()
      champagneRingMat.dispose()
      cobaltTrackMat.dispose()
      beaconMat.dispose()
    }
  }, [silverRingMat, champagneRingMat, cobaltTrackMat, beaconMat])

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05)
    const ptr = pointerRef.current

    const targetX = !reducedMotion && ptr.active ? -ptr.y * 0.08 + 0.04 : 0.04
    const targetY = !reducedMotion && ptr.active ? ptr.x * 0.12 - 0.06 : -0.06
    tiltRef.current.x = THREE.MathUtils.damp(tiltRef.current.x, targetX, 3.0, dt)
    tiltRef.current.y = THREE.MathUtils.damp(tiltRef.current.y, targetY, 3.0, dt)

    if (clusterRef.current) {
      const scrollShift = reducedMotion ? 0 : scrollOffsetRef.current * 0.12
      clusterRef.current.rotation.x = tiltRef.current.x
      clusterRef.current.rotation.y = tiltRef.current.y
      clusterRef.current.position.y = -scrollShift
    }

    if (!paused && !reducedMotion) {
      if (silverRingRef.current) silverRingRef.current.rotation.z += dt * 0.065
      if (champagneRingRef.current) champagneRingRef.current.rotation.z -= dt * 0.09
      if (trackRingRef.current) trackRingRef.current.rotation.z += dt * 0.04
    }
  })

  return (
    <group ref={clusterRef} position={[0, 0, -0.04]}>
      {/* Primary Precision Metallic Silver Elliptical Orbit */}
      <group rotation={[0.72, 0.24, -0.32]} scale={[1.08, 0.86, 1]}>
        <group ref={silverRingRef}>
          <mesh material={silverRingMat}>
            <torusGeometry args={[2.06, 0.0125, 18, 180]} />
          </mesh>
          <mesh position={[2.06, 0, 0]} material={champagneRingMat}>
            <octahedronGeometry args={[0.044, 0]} />
          </mesh>
          <mesh position={[-2.06, 0, 0]} material={beaconMat}>
            <sphereGeometry args={[0.026, 14, 14]} />
          </mesh>
        </group>
      </group>

      {/* Secondary Warm Champagne Illuminated Elliptical Orbit */}
      <group rotation={[-0.62, -0.34, 0.44]} scale={[0.94, 1.06, 1]}>
        <group ref={champagneRingRef}>
          <mesh material={champagneRingMat}>
            <torusGeometry args={[1.9, 0.0085, 16, 160]} />
          </mesh>
          <mesh position={[0, 1.9, 0]} material={beaconMat}>
            <sphereGeometry args={[0.028, 14, 14]} />
          </mesh>
        </group>
      </group>

      {/* Outer Subtle Cobalt Micro-Track */}
      <group rotation={[0.38, -0.42, 0.22]} scale={[1.04, 0.92, 1]}>
        <group ref={trackRingRef}>
          <mesh material={cobaltTrackMat}>
            <torusGeometry args={[2.22, 0.0055, 12, 160]} />
          </mesh>
          <mesh position={[0, -2.22, 0]} material={champagneRingMat}>
            <sphereGeometry args={[0.024, 12, 12]} />
          </mesh>
        </group>
      </group>
    </group>
  )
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
      aria-label="Interactive three-dimensional ZENTARO connectivity particle globe surrounding the Cobalt ceramic and silver Z sculpture"
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
    >
      <WebGLErrorBoundary fallback={<StaticEmblemFallback />}>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.04, 6.75], fov: 37 }}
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
          {/* Cinematic midnight-studio lighting: cool white key + front fill, Cobalt depth, warm champagne rim */}
          <ambientLight intensity={0.42} color="#DDE4F2" />
          <directionalLight position={[3.6, 4.8, 5.2]} intensity={2.45} color="#FFFFFF" castShadow />
          <directionalLight position={[-2.2, 1.4, 5.5]} intensity={1.1} color="#F4F7FF" />
          <directionalLight position={[-4.8, 1.8, -1.6]} intensity={1.75} color="#4B72FF" />
          <directionalLight position={[3.8, -2.5, -2.4]} intensity={0.95} color="#D4B483" />
          <DynamicCursorLight pointerRef={pointerRef} reducedMotion={effectiveReducedMotion} />

          <Environment resolution={256}>
            <group rotation={[-Math.PI / 6, 0.2, 0.18]}>
              <Lightformer form="rect" intensity={3.8} color="#FFFFFF" position={[0, 5.5, 1.5]} scale={[11, 2.8, 1]} />
              <Lightformer form="rect" intensity={2.2} color="#F2F6FF" position={[0, 1.2, 7.5]} scale={[16, 10, 1]} />
              <Lightformer form="rect" intensity={1.1} color="#DCE6FA" position={[0, -4.5, 4.5]} scale={[12, 4, 1]} />
              <Lightformer form="rect" intensity={2.8} color="#4B72FF" position={[-5.5, 2.2, 1.5]} scale={[6, 5, 1]} />
              <Lightformer form="rect" intensity={1.8} color="#D8BE94" position={[5.5, -0.6, 1.5]} scale={[4, 4.5, 1]} />
            </group>
          </Environment>

          {/* Layer 2: Interactive 3D connectivity particle globe positioned around/behind Z */}
          <ParticleGlobeLayer
            paused={paused || !stageVisible}
            reducedMotion={effectiveReducedMotion}
            pointerRef={pointerRef}
            scrollOffsetRef={scrollOffsetRef}
            radius={1.74}
            particleCount={isMobileViewport ? 480 : 760}
            position={[0, 0, -0.18]}
            onBulgeSample={handleBulgeSample}
          />

          {/* Metallic brushed silver, warm champagne & cobalt elliptical orbital rings */}
          <OrbitalRingsLayer
            paused={paused || !stageVisible}
            reducedMotion={effectiveReducedMotion}
            pointerRef={pointerRef}
            scrollOffsetRef={scrollOffsetRef}
          />

          {/* Layer 3: Multi-layered Cobalt ceramic & brushed silver Zentaro Z sculpture */}
          <ZentaroCenterSculpture
            paused={paused || !stageVisible}
            reducedMotion={effectiveReducedMotion}
            pointerRef={pointerRef}
            scrollOffsetRef={scrollOffsetRef}
          />

          <ContactShadows
            position={[0, -2.18, 0]}
            opacity={0.38}
            scale={5.8}
            blur={2.4}
            far={4.0}
            color="#04050E"
          />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  )
}
