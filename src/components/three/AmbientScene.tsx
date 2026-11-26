import { Component, type ReactNode, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'

class SceneBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    return this.state.hasError ? null : this.props.children
  }
}

function EngineeringAssembly({ reducedMotion }: { reducedMotion: boolean }) {
  const orbitOuter = useRef<THREE.Mesh>(null)
  const orbitInner = useRef<THREE.Mesh>(null)
  const coreRef = useRef<THREE.Mesh>(null)
  const satellitesRef = useRef<THREE.Group>(null)

  useFrame((state, delta) => {
    if (reducedMotion) return
    const t = state.clock.elapsedTime
    if (orbitOuter.current) {
      orbitOuter.current.rotation.y += delta * 0.18
      orbitOuter.current.rotation.x = 0.36 + Math.sin(t * 0.25) * 0.04
    }
    if (orbitInner.current) {
      orbitInner.current.rotation.z -= delta * 0.14
    }
    if (coreRef.current) {
      coreRef.current.position.y = Math.sin(t * 0.7) * 0.04
      coreRef.current.rotation.y = t * 0.16
    }
    if (satellitesRef.current) {
      satellitesRef.current.rotation.y -= delta * 0.1
    }
  })

  return (
    <group>
      <mesh ref={orbitOuter} rotation={[0.36, 0, 0.62]}>
        <torusGeometry args={[1.28, 0.016, 16, 160]} />
        <meshPhysicalMaterial color="#7292FF" metalness={0.68} roughness={0.18} clearcoat={0.65} />
      </mesh>

      <mesh ref={orbitInner} rotation={[-0.48, 0.52, -0.32]}>
        <torusGeometry args={[0.96, 0.011, 14, 140]} />
        <meshPhysicalMaterial color="#B89B72" metalness={0.88} roughness={0.2} />
      </mesh>

      <group ref={satellitesRef}>
        <mesh position={[-0.64, -0.05, 0.1]} rotation={[0.25, 0.45, 0]}>
          <boxGeometry args={[0.42, 0.42, 0.42]} />
          <meshPhysicalMaterial color="#F8F9FA" metalness={0.08} roughness={0.16} clearcoat={0.75} />
        </mesh>
        <mesh position={[0.64, 0.04, -0.1]} rotation={[-0.25, -0.45, 0]}>
          <boxGeometry args={[0.42, 0.42, 0.42]} />
          <meshPhysicalMaterial color="#7E77B8" metalness={0.58} roughness={0.22} clearcoat={0.5} />
        </mesh>
      </group>

      <mesh ref={coreRef} position={[0, 0, 0.06]} rotation={[0.22, 0.4, 0]}>
        <boxGeometry args={[0.52, 0.52, 0.52]} />
        <meshPhysicalMaterial color="#3457D5" metalness={0.34} roughness={0.14} clearcoat={0.88} />
      </mesh>
    </group>
  )
}

export default function AmbientScene({
  reducedMotion = false,
  className = '',
}: {
  reducedMotion?: boolean
  className?: string
}) {
  const host = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = host.current
    if (!node) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true)
      },
      { rootMargin: '240px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={host} className={`ambient-scene ${className}`} aria-hidden="true">
      {visible && (
        <SceneBoundary>
          <Canvas
            dpr={[1, 1.4]}
            camera={{ position: [0, 0, 4.2], fov: 36 }}
            frameloop={reducedMotion ? 'demand' : 'always'}
            gl={{
              antialias: true,
              alpha: true,
              toneMapping: THREE.ACESFilmicToneMapping,
              powerPreference: 'low-power',
            }}
          >
            <ambientLight intensity={0.45} color="#E7EAEE" />
            <directionalLight position={[3, 4, 4]} intensity={1.9} color="#F8F9FA" />
            <directionalLight position={[-3, -1, 2]} intensity={1.15} color="#7292FF" />
            <Environment resolution={128}>
              <Lightformer form="rect" intensity={3.2} color="#F8F9FA" position={[0, 4, 0]} scale={[6, 2, 1]} />
              <Lightformer form="rect" intensity={2} color="#EC8A2C" position={[4, -2, 1]} scale={[3, 3, 1]} />
            </Environment>
            <EngineeringAssembly reducedMotion={reducedMotion} />
          </Canvas>
        </SceneBoundary>
      )}
    </div>
  )
}
