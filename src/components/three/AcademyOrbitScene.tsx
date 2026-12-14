import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

interface AcademyOrbitSceneProps {
  reducedMotion?: boolean
  activeCategoryIndex?: number
}

const NODE_ANGLES = Array.from({ length: 7 }, (_, i) => (i / 7) * Math.PI * 2)

function LatticeCore({
  reducedMotion,
  pointerRef,
  activeCategoryIndex,
}: {
  reducedMotion: boolean
  pointerRef: React.RefObject<{ x: number; y: number }>
  activeCategoryIndex: number
}) {
  const rootRef = useRef<THREE.Group | null>(null)
  const ring1Ref = useRef<THREE.Mesh | null>(null)
  const ring2Ref = useRef<THREE.Mesh | null>(null)
  const ring3Ref = useRef<THREE.Mesh | null>(null)
  const coreRef = useRef<THREE.Mesh | null>(null)
  const nodesRef = useRef<Array<THREE.Mesh | null>>([])

  const geometries = useMemo(() => {
    return {
      core: new THREE.IcosahedronGeometry(0.92, 1),
      shell: new THREE.IcosahedronGeometry(1.18, 1),
      ring1: new THREE.TorusGeometry(1.75, 0.016, 16, 96),
      ring2: new THREE.TorusGeometry(2.12, 0.013, 16, 96),
      ring3: new THREE.TorusGeometry(2.45, 0.01, 16, 96),
      node: new THREE.OctahedronGeometry(0.14, 1),
    }
  }, [])

  const materials = useMemo(() => {
    return {
      core: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#2345b8'),
        metalness: 0.38,
        roughness: 0.22,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
      }),
      shell: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#3457d5'),
        wireframe: true,
        transparent: true,
        opacity: 0.28,
      }),
      ring1: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#3457d5'),
        metalness: 0.5,
        roughness: 0.28,
        transparent: true,
        opacity: 0.65,
      }),
      ring2: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#b89b72'),
        metalness: 0.65,
        roughness: 0.25,
        transparent: true,
        opacity: 0.72,
      }),
      ring3: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#94a3b8'),
        metalness: 0.4,
        roughness: 0.35,
        transparent: true,
        opacity: 0.45,
      }),
      nodeDefault: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#3457d5'),
        metalness: 0.45,
        roughness: 0.22,
      }),
      nodeAccent: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#b89b72'),
        metalness: 0.65,
        roughness: 0.2,
      }),
    }
  }, [])

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose())
      Object.values(materials).forEach((m) => m.dispose())
    }
  }, [geometries, materials])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.getElapsedTime()

    if (rootRef.current) {
      const targetRotY = (pointerRef.current?.x ?? 0) * 0.28
      const targetRotX = -(pointerRef.current?.y ?? 0) * 0.2
      rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, targetRotY, 0.06)
      rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, targetRotX, 0.06)
      if (!reducedMotion) {
        rootRef.current.position.y = Math.sin(t * 0.9) * 0.07
      }
    }

    if (!reducedMotion) {
      if (coreRef.current) {
        coreRef.current.rotation.y += dt * 0.22
        coreRef.current.rotation.x += dt * 0.1
      }
      if (ring1Ref.current) ring1Ref.current.rotation.z += dt * 0.16
      if (ring2Ref.current) ring2Ref.current.rotation.z -= dt * 0.12
      if (ring3Ref.current) ring3Ref.current.rotation.z += dt * 0.08
    }

    nodesRef.current.forEach((node, idx) => {
      if (!node) return
      const angle = NODE_ANGLES[idx] + (reducedMotion ? 0 : t * 0.18)
      const radius = idx % 2 === 0 ? 1.75 : 2.12
      node.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.42, Math.sin(angle) * 0.85)
      if (!reducedMotion) {
        node.rotation.y += dt * 0.55
      }
      const isHighlighted = idx === activeCategoryIndex
      const targetScale = isHighlighted ? 1.38 : 1
      node.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1)
    })
  })

  return (
    <group ref={rootRef}>
      <mesh ref={coreRef} geometry={geometries.core} material={materials.core} />
      <mesh geometry={geometries.shell} material={materials.shell} />

      <mesh ref={ring1Ref} geometry={geometries.ring1} material={materials.ring1} rotation={[1.15, 0.22, 0]} />
      <mesh ref={ring2Ref} geometry={geometries.ring2} material={materials.ring2} rotation={[-0.95, 0.48, 0.3]} />
      <mesh ref={ring3Ref} geometry={geometries.ring3} material={materials.ring3} rotation={[0.55, -0.82, 0.1]} />

      {NODE_ANGLES.map((angle, idx) => {
        const radius = idx % 2 === 0 ? 1.75 : 2.12
        return (
          <mesh
            key={idx}
            ref={(el) => {
              nodesRef.current[idx] = el
            }}
            geometry={geometries.node}
            material={idx === activeCategoryIndex || idx % 3 === 1 ? materials.nodeAccent : materials.nodeDefault}
            position={[Math.cos(angle) * radius, Math.sin(angle) * radius * 0.42, Math.sin(angle) * 0.85]}
          />
        )
      })}
    </group>
  )
}

export default function AcademyOrbitScene({
  reducedMotion = false,
  activeCategoryIndex = 0,
}: AcademyOrbitSceneProps) {
  const pointerRef = useRef({ x: 0, y: 0 })

  return (
    <div
      className="academy-3d-stage"
      aria-label="Interactive 3D representation of Zentaro Academy's seven planned technology disciplines"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
        pointerRef.current = { x: nx, y: ny }
      }}
      onPointerLeave={() => {
        pointerRef.current = { x: 0, y: 0 }
      }}
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0.2, 6.2], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[5, 6, 5]} intensity={1.45} color="#ffffff" />
        <directionalLight position={[-4, -3, 3]} intensity={0.55} color="#b89b72" />
        <pointLight position={[0, 2, 4]} intensity={0.8} color="#6378ff" />
        <LatticeCore
          reducedMotion={reducedMotion}
          pointerRef={pointerRef}
          activeCategoryIndex={activeCategoryIndex}
        />
      </Canvas>
    </div>
  )
}
