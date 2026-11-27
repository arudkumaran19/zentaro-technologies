import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export interface GlobePointerState {
  x: number
  y: number
  active: boolean
}

export interface ParticleGlobeLayerProps {
  paused?: boolean
  reducedMotion?: boolean
  pointerRef: React.RefObject<GlobePointerState>
  scrollOffsetRef?: React.RefObject<number>
  radius?: number
  particleCount?: number
  position?: [number, number, number]
  onBulgeSample?: (maxDisplacement: number) => void
}

const DEFAULT_GLOBE_RADIUS = 1.74
const DEFAULT_PARTICLE_COUNT = 760
const NEIGHBOR_THRESHOLD = 0.31
const MAX_LINKS_PER_NODE = 2
const INFLUENCE_CHORD_RADIUS = 0.76
const MAX_BULGE_DISPLACEMENT = 0.46
const AUTO_ROTATION_SPEED = 0.042

const COLOR_SILVER = new THREE.Color('#D0D7E2')
const COLOR_COBALT = new THREE.Color('#4B72FF')
const COLOR_LUMINOUS_BLUE = new THREE.Color('#7CA4FF')
const COLOR_CHAMPAGNE_SPARK = new THREE.Color('#C8AC82')
const COLOR_BULGE_PEAK = new THREE.Color('#EDF2FF')

function buildGlobeBuffers(particleCount: number, globeRadius: number) {
  const normals = new Float32Array(particleCount * 3)
  const positions = new Float32Array(particleCount * 3)
  const baseColors = new Float32Array(particleCount * 3)
  const colors = new Float32Array(particleCount * 3)
  const offsets = new Float32Array(particleCount)

  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  const c = new THREE.Color()

  for (let i = 0; i < particleCount; i++) {
    const yUnit = 1 - (i / (particleCount - 1)) * 2
    const sliceRadius = Math.sqrt(Math.max(0, 1 - yUnit * yUnit))
    const theta = goldenAngle * i

    const nx = Math.cos(theta) * sliceRadius
    const ny = yUnit
    const nz = Math.sin(theta) * sliceRadius

    const idx = i * 3
    normals[idx] = nx
    normals[idx + 1] = ny
    normals[idx + 2] = nz

    positions[idx] = nx * globeRadius
    positions[idx + 1] = ny * globeRadius
    positions[idx + 2] = nz * globeRadius

    if (i % 29 === 0) {
      c.copy(COLOR_CHAMPAGNE_SPARK)
    } else if (i % 7 === 0) {
      c.copy(COLOR_LUMINOUS_BLUE)
    } else if (i % 4 === 0) {
      c.copy(COLOR_COBALT)
    } else {
      c.copy(COLOR_SILVER)
    }

    baseColors[idx] = c.r
    baseColors[idx + 1] = c.g
    baseColors[idx + 2] = c.b
    colors[idx] = c.r
    colors[idx + 1] = c.g
    colors[idx + 2] = c.b
  }

  // Sparse neighbor chord topology (max 2 links per vertex: visible sphere, never a heavy cage)
  const pairIndices: number[] = []
  const maxDistSq = (NEIGHBOR_THRESHOLD / globeRadius) * (NEIGHBOR_THRESHOLD / globeRadius) * (globeRadius * globeRadius)

  for (let i = 0; i < particleCount; i++) {
    const ix = normals[i * 3] * globeRadius
    const iy = normals[i * 3 + 1] * globeRadius
    const iz = normals[i * 3 + 2] * globeRadius

    let links = 0
    for (let j = i + 1; j < particleCount && links < MAX_LINKS_PER_NODE; j++) {
      const jx = normals[j * 3] * globeRadius
      const jy = normals[j * 3 + 1] * globeRadius
      const jz = normals[j * 3 + 2] * globeRadius
      const dx = ix - jx
      const dy = iy - jy
      const dz = iz - jz
      const dSq = dx * dx + dy * dy + dz * dz
      if (dSq <= maxDistSq) {
        pairIndices.push(i, j)
        links++
      }
    }
  }

  const edgePairs = new Uint16Array(pairIndices)
  const linePositions = new Float32Array((edgePairs.length / 2) * 6)
  for (let k = 0; k < edgePairs.length; k += 2) {
    const a = edgePairs[k] * 3
    const b = edgePairs[k + 1] * 3
    const dst = (k / 2) * 6
    linePositions[dst] = positions[a]
    linePositions[dst + 1] = positions[a + 1]
    linePositions[dst + 2] = positions[a + 2]
    linePositions[dst + 3] = positions[b]
    linePositions[dst + 4] = positions[b + 1]
    linePositions[dst + 5] = positions[b + 2]
  }

  return {
    normals,
    positions,
    baseColors,
    colors,
    offsets,
    edgePairs,
    linePositions,
  }
}

export function ParticleGlobeLayer({
  paused = false,
  reducedMotion = false,
  pointerRef,
  scrollOffsetRef,
  radius = DEFAULT_GLOBE_RADIUS,
  particleCount = DEFAULT_PARTICLE_COUNT,
  position = [0, 0, 0],
  onBulgeSample,
}: ParticleGlobeLayerProps) {
  const tiltGroupRef = useRef<THREE.Group>(null)
  const globeGroupRef = useRef<THREE.Group>(null)
  const pointsRef = useRef<THREE.Points>(null)
  const linesRef = useRef<THREE.LineSegments>(null)

  const spinYRef = useRef(0.32)
  const tiltRef = useRef({ x: 0.08, y: -0.1, posX: 0, posY: 0 })
  const lastSampledRef = useRef(0)
  const sampleFrameCountRef = useRef(0)

  // Reusable math scratch objects (zero allocations per frame)
  const raycasterRef = useRef(new THREE.Raycaster())
  const ndcVecRef = useRef(new THREE.Vector2())
  const worldCenterRef = useRef(new THREE.Vector3())
  const worldSphereRef = useRef(new THREE.Sphere(new THREE.Vector3(), radius))
  const hitVecRef = useRef(new THREE.Vector3())
  const localDirRef = useRef(new THREE.Vector3())

  const buffers = useMemo(() => buildGlobeBuffers(particleCount, radius), [particleCount, radius])

  const pointsGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(buffers.positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(buffers.colors, 3))
    geo.computeBoundingSphere()
    return geo
  }, [buffers])

  const pointsMaterial = useMemo(
    () =>
      new THREE.PointsMaterial({
        size: 0.042,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    [],
  )

  const lineGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(buffers.linePositions, 3))
    geo.computeBoundingSphere()
    return geo
  }, [buffers])

  const lineMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#567DF6',
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      pointsGeometry.dispose()
      pointsMaterial.dispose()
      lineGeometry.dispose()
      lineMaterial.dispose()
    }
  }, [pointsGeometry, pointsMaterial, lineGeometry, lineMaterial])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)

    if (!paused && !reducedMotion) {
      spinYRef.current += dt * AUTO_ROTATION_SPEED
    }

    const pointer = pointerRef.current
    const targetTiltX = !reducedMotion && pointer.active ? -pointer.y * 0.14 : 0.08
    const targetTiltY = !reducedMotion && pointer.active ? pointer.x * 0.18 : -0.1
    const targetPosX = !reducedMotion && pointer.active ? pointer.x * -0.05 : 0
    const targetPosY = !reducedMotion && pointer.active ? pointer.y * -0.035 : 0

    tiltRef.current.x = THREE.MathUtils.damp(tiltRef.current.x, targetTiltX, 3.2, dt)
    tiltRef.current.y = THREE.MathUtils.damp(tiltRef.current.y, targetTiltY, 3.2, dt)
    tiltRef.current.posX = THREE.MathUtils.damp(tiltRef.current.posX, targetPosX, 3.2, dt)
    tiltRef.current.posY = THREE.MathUtils.damp(tiltRef.current.posY, targetPosY, 3.2, dt)

    if (tiltGroupRef.current) {
      const currentScroll = scrollOffsetRef?.current ?? 0
      tiltGroupRef.current.rotation.x = tiltRef.current.x
      tiltGroupRef.current.rotation.y = tiltRef.current.y
      tiltGroupRef.current.position.set(
        position[0] + tiltRef.current.posX,
        position[1] + tiltRef.current.posY - (reducedMotion ? 0 : currentScroll * 0.14),
        position[2],
      )
      tiltGroupRef.current.updateMatrixWorld()
    }

    if (globeGroupRef.current) {
      const currentScroll = scrollOffsetRef?.current ?? 0
      globeGroupRef.current.rotation.y = spinYRef.current + (reducedMotion ? 0 : currentScroll * 0.25)
      globeGroupRef.current.updateMatrixWorld()
    }

    // 1. Project cursor NDC coordinate into rotating globe's local 3D surface vector
    let hasBulgeTarget = false
    const localDir = localDirRef.current
    if (!paused && !reducedMotion && pointer.active && globeGroupRef.current) {
      ndcVecRef.current.set(pointer.x, pointer.y)
      raycasterRef.current.setFromCamera(ndcVecRef.current, state.camera)

      globeGroupRef.current.getWorldPosition(worldCenterRef.current)
      worldSphereRef.current.center.copy(worldCenterRef.current)
      worldSphereRef.current.radius = radius

      const hit = raycasterRef.current.ray.intersectSphere(worldSphereRef.current, hitVecRef.current)
      if (hit) {
        globeGroupRef.current.worldToLocal(hit)
        localDir.copy(hit).normalize()
        hasBulgeTarget = true
      } else {
        // Fallback when pointer is right along globe silhouette edge
        const closest = raycasterRef.current.ray.closestPointToPoint(worldCenterRef.current, hitVecRef.current)
        if (closest.distanceTo(worldCenterRef.current) <= radius * 1.28) {
          globeGroupRef.current.worldToLocal(closest)
          localDir.copy(closest).normalize()
          hasBulgeTarget = true
        }
      }
    }

    // 2. Smoothly update localized radial deformation + brightness across particles & edges
    const { normals, positions, baseColors, colors, offsets, edgePairs, linePositions } = buffers
    const dampLambda = hasBulgeTarget ? 8.5 : 5.0
    const count = particleCount
    let needsGeoUpdate = false
    let maxOffset = 0

    for (let i = 0; i < count; i++) {
      const i3 = i * 3
      const nx = normals[i3]
      const ny = normals[i3 + 1]
      const nz = normals[i3 + 2]

      let targetOffset = 0
      if (hasBulgeTarget) {
        const dx = nx - localDir.x
        const dy = ny - localDir.y
        const dz = nz - localDir.z
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (dist < INFLUENCE_CHORD_RADIUS) {
          const falloff = 1 - dist / INFLUENCE_CHORD_RADIUS
          targetOffset = MAX_BULGE_DISPLACEMENT * falloff * falloff * (3 - 2 * falloff)
        }
      }

      const prev = offsets[i]
      const next = reducedMotion ? 0 : THREE.MathUtils.damp(prev, targetOffset, dampLambda, dt)
      if (Math.abs(next) > 0.0004 || Math.abs(prev - next) > 0.0002) {
        needsGeoUpdate = true
      }
      offsets[i] = Math.abs(next) < 0.0002 && targetOffset === 0 ? 0 : next
      if (offsets[i] > maxOffset) maxOffset = offsets[i]

      if (needsGeoUpdate) {
        const r = radius + offsets[i]
        positions[i3] = nx * r
        positions[i3 + 1] = ny * r
        positions[i3 + 2] = nz * r

        const intensity = Math.min(1, offsets[i] / MAX_BULGE_DISPLACEMENT)
        colors[i3] = THREE.MathUtils.lerp(baseColors[i3], COLOR_BULGE_PEAK.r, intensity * 0.85)
        colors[i3 + 1] = THREE.MathUtils.lerp(baseColors[i3 + 1], COLOR_BULGE_PEAK.g, intensity * 0.85)
        colors[i3 + 2] = THREE.MathUtils.lerp(baseColors[i3 + 2], COLOR_BULGE_PEAK.b, intensity * 0.85)
      }
    }

    if (needsGeoUpdate) {
      for (let k = 0; k < edgePairs.length; k += 2) {
        const a = edgePairs[k] * 3
        const b = edgePairs[k + 1] * 3
        const dst = (k / 2) * 6
        linePositions[dst] = positions[a]
        linePositions[dst + 1] = positions[a + 1]
        linePositions[dst + 2] = positions[a + 2]
        linePositions[dst + 3] = positions[b]
        linePositions[dst + 4] = positions[b + 1]
        linePositions[dst + 5] = positions[b + 2]
      }
      pointsGeometry.attributes.position.needsUpdate = true
      pointsGeometry.attributes.color.needsUpdate = true
      lineGeometry.attributes.position.needsUpdate = true
    }

    sampleFrameCountRef.current += 1
    if (onBulgeSample && sampleFrameCountRef.current % 6 === 0 && Math.abs(maxOffset - lastSampledRef.current) > 0.015) {
      lastSampledRef.current = maxOffset
      onBulgeSample(Number(maxOffset.toFixed(3)))
    }
  })

  return (
    <group ref={tiltGroupRef} position={position}>
      <group ref={globeGroupRef}>
        <points ref={pointsRef} geometry={pointsGeometry} material={pointsMaterial} frustumCulled={false} />
        <lineSegments ref={linesRef} geometry={lineGeometry} material={lineMaterial} frustumCulled={false} />
      </group>
    </group>
  )
}
