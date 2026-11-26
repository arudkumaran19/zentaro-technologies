import { Component, type ReactNode, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, Points, PointMaterial } from '@react-three/drei'
import * as THREE from 'three'

class WebGLErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, 256, 256)
    for (let y = 0; y < 256; y++) {
      const shade = 112 + Math.floor(Math.random() * 32)
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`
      ctx.fillRect(0, y, 256, 1)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(2, 2)
  return texture
}

function createRefinedZGeometry(depth = 0.28, bevel = 0.044) {
  const shape = new THREE.Shape()
  shape.moveTo(-1.24, 0.82)
  shape.lineTo(1.24, 0.82)
  shape.lineTo(1.24, 0.34)
  shape.lineTo(-0.36, -0.34)
  shape.lineTo(1.24, -0.34)
  shape.lineTo(1.24, -0.82)
  shape.lineTo(-1.24, -0.82)
  shape.lineTo(-1.24, -0.34)
  shape.lineTo(0.36, 0.34)
  shape.lineTo(-1.24, 0.34)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 10,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 24,
  })
  geo.center()
  return geo
}

function AmbientDatumField({ paused, reducedMotion }: { paused: boolean; reducedMotion: boolean }) {
  const ref = useRef<THREE.Points>(null)
  const positions = useMemo(() => {
    const pts = new Float32Array(120 * 3)
    for (let i = 0; i < 120; i++) {
      const theta = (i / 120) * Math.PI * 2 + (i % 5) * 0.4
      const r = 1.9 + ((i * 17) % 100) / 80
      pts[i * 3] = Math.cos(theta) * r
      pts[i * 3 + 1] = (((i * 29) % 100) / 100 - 0.5) * 2.8
      pts[i * 3 + 2] = Math.sin(theta) * r - 0.5
    }
    return pts
  }, [])

  useFrame((_state, delta) => {
    if (paused || reducedMotion || !ref.current) return
    ref.current.rotation.y += delta * 0.03
  })

  return (
    <Points ref={ref} positions={positions} stride={3}>
      <PointMaterial transparent color="#D8DCE5" size={0.022} sizeAttenuation depthWrite={false} opacity={0.45} />
    </Points>
  )
}

function ZentaroSculpture({ paused, reducedMotion }: { paused: boolean; reducedMotion: boolean }) {
  const rootRef = useRef<THREE.Group>(null)
  const outerRingRef = useRef<THREE.Mesh>(null)
  const innerRingRef = useRef<THREE.Mesh>(null)
  const pointer = useRef({ x: 0, y: 0 })

  const brushedMap = useMemo(createBrushedMetalTexture, [])
  const primaryZ = useMemo(() => createRefinedZGeometry(0.3, 0.048), [])
  const inlayZ = useMemo(() => createRefinedZGeometry(0.328, 0.02), [])
  const secondaryZ = useMemo(() => createRefinedZGeometry(0.22, 0.038), [])

  useEffect(() => {
    return () => {
      brushedMap.dispose()
      primaryZ.dispose()
      inlayZ.dispose()
      secondaryZ.dispose()
    }
  }, [brushedMap, primaryZ, inlayZ, secondaryZ])

  const obsidianTitanium = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#3B414E',
        metalness: 0.88,
        roughness: 0.22,
        roughnessMap: brushedMap,
        bumpMap: brushedMap,
        bumpScale: 0.004,
        clearcoat: 0.48,
        clearcoatRoughness: 0.16,
        envMapIntensity: 1.8,
      }),
    [brushedMap],
  )

  const porcelainCeramic = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#F2EFE6',
        metalness: 0.1,
        roughness: 0.18,
        clearcoat: 0.72,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.25,
      }),
    [],
  )

  const champagneMetal = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#B89B72',
        metalness: 0.92,
        roughness: 0.2,
        roughnessMap: brushedMap,
        clearcoat: 0.3,
        envMapIntensity: 1.55,
      }),
    [brushedMap],
  )

  const cobaltAnodized = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#3457D5',
        metalness: 0.76,
        roughness: 0.2,
        clearcoat: 0.5,
        clearcoatRoughness: 0.16,
        envMapIntensity: 1.5,
      }),
    [],
  )

  const mistAlloy = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#D8DCE5',
        metalness: 0.8,
        roughness: 0.25,
        envMapIntensity: 1.3,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      obsidianTitanium.dispose()
      porcelainCeramic.dispose()
      champagneMetal.dispose()
      cobaltAnodized.dispose()
      mistAlloy.dispose()
    }
  }, [obsidianTitanium, porcelainCeramic, champagneMetal, cobaltAnodized, mistAlloy])

  useFrame((state, delta) => {
    if (paused || reducedMotion || !rootRef.current) return
    const t = state.clock.elapsedTime
    pointer.current.x = THREE.MathUtils.damp(pointer.current.x, state.pointer.y * 0.1, 2.2, delta)
    pointer.current.y = THREE.MathUtils.damp(pointer.current.y, state.pointer.x * 0.16, 2.2, delta)

    rootRef.current.rotation.x = Math.sin(t * 0.26) * 0.04 + pointer.current.x
    rootRef.current.rotation.y = Math.sin(t * 0.18) * 0.28 - 0.18 + pointer.current.y
    rootRef.current.rotation.z = Math.sin(t * 0.2) * 0.02
    rootRef.current.position.y = Math.sin(t * 0.65) * 0.045 + 0.06

    if (outerRingRef.current) outerRingRef.current.rotation.z += delta * 0.09
    if (innerRingRef.current) innerRingRef.current.rotation.z -= delta * 0.12
  })

  return (
    <group>
      <group ref={rootRef} rotation={[0.06, -0.22, 0.02]} position={[0, 0.06, 0]}>
        {/* Primary Brushed Obsidian Titanium Z */}
        <mesh geometry={primaryZ} material={obsidianTitanium} castShadow receiveShadow />

        {/* Precision Champagne Chamfer Inlay */}
        <mesh geometry={inlayZ} material={champagneMetal} scale={[0.988, 0.988, 0.94]} />

        {/* Counter-interlocking Satin Porcelain Z */}
        <mesh
          geometry={secondaryZ}
          material={porcelainCeramic}
          position={[0.24, -0.06, -0.28]}
          rotation={[0.04, 0.28, Math.PI]}
          scale={[0.62, 0.62, 0.72]}
          castShadow
        />

        {/* Rich Cobalt Precision Gimbal Ring */}
        <mesh ref={outerRingRef} rotation={[0.68, 0.16, 0.34]} position={[0, 0, -0.04]} material={cobaltAnodized}>
          <torusGeometry args={[1.76, 0.015, 20, 180]} />
        </mesh>

        {/* Secondary Mist-Alloy Datum Ring */}
        <mesh ref={innerRingRef} rotation={[-0.58, -0.28, 0.42]} position={[0, 0, -0.06]} material={mistAlloy}>
          <torusGeometry args={[1.48, 0.007, 16, 160]} />
        </mesh>

        {/* Precision Orbital Nodes */}
        <mesh position={[1.38, 0.64, 0.22]} material={champagneMetal}>
          <octahedronGeometry args={[0.046, 0]} />
        </mesh>
        <mesh position={[-1.42, -0.58, -0.2]} material={cobaltAnodized}>
          <sphereGeometry args={[0.04, 24, 24]} />
        </mesh>
      </group>

      {/* Architectural Studio Plinth Ring anchoring the sculpture in physical space */}
      <group position={[0, -1.48, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh material={obsidianTitanium} receiveShadow>
          <ringGeometry args={[1.15, 1.56, 72]} />
        </mesh>
        <mesh position={[0, 0, 0.005]} material={champagneMetal}>
          <ringGeometry args={[1.55, 1.575, 72]} />
        </mesh>
        <mesh position={[0, 0, 0.005]} material={cobaltAnodized}>
          <ringGeometry args={[1.135, 1.15, 72]} />
        </mesh>
      </group>
    </group>
  )
}

function StaticEmblemFallback() {
  return (
    <div className="hero-scene-static">
      <img src="/images/zentaro-mark.webp" alt="ZENTARO Technologies brand mark" width="140" height="98" />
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
  const staticMode = paused || reducedMotion

  return (
    <div
      className="hero-scene"
      role="img"
      aria-label="Precision-crafted three-dimensional ZENTARO emblem in brushed obsidian titanium, satin porcelain, cobalt, and champagne"
    >
      <WebGLErrorBoundary fallback={<StaticEmblemFallback />}>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.14, 5.35], fov: 36 }}
          frameloop={staticMode ? 'demand' : 'always'}
          gl={{
            antialias: true,
            alpha: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.15,
            powerPreference: 'high-performance',
          }}
          fallback={<StaticEmblemFallback />}
        >
          <ambientLight intensity={0.36} />
          <directionalLight position={[4, 5.5, 4]} intensity={2.05} color="#F5F2EA" castShadow />
          <directionalLight position={[-4.5, 1.5, -2]} intensity={1.25} color="#7B9BFF" />
          <spotLight position={[0, -3.5, 3.5]} intensity={0.85} angle={0.65} penumbra={0.85} color="#B89B72" />

          <Environment resolution={256}>
            <group rotation={[-Math.PI / 3, 0, 0.4]}>
              <Lightformer form="rect" intensity={3.6} color="#FAF8F3" position={[0, 4, -2]} scale={[8, 3, 1]} />
              <Lightformer form="rect" intensity={2.4} color="#7B9BFF" position={[-5, 1, 2]} scale={[5, 4, 1]} />
              <Lightformer form="rect" intensity={2.3} color="#D8BC94" position={[5, -1, 1]} scale={[4, 4, 1]} />
              <Lightformer form="ring" intensity={1.8} color="#3457D5" position={[0, -4, 2]} scale={4} />
            </group>
          </Environment>

          <ZentaroSculpture paused={paused} reducedMotion={reducedMotion} />
          <AmbientDatumField paused={paused} reducedMotion={reducedMotion} />

          <ContactShadows
            position={[0, -1.46, 0]}
            opacity={0.48}
            scale={7}
            blur={2.2}
            far={3.5}
            color="#0B0C0F"
          />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  )
}
