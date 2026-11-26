import { Component, type PointerEvent, type ReactNode, type RefObject, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PointMaterial, Points } from '@react-three/drei'
import * as THREE from 'three'

export interface ParticleGlobeProps {
  paused?: boolean
  reducedMotion?: boolean
}

interface PointerState {
  x: number
  y: number
  active: boolean
}

interface OrbitalRingConfig {
  radius: number
  tube: number
  rotation: [number, number, number]
  opacity: number
  speedZ: number
  speedX: number
}

const PARTICLE_COUNT = 800
const GLOBE_RADIUS = 1.32
const CONNECTION_THRESHOLD = 0.255
const AUTO_ROTATION_SPEED = 0.08
const SILVER_COLOR = '#C8CED8'
const COBALT_COLOR = '#3457D5'
const RING_COLOR = '#E9EDF4'

const ORBITAL_RINGS: readonly OrbitalRingConfig[] = [
  {
    radius: 1.5,
    tube: 0.005,
    rotation: [Math.PI * 0.36, 0.24, 0.15],
    opacity: 0.38,
    speedZ: 0.06,
    speedX: 0.015,
  },
  {
    radius: 1.63,
    tube: 0.004,
    rotation: [-Math.PI * 0.28, -0.42, 0.52],
    opacity: 0.28,
    speedZ: -0.045,
    speedX: 0.012,
  },
  {
    radius: 1.74,
    tube: 0.0035,
    rotation: [Math.PI * 0.14, 0.64, -0.38],
    opacity: 0.2,
    speedZ: 0.032,
    speedX: -0.01,
  },
]

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}

function disposeMaterial(material: THREE.Material | THREE.Material[] | null | undefined) {
  if (!material) return
  if (Array.isArray(material)) {
    for (const item of material) item.dispose()
    return
  }
  material.dispose()
}

function buildFibonacciSphereData() {
  const allPoints = new Float32Array(PARTICLE_COUNT * 3)
  const silverCoords: number[] = []
  const cobaltCoords: number[] = []

  const goldenAngle = Math.PI * (3 - Math.sqrt(5))

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const yUnit = 1 - (i / (PARTICLE_COUNT - 1)) * 2
    const sliceRadius = Math.sqrt(Math.max(0, 1 - yUnit * yUnit))
    const theta = goldenAngle * i

    const x = Math.cos(theta) * sliceRadius * GLOBE_RADIUS
    const y = yUnit * GLOBE_RADIUS
    const z = Math.sin(theta) * sliceRadius * GLOBE_RADIUS

    const offset = i * 3
    allPoints[offset] = x
    allPoints[offset + 1] = y
    allPoints[offset + 2] = z

    // Distribute cobalt accent nodes evenly across the sphere
    if (i % 7 === 0) {
      cobaltCoords.push(x, y, z)
    } else {
      silverCoords.push(x, y, z)
    }
  }

  const thresholdSq = CONNECTION_THRESHOLD * CONNECTION_THRESHOLD
  const lineCoords: number[] = []

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const ix = allPoints[i * 3]
    const iy = allPoints[i * 3 + 1]
    const iz = allPoints[i * 3 + 2]

    for (let j = i + 1; j < PARTICLE_COUNT; j++) {
      const dx = ix - allPoints[j * 3]
      const dy = iy - allPoints[j * 3 + 1]
      const dz = iz - allPoints[j * 3 + 2]
      const distSq = dx * dx + dy * dy + dz * dz

      if (distSq <= thresholdSq) {
        lineCoords.push(ix, iy, iz, allPoints[j * 3], allPoints[j * 3 + 1], allPoints[j * 3 + 2])
      }
    }
  }

  return {
    silverPositions: new Float32Array(silverCoords),
    cobaltPositions: new Float32Array(cobaltCoords),
    linePositions: new Float32Array(lineCoords),
  }
}

function GlobeScene({
  paused,
  reducedMotion,
  pointerRef,
}: {
  paused: boolean
  reducedMotion: boolean
  pointerRef: RefObject<PointerState>
}) {
  const tiltGroupRef = useRef<THREE.Group>(null)
  const globeGroupRef = useRef<THREE.Group>(null)
  const silverPointsRef = useRef<THREE.Points>(null)
  const cobaltPointsRef = useRef<THREE.Points>(null)
  const ringRefs = useRef<(THREE.Mesh | null)[]>([])

  const spinYRef = useRef(0)
  const tiltRef = useRef({ x: 0, y: 0 })

  const { silverPositions, cobaltPositions, linePositions } = useMemo(buildFibonacciSphereData, [])

  const lineGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3))
    geometry.computeBoundingSphere()
    return geometry
  }, [linePositions])

  const lineMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: COBALT_COLOR,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
    [],
  )

  const ringGeometries = useMemo(
    () => ORBITAL_RINGS.map((ring) => new THREE.TorusGeometry(ring.radius, ring.tube, 12, 160)),
    [],
  )

  const ringMaterials = useMemo(
    () =>
      ORBITAL_RINGS.map(
        (ring) =>
          new THREE.MeshBasicMaterial({
            color: RING_COLOR,
            transparent: true,
            opacity: ring.opacity,
            depthWrite: false,
          }),
      ),
    [],
  )

  useEffect(() => {
    const silverPoints = silverPointsRef.current
    const cobaltPoints = cobaltPointsRef.current

    return () => {
      lineGeometry.dispose()
      lineMaterial.dispose()
      for (const geo of ringGeometries) geo.dispose()
      for (const mat of ringMaterials) mat.dispose()
      silverPoints?.geometry.dispose()
      disposeMaterial(silverPoints?.material)
      cobaltPoints?.geometry.dispose()
      disposeMaterial(cobaltPoints?.material)
    }
  }, [lineGeometry, lineMaterial, ringGeometries, ringMaterials])

  useFrame((_state, delta) => {
    if (paused || reducedMotion) return

    const dt = Math.min(delta, 0.1)
    spinYRef.current += dt * AUTO_ROTATION_SPEED

    if (globeGroupRef.current) {
      globeGroupRef.current.rotation.y = spinYRef.current
    }

    const pointer = pointerRef.current
    const targetTiltX = pointer.active ? -pointer.y * 0.28 : 0
    const targetTiltY = pointer.active ? pointer.x * 0.34 : 0

    tiltRef.current.x = THREE.MathUtils.damp(tiltRef.current.x, targetTiltX, 3.6, dt)
    tiltRef.current.y = THREE.MathUtils.damp(tiltRef.current.y, targetTiltY, 3.6, dt)

    if (tiltGroupRef.current) {
      tiltGroupRef.current.rotation.x = tiltRef.current.x
      tiltGroupRef.current.rotation.y = tiltRef.current.y
    }

    for (let i = 0; i < ORBITAL_RINGS.length; i++) {
      const mesh = ringRefs.current[i]
      if (!mesh) continue
      const cfg = ORBITAL_RINGS[i]
      mesh.rotation.z += dt * cfg.speedZ
      mesh.rotation.x += dt * cfg.speedX
    }
  })

  return (
    <group ref={tiltGroupRef}>
      <group ref={globeGroupRef}>
        <Points ref={silverPointsRef} positions={silverPositions} stride={3} frustumCulled={false}>
          <PointMaterial
            transparent
            color={SILVER_COLOR}
            size={0.032}
            sizeAttenuation
            depthWrite={false}
            opacity={0.85}
          />
        </Points>

        <Points ref={cobaltPointsRef} positions={cobaltPositions} stride={3} frustumCulled={false}>
          <PointMaterial
            transparent
            color={COBALT_COLOR}
            size={0.048}
            sizeAttenuation
            depthWrite={false}
            opacity={0.95}
          />
        </Points>

        <lineSegments geometry={lineGeometry} material={lineMaterial} />
      </group>

      {ORBITAL_RINGS.map((ring, index) => (
        <mesh
          key={ring.radius}
          ref={(el) => {
            ringRefs.current[index] = el
          }}
          geometry={ringGeometries[index]}
          material={ringMaterials[index]}
          rotation={ring.rotation}
        />
      ))}
    </group>
  )
}

function StaticGlobeFallback() {
  return (
    <div className="hero-scene-static">
      <img src="/images/zentaro-mark.webp" alt="ZENTARO Technologies brand mark" width="140" height="98" />
    </div>
  )
}

export default function ParticleGlobe({ paused = false, reducedMotion = false }: ParticleGlobeProps) {
  const staticMode = paused || reducedMotion
  const pointerRef = useRef<PointerState>({ x: 0, y: 0, active: false })

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (staticMode) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    pointerRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    pointerRef.current.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1)
    pointerRef.current.active = true
  }

  const handlePointerLeave = () => {
    pointerRef.current.active = false
  }

  return (
    <div
      className="hero-scene"
      role="img"
      aria-label="Interactive three-dimensional ZENTARO particle globe with orbital rings"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
    >
      <WebGLErrorBoundary fallback={<StaticGlobeFallback />}>
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0, 5.4], fov: 36 }}
          frameloop={staticMode ? 'demand' : 'always'}
          gl={{
            alpha: true,
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            powerPreference: 'high-performance',
          }}
          fallback={<StaticGlobeFallback />}
        >
          <GlobeScene paused={paused} reducedMotion={reducedMotion} pointerRef={pointerRef} />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  )
}
