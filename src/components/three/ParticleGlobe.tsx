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

const DEFAULT_GLOBE_RADIUS = 1.62
const DEFAULT_PARTICLE_COUNT = 800
const NEIGHBOR_THRESHOLD = 0.31
const SIGMA = 0.5
const LIFT = 0.17
const SPREAD = 0.1
const AUTO_ROTATION_SPEED = 0.08

function createDynamicGeometry(vertexCount: number) {
  const geo = new THREE.BufferGeometry()
  const attr = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3)
  attr.setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position', attr)
  return geo
}

function buildGlobeData(particleCount: number, globeRadius: number) {
  const base = new Float32Array(particleCount * 3)
  const current = new Float32Array(particleCount * 3)
  const silverIdxList: number[] = []
  const cobaltIdxList: number[] = []
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))

  for (let i = 0; i < particleCount; i++) {
    const y = 1 - (i / (particleCount - 1)) * 2
    const sliceR = Math.sqrt(Math.max(0, 1 - y * y))
    const theta = goldenAngle * i

    const x = Math.cos(theta) * sliceR * globeRadius
    const py = y * globeRadius
    const z = Math.sin(theta) * sliceR * globeRadius

    base[i * 3] = x
    base[i * 3 + 1] = py
    base[i * 3 + 2] = z
    current[i * 3] = x
    current[i * 3 + 1] = py
    current[i * 3 + 2] = z

    if (i % 7 === 0) cobaltIdxList.push(i)
    else silverIdxList.push(i)
  }

  const pairList: number[] = []
  const thresholdSq = NEIGHBOR_THRESHOLD * NEIGHBOR_THRESHOLD
  for (let a = 0; a < particleCount; a++) {
    const ax = base[a * 3]
    const ay = base[a * 3 + 1]
    const az = base[a * 3 + 2]
    for (let b = a + 1; b < particleCount; b++) {
      const dx = ax - base[b * 3]
      const dy = ay - base[b * 3 + 1]
      const dz = az - base[b * 3 + 2]
      if (dx * dx + dy * dy + dz * dz <= thresholdSq) {
        pairList.push(a, b)
      }
    }
  }

  return {
    base,
    current,
    silverIdx: new Uint16Array(silverIdxList),
    cobaltIdx: new Uint16Array(cobaltIdxList),
    pairIdx: new Uint16Array(pairList),
  }
}

function syncBufferSubset(geo: THREE.BufferGeometry, indices: Uint16Array, source: Float32Array) {
  const attr = geo.getAttribute('position') as THREE.BufferAttribute
  const arr = attr.array as Float32Array
  for (let k = 0; k < indices.length; k++) {
    const s = indices[k] * 3
    arr[k * 3] = source[s]
    arr[k * 3 + 1] = source[s + 1]
    arr[k * 3 + 2] = source[s + 2]
  }
  attr.needsUpdate = true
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
  const spinGroupRef = useRef<THREE.Group>(null)

  const spinRef = useRef(0)
  const tiltRef = useRef({ x: 0, y: 0 })
  const strengthRef = useRef(0)
  const dirtyRef = useRef(false)
  const lastSampledRef = useRef(0)
  const sampleFrameCountRef = useRef(0)

  const raycasterRef = useRef(new THREE.Raycaster())
  const ndcRef = useRef(new THREE.Vector2())
  const hitWorldRef = useRef(new THREE.Vector3())
  const hitLocalRef = useRef(new THREE.Vector3())

  const data = useMemo(() => buildGlobeData(particleCount, radius), [particleCount, radius])

  const silverGeo = useMemo(() => createDynamicGeometry(data.silverIdx.length), [data.silverIdx.length])
  const cobaltGeo = useMemo(() => createDynamicGeometry(data.cobaltIdx.length), [data.cobaltIdx.length])
  const lineGeo = useMemo(() => createDynamicGeometry(data.pairIdx.length), [data.pairIdx.length])

  useMemo(() => {
    syncBufferSubset(silverGeo, data.silverIdx, data.current)
    syncBufferSubset(cobaltGeo, data.cobaltIdx, data.current)
    syncBufferSubset(lineGeo, data.pairIdx, data.current)
  }, [silverGeo, cobaltGeo, lineGeo, data])

  const silverMat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: '#C8CED8',
        size: 0.034,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    [],
  )

  const cobaltMat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: '#3F6BFF',
        size: 0.05,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
    [],
  )

  const lineMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#3F6BFF',
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      silverGeo.dispose()
      cobaltGeo.dispose()
      lineGeo.dispose()
      silverMat.dispose()
      cobaltMat.dispose()
      lineMat.dispose()
    }
  }, [silverGeo, cobaltGeo, lineGeo, silverMat, cobaltMat, lineMat])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1)

    if (!paused && !reducedMotion) {
      spinRef.current += dt * AUTO_ROTATION_SPEED
    }

    const pointer = pointerRef.current
    const targetTiltX = !reducedMotion && pointer.active ? -pointer.y * 0.14 : 0
    const targetTiltY = !reducedMotion && pointer.active ? pointer.x * 0.18 : 0

    tiltRef.current.x = THREE.MathUtils.damp(tiltRef.current.x, targetTiltX, 3.2, dt)
    tiltRef.current.y = THREE.MathUtils.damp(tiltRef.current.y, targetTiltY, 3.2, dt)

    if (tiltGroupRef.current) {
      const currentScroll = scrollOffsetRef?.current ?? 0
      tiltGroupRef.current.rotation.x = tiltRef.current.x
      tiltGroupRef.current.rotation.y = tiltRef.current.y
      tiltGroupRef.current.position.set(
        position[0],
        position[1] - (reducedMotion ? 0 : currentScroll * 0.14),
        position[2],
      )
      tiltGroupRef.current.updateMatrixWorld()
    }

    if (spinGroupRef.current) {
      const currentScroll = scrollOffsetRef?.current ?? 0
      spinGroupRef.current.rotation.y = spinRef.current + (reducedMotion ? 0 : currentScroll * 0.25)
      spinGroupRef.current.updateMatrixWorld()
    }

    if (!paused && !reducedMotion && pointer.active && spinGroupRef.current) {
      ndcRef.current.set(pointer.x, pointer.y)
      raycasterRef.current.setFromCamera(ndcRef.current, state.camera)
      const o = raycasterRef.current.ray.origin
      const d = raycasterRef.current.ray.direction
      const b = o.dot(d)
      const c = o.dot(o) - radius * radius
      const disc = b * b - c
      const tt = disc >= 0 ? -b - Math.sqrt(disc) : -b
      hitWorldRef.current.copy(d).multiplyScalar(tt).add(o)
      if (disc < 0) hitWorldRef.current.setLength(radius)
      hitLocalRef.current.copy(spinGroupRef.current.worldToLocal(hitWorldRef.current))
    }

    strengthRef.current = THREE.MathUtils.damp(
      strengthRef.current,
      !paused && !reducedMotion && pointer.active ? 1 : 0,
      4.5,
      dt,
    )

    const activeStrength = strengthRef.current < 0.002 ? 0 : strengthRef.current
    let maxDisplacement = 0

    if (activeStrength !== 0 || dirtyRef.current) {
      dirtyRef.current = activeStrength !== 0
      const inv = 1 / (2 * SIGMA * SIGMA)
      const { base, current } = data
      const hx = hitLocalRef.current.x
      const hy = hitLocalRef.current.y
      const hz = hitLocalRef.current.z

      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3
        const bx = base[i3]
        const by = base[i3 + 1]
        const bz = base[i3 + 2]
        const ex = bx - hx
        const ey = by - hy
        const ez = bz - hz
        const w = activeStrength === 0 ? 0 : Math.exp(-(ex * ex + ey * ey + ez * ez) * inv) * activeStrength
        const lift = 1 + LIFT * w

        const nx = bx * lift + ex * SPREAD * w
        const ny = by * lift + ey * SPREAD * w
        const nz = bz * lift + ez * SPREAD * w

        current[i3] = nx
        current[i3 + 1] = ny
        current[i3 + 2] = nz

        const disp = w * (LIFT * radius + SPREAD * SIGMA)
        if (disp > maxDisplacement) maxDisplacement = disp
      }

      syncBufferSubset(silverGeo, data.silverIdx, current)
      syncBufferSubset(cobaltGeo, data.cobaltIdx, current)
      syncBufferSubset(lineGeo, data.pairIdx, current)
    }

    sampleFrameCountRef.current += 1
    if (
      onBulgeSample &&
      sampleFrameCountRef.current % 6 === 0 &&
      Math.abs(maxDisplacement - lastSampledRef.current) > 0.015
    ) {
      lastSampledRef.current = maxDisplacement
      onBulgeSample(Number(maxDisplacement.toFixed(3)))
    }
  })

  return (
    <group ref={tiltGroupRef} position={position}>
      <group ref={spinGroupRef}>
        <points geometry={silverGeo} material={silverMat} frustumCulled={false} />
        <points geometry={cobaltGeo} material={cobaltMat} frustumCulled={false} />
        <lineSegments geometry={lineGeo} material={lineMat} frustumCulled={false} />
      </group>
    </group>
  )
}
