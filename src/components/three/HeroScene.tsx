import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, X } from 'lucide-react'
import * as THREE from 'three'
import { useI18n } from '../../i18n/I18nContext'
import { useLocalizedData } from '../../i18n/useLocalizedData'
import { scrollToSection } from '../../lib/motion'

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
const MARK_WIDTH = 1.0
const MARK_UNIT = MARK_WIDTH / MARK.w
const PHILOSOPHY_ENGLISH_NAMES = ['Curiosity', 'Purpose', 'Integrity', 'Evolution'] as const

interface CapabilityNodeSeed {
  id: string
  n: string
  shortTitle: string
  title: string
  line: string
}

interface PrincipleNodeSeed {
  number: string
  name: string
  title: string
  description: string
}

interface SceneCopySeed {
  capabilityKicker: string
  principleKicker: string
  closeLabel: string
  exploreCapabilityLabel: string
  explorePhilosophyLabel: string
}

interface OrbitConfig {
  a: number
  e: number
  inc: number
  node: number
  t: number
  c: number
  m: number
  ro: number
  o: number
  M0: number
  body: number
}

interface RuntimeNode {
  kind: 'capability' | 'principle'
  id: string
  g: THREE.Group
  dot: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial | THREE.MeshBasicMaterial>
  halo: THREE.Sprite
  u: [number, number, number] | null
  ph: boolean
  name: string
  ck: string
  jp: string
  ct: string
  cd: string
  orbit: boolean
  o: OrbitConfig | null
  M: number
  n: number
  b: number
  f: number
  vx: number
  vy: number
  ax: number
  ay: number
  zz: number
  slot: RuntimeSlot | null
  act: number
  hl: number
}

interface RuntimeSlot {
  roleKind: 'capability' | 'principle'
  side: number
  yo: number
  band: number
  row: number
  fit: boolean
  el: HTMLButtonElement
  kEl: HTMLSpanElement
  nEl: HTMLSpanElement
  path: SVGPathElement
  node: RuntimeNode | null
  freeAt: number
  lastSwapAt: number
  w: number
  h: number
  kx: number
  ys: number
}

interface CardSnapshot {
  kind: 'capability' | 'principle'
  id: string
  kicker: string
  japaneseLabel?: string
  title: string
  description: string
  pinned: boolean
  isPrinciple: boolean
  mobileDock: boolean
  x: number
  y: number
}

function createMarkPieceGeometry(pts: Array<[number, number]>, depth: number, bevel: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape(
    pts.map((p) => new THREE.Vector2((p[0] - MARK.w / 2) * MARK_UNIT, (MARK.h / 2 - p[1]) * MARK_UNIT)),
  )
  const planarUV = {
    generateTopUV: (_g: THREE.BufferGeometry, v: number[], a: number, b: number, c: number) =>
      [a, b, c].map((i) => new THREE.Vector2(v[i * 3], v[i * 3 + 1])),
    generateSideWallUV: (_g: THREE.BufferGeometry, v: number[], a: number, b: number, c: number, d: number) =>
      [a, b, c, d].map((i) => new THREE.Vector2(v[i * 3], v[i * 3 + 1])),
  }
  const g = new THREE.ExtrudeGeometry(shape, {
    UVGenerator: planarUV,
    depth,
    bevelEnabled: true,
    bevelSegments: 10,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    steps: 1,
    curveSegments: 1,
  })
  g.translate(0, 0, -depth / 2)
  return g
}

function bakeWhitePieceShade(geo: THREE.BufferGeometry) {
  const nrm = geo.getAttribute('normal')
  const col = new Float32Array(nrm.count * 3)
  const L = new THREE.Vector3(-0.35, 0.45, 0.82).normalize()
  for (let i = 0; i < nrm.count; i++) {
    const d = nrm.getX(i) * L.x + nrm.getY(i) * L.y + nrm.getZ(i) * L.z
    let sh = Math.min(1, 0.58 + (0.42 * Math.max(0, d)) / L.z)
    if (nrm.getZ(i) > 0.999) sh = 1
    col[i * 3] = sh
    col[i * 3 + 1] = sh
    col[i * 3 + 2] = sh
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
}

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const env = new THREE.Scene()
  const boxGeo = new THREE.BoxGeometry(30, 30, 30)
  const boxMat = new THREE.MeshBasicMaterial({ color: 0x04070f, side: THREE.BackSide })
  env.add(new THREE.Mesh(boxGeo, boxMat))

  const tempGeos: THREE.PlaneGeometry[] = []
  const tempMats: THREE.MeshBasicMaterial[] = []
  const addPanel = (colorHex: number, intensity: number, pos: [number, number, number], sx: number, sy: number) => {
    const color = new THREE.Color(colorHex).multiplyScalar(intensity)
    const geo = new THREE.PlaneGeometry(sx, sy)
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    tempGeos.push(geo)
    tempMats.push(mat)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(pos[0], pos[1], pos[2])
    mesh.lookAt(0, 0, 0)
    env.add(mesh)
  }

  addPanel(0xfaf8f3, 5.0, [0, 10, 6], 16, 5)
  addPanel(0x4f7dff, 4.0, [-11, 2, 6], 9, 7)
  addPanel(0xd8bc94, 2.4, [11, -2, 3], 5, 7)
  addPanel(0x3457d5, 2.2, [0, -10, 6], 10, 3)
  addPanel(0xe7ecf5, 1.6, [8, 8, -8], 8, 4)

  const pm = new THREE.PMREMGenerator(renderer)
  const tex = pm.fromScene(env, 0.04).texture
  pm.dispose()
  boxGeo.dispose()
  boxMat.dispose()
  tempGeos.forEach((g) => g.dispose())
  tempMats.forEach((m) => m.dispose())
  return tex
}

function createHaloTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 64
  cv.height = 64
  const ctx = cv.getContext('2d')
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.25, 'rgba(255,255,255,0.45)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
  }
  return new THREE.CanvasTexture(cv)
}

function createBrushedMap(maxAnisotropy = 8): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = 1024
  cv.height = 1024
  const cx = cv.getContext('2d')
  if (cx) {
    cx.fillStyle = '#b4b4b4'
    cx.fillRect(0, 0, 1024, 1024)
    for (let yy = 0; yy < 1024; yy++) {
      const s = 150 + Math.floor(Math.random() * 90)
      cx.fillStyle = `rgb(${s},${s},${s})`
      cx.fillRect(0, yy, 1024, 1)
    }
    for (let q = 0; q < 520; q++) {
      const s2 = 120 + Math.floor(Math.random() * 130)
      cx.fillStyle = `rgba(${s2},${s2},${s2},0.5)`
      cx.fillRect(Math.random() * 1024, Math.floor(Math.random() * 1024), 80 + Math.random() * 440, 1)
    }
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = Math.min(16, Math.max(1, maxAnisotropy))
  tex.center.set(0.5, 0.5)
  tex.rotation = Math.atan2(349, 446)
  tex.repeat.set(1.6, 1.6)
  return tex
}

const LOWER_MARK_SHADER_COMMON = /* glsl */ `
varying vec2 vLowerMarkPx;

float zGradT(vec2 p, vec2 p0, vec2 p1) {
  vec2 d = p1 - p0;
  return clamp(dot(p - p0, d) / dot(d, d), 0.0, 1.0);
}

float zSignedEdge(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  vec2 n = normalize(vec2(-d.y, d.x));
  return dot(p - a, n);
}

vec3 zSrgbToLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}

vec3 evalLowerMarkLinear(vec2 px) {
  // 1. Diagonal upward-right gradient along the left slanted stroke
  float t1 = zGradT(px, vec2(36.0, 495.0), vec2(365.0, 140.0));
  vec3 c1a = vec3(0.0, 156.0, 230.0) / 255.0;
  vec3 c1b = vec3(1.0, 178.0, 255.0) / 255.0;
  vec3 c1c = vec3(0.0, 106.0, 249.0) / 255.0;
  vec3 c1d = vec3(0.0, 94.0, 249.0) / 255.0;
  vec3 srgb = mix(c1a, c1b, smoothstep(0.0, 0.36, t1));
  srgb = mix(srgb, c1c, clamp((t1 - 0.36) / (0.75 - 0.36), 0.0, 1.0));
  srgb = mix(srgb, c1d, clamp((t1 - 0.75) / (1.0 - 0.75), 0.0, 1.0));

  float pxWidth = max(max(fwidth(px.x), fwidth(px.y)), 0.001);

  // 2. Faceted lower cradle sweep (deep royal cobalt fold -> electric sky -> ice cyan tip)
  float sd1 = zSignedEdge(px, vec2(182.0, 505.0), vec2(242.0, 376.0));
  float sd2 = zSignedEdge(px, vec2(242.0, 376.0), vec2(770.0, 340.0));
  float sdCradle = min(sd1, sd2);
  float mask2 = smoothstep(-0.7 * pxWidth, 0.7 * pxWidth, sdCradle);

  float t2 = zGradT(px, vec2(195.0, 445.0), vec2(735.0, 410.0));
  vec3 c2a = vec3(0.0, 80.0, 232.0) / 255.0;
  vec3 c2b = vec3(0.0, 159.0, 249.0) / 255.0;
  vec3 c2c = vec3(43.0, 184.0, 248.0) / 255.0;
  vec3 c2d = vec3(107.0, 208.0, 255.0) / 255.0;
  vec3 c2e = vec3(157.0, 226.0, 255.0) / 255.0;
  vec3 barCol = mix(c2a, c2b, clamp(t2 / 0.36, 0.0, 1.0));
  barCol = mix(barCol, c2c, clamp((t2 - 0.36) / (0.66 - 0.36), 0.0, 1.0));
  barCol = mix(barCol, c2d, clamp((t2 - 0.66) / (0.84 - 0.66), 0.0, 1.0));
  barCol = mix(barCol, c2e, clamp((t2 - 0.84) / (1.0 - 0.84), 0.0, 1.0));
  srgb = mix(srgb, barCol, mask2);

  // 3. Geometric right-wing light facet sheen
  float sd3 = zSignedEdge(px, vec2(470.0, 505.0), vec2(568.0, 360.0));
  float mask3 = smoothstep(-0.7 * pxWidth, 0.7 * pxWidth, min(sdCradle, sd3));
  float t3 = zGradT(px, vec2(490.0, 440.0), vec2(745.0, 420.0));
  vec4 f3a = vec4(vec3(130.0, 212.0, 255.0) / 255.0, 0.0);
  vec4 f3b = vec4(vec3(155.0, 224.0, 255.0) / 255.0, 0.36);
  vec4 f3c = vec4(vec3(205.0, 240.0, 255.0) / 255.0, 0.60);
  vec4 facet = mix(f3a, f3b, clamp(t3 / 0.4, 0.0, 1.0));
  facet = mix(facet, f3c, clamp((t3 - 0.4) / 0.6, 0.0, 1.0));
  srgb = mix(srgb, facet.rgb, facet.a * mask3);

  return zSrgbToLinear(srgb);
}
`

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function damp(a: number, b: number, lambda: number, dt: number): number {
  return a + (b - a) * (1 - Math.exp(-lambda * dt))
}

function StaticEmblemFallback() {
  return (
    <div className="hero-scene-static">
      <div className="hero-static-globe">
        <svg viewBox="0 0 770 505" width="128" height="84" aria-label="ZENTARO Technologies brand mark">
          <defs>
            <linearGradient id="zentaro-fallback-grad" x1="8%" y1="92%" x2="94%" y2="28%">
              <stop offset="0%" stopColor="#00A8FF" />
              <stop offset="46%" stopColor="#005EF9" />
              <stop offset="78%" stopColor="#42BFF8" />
              <stop offset="100%" stopColor="#CBEFFF" />
            </linearGradient>
          </defs>
          <polygon
            points="105,107 511,107 320,351 483,351 766,2 187,2"
            fill="#F8FAFF"
          />
          <polygon
            points="2,503 660,503 765,368 232,404 426,151 281,147"
            fill="url(#zentaro-fallback-grad)"
          />
        </svg>
      </div>
    </div>
  )
}

export default function HeroScene({
  paused = false,
  reducedMotion = false,
  onSelectCapability,
}: {
  paused?: boolean
  reducedMotion?: boolean
  onSelectCapability?: (index: number) => void
}) {
  const navigate = useNavigate()
  const { localizePath } = useI18n()
  const { ui, services, principles } = useLocalizedData()

  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const leadersRef = useRef<SVGSVGElement>(null)
  const labelsRef = useRef<HTMLDivElement>(null)
  const cardElRef = useRef<HTMLDivElement>(null)

  const [webglFailed, setWebglFailed] = useState(false)
  const [cardSnapshot, setCardSnapshot] = useState<CardSnapshot | null>(null)
  const [stageVisible, setStageVisible] = useState(true)
  const [tabHidden, setTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false,
  )
  const [systemReducedMotion, setSystemReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )

  const effectiveReduced = reducedMotion || systemReducedMotion
  const staticMode = paused || effectiveReduced || !stageVisible || tabHidden

  const capabilitySeeds = useMemo<CapabilityNodeSeed[]>(
    () =>
      services.slice(0, 7).map((s) => ({
        id: s.id,
        n: s.n,
        shortTitle: s.shortTitle,
        title: s.title,
        line: s.line,
      })),
    [services],
  )

  const principleSeeds = useMemo<PrincipleNodeSeed[]>(
    () =>
      principles.slice(0, 4).map((p) => ({
        number: p.number,
        name: p.name,
        title: p.title,
        description: p.description,
      })),
    [principles],
  )

  const copySeed = useMemo<SceneCopySeed>(
    () => ({
      capabilityKicker: ui.nav.searchGroups.capability,
      principleKicker: ui.nav.searchGroups.philosophy,
      closeLabel: ui.common.close,
      exploreCapabilityLabel: ui.common.fullSpecification,
      explorePhilosophyLabel: ui.subnav.items.philosophy,
    }),
    [ui],
  )

  const staticModeRef = useRef(staticMode)
  const effectiveReducedRef = useRef(effectiveReduced)
  const seedRef = useRef({ capabilitySeeds, principleSeeds, copySeed })
  const syncCopyFnRef = useRef<(() => void) | null>(null)
  const dismissPinFnRef = useRef<(() => void) | null>(null)

  staticModeRef.current = staticMode
  effectiveReducedRef.current = effectiveReduced
  seedRef.current = { capabilitySeeds, principleSeeds, copySeed }

  useEffect(() => {
    syncCopyFnRef.current?.()
  }, [capabilitySeeds, principleSeeds, copySeed])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setSystemReducedMotion(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const onVisibility = () => setTabHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setStageVisible(entry.isIntersecting)
        }
      },
      { rootMargin: '140px 0px', threshold: 0.01 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const stage = stageRef.current
    const rootEl = rootRef.current
    const leadersEl = leadersRef.current
    const labelsEl = labelsRef.current
    if (!stage || !rootEl || !leadersEl || !labelsEl) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      setWebglFailed(true)
      return
    }

    const getTargetPixelRatio = () => Math.min(Math.max(window.devicePixelRatio || 1, 1), 4)
    let activePixelRatio = getTargetPixelRatio()
    renderer.setPixelRatio(activePixelRatio)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.1
    stage.innerHTML = ''
    stage.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100)
    const envTex = createStudioEnvironment(renderer)
    scene.environment = envTex

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3)
    const keyLight = new THREE.DirectionalLight(0x4f7dff, 1.7)
    keyLight.position.set(-4, 3, 6)
    const fillLight = new THREE.DirectionalLight(0xe7ecf5, 1.3)
    fillLight.position.set(4, 5, 5)
    const rimLight = new THREE.DirectionalLight(0xd8bc94, 0.9)
    rimLight.position.set(3.5, -1.5, -3)
    const shineLight = new THREE.PointLight(0xffffff, 0.7, 12, 1.35)
    shineLight.position.set(1.5, 1.2, 3.7)
    const rimGlint = new THREE.PointLight(0x8bb0ff, 0.4, 11, 1.4)
    rimGlint.position.set(-1.6, -1.0, 3.2)
    scene.add(ambientLight, keyLight, fillLight, rimLight, shineLight, rimGlint)

    // ---- Fibonacci particle globe ----
    const R = 1.15
    const N = 800
    const THR = 0.22
    const SIG = 0.37
    const LIFT = 0.17
    const SPREAD = 0.1
    const base = new Float32Array(N * 3)
    const silverIdx: number[] = []
    const cobaltIdx: number[] = []
    const golden = Math.PI * (3 - Math.sqrt(5))

    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2
      const r = Math.sqrt(Math.max(0, 1 - y * y))
      const th = golden * i
      base[i * 3] = Math.cos(th) * r * R
      base[i * 3 + 1] = y * R
      base[i * 3 + 2] = Math.sin(th) * r * R
      if (i % 7 === 0) cobaltIdx.push(i)
      else silverIdx.push(i)
    }

    const pairs: number[] = []
    for (let a = 0; a < N; a++) {
      for (let b = a + 1; b < N; b++) {
        const dx = base[a * 3] - base[b * 3]
        const dy = base[a * 3 + 1] - base[b * 3 + 1]
        const dz = base[a * 3 + 2] - base[b * 3 + 2]
        if (dx * dx + dy * dy + dz * dz <= THR * THR) pairs.push(a, b)
      }
    }

    const cur = new Float32Array(base)
    const makeDynGeo = (count: number) => {
      const g = new THREE.BufferGeometry()
      const attr = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
      attr.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute('position', attr)
      return g
    }
    const silverGeo = makeDynGeo(silverIdx.length)
    const cobaltGeo = makeDynGeo(cobaltIdx.length)
    const lineGeo = makeDynGeo(pairs.length)

    const copySubset = (g: THREE.BufferGeometry, idx: number[]) => {
      const at = g.getAttribute('position') as THREE.BufferAttribute
      const arr = at.array as Float32Array
      for (let k = 0; k < idx.length; k++) {
        const s = idx[k] * 3
        arr[k * 3] = cur[s]
        arr[k * 3 + 1] = cur[s + 1]
        arr[k * 3 + 2] = cur[s + 2]
      }
      at.needsUpdate = true
    }
    const syncGlobeBuffers = () => {
      copySubset(silverGeo, silverIdx)
      copySubset(cobaltGeo, cobaltIdx)
      copySubset(lineGeo, pairs)
    }
    syncGlobeBuffers()

    const tilt = new THREE.Group()
    const spinG = new THREE.Group()
    scene.add(tilt)
    tilt.add(spinG)
    spinG.rotation.order = 'ZYX'
    spinG.rotation.z = 0.41

    const silverPointsMat = new THREE.PointsMaterial({
      color: 0xc8ced8,
      size: 0.025,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
    const cobaltPointsMat = new THREE.PointsMaterial({
      color: 0x3f6bff,
      size: 0.038,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    })
    const linesMat = new THREE.LineBasicMaterial({
      color: 0x3f6bff,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })

    const sp = new THREE.Points(silverGeo, silverPointsMat)
    const cp = new THREE.Points(cobaltGeo, cobaltPointsMat)
    const ls = new THREE.LineSegments(lineGeo, linesMat)
    ;[sp, cp, ls].forEach((o) => {
      o.frustumCulled = false
      spinG.add(o)
    })

    // ---- Four concentric Keplerian orbits with uniform equal spacing at every azimuth ----
    const KEPLER = 0.416
    const ORBITS: OrbitConfig[] = [
      { a: 1.85, e: 0, inc: -1.01, node: 0, t: 0.011, c: 0xc8ced8, m: 1, ro: 0.24, o: 0.9, M0: 0.6, body: 0xdfe5f0 },
      { a: 2.18, e: 0, inc: -1.01, node: 0, t: 0.008, c: 0x2f5be0, m: 0.85, ro: 0.22, o: 0.85, M0: 2.2, body: 0x4f7dff },
      { a: 2.51, e: 0, inc: -1.01, node: 0, t: 0.006, c: 0xc9ae86, m: 0.95, ro: 0.24, o: 0.72, M0: 3.9, body: 0xe6c99a },
      { a: 2.84, e: 0, inc: -1.01, node: 0, t: 0.006, c: 0xffffff, m: 0.35, ro: 0.24, o: 0.65, M0: 5.3, body: 0xffffff },
    ]
    const ringGeos: THREE.TubeGeometry[] = []
    const ringMats: THREE.MeshStandardMaterial[] = []
    const rings: Array<{ grp: THREE.Group; o: OrbitConfig; b: number }> = []

    ORBITS.forEach((o) => {
      const b = o.a * Math.sqrt(1 - o.e * o.e)
      const pts: THREE.Vector3[] = []
      for (let i = 0; i < 160; i++) {
        const t = (i / 160) * Math.PI * 2
        pts.push(new THREE.Vector3(o.a * (Math.cos(t) - o.e), b * Math.sin(t), 0))
      }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 240, o.t, 8, true)
      const mat = new THREE.MeshStandardMaterial({
        color: o.c,
        metalness: o.m,
        roughness: o.ro,
        transparent: true,
        opacity: o.o,
        envMapIntensity: 1.4,
      })
      ringGeos.push(geo)
      ringMats.push(mat)
      const mesh = new THREE.Mesh(geo, mat)
      const grp = new THREE.Group()
      grp.rotation.order = 'XYZ'
      grp.rotation.set(o.inc, 0, o.node)
      grp.add(mesh)
      tilt.add(grp)
      rings.push({ grp, o, b })
    })

    const placeBody = (n: RuntimeNode) => {
      const o = n.o
      if (!o) return
      const M = n.M % (Math.PI * 2)
      let E = M
      for (let k = 0; k < 5; k++) {
        E = E - (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E))
      }
      n.g.position.set(o.a * (Math.cos(E) - o.e), n.b * Math.sin(E), 0)
    }

    // ---- Surface capabilities & orbiting principles nodes ----
    const haloTex = createHaloTexture()
    const SVGNS = 'http://www.w3.org/2000/svg'
    leadersEl.innerHTML = ''
    labelsEl.innerHTML = ''

    const nodes: RuntimeNode[] = []
    const dotGeos: THREE.SphereGeometry[] = []
    const dotMats: Array<THREE.MeshStandardMaterial | THREE.MeshBasicMaterial> = []
    const haloMats: THREE.SpriteMaterial[] = []

    const mkNode = (g: THREE.Group, ph: boolean, bodyCol: number): RuntimeNode => {
      const col = ph ? bodyCol : 0x7aa2ff
      const dm = ph
        ? new THREE.MeshStandardMaterial({
            color: bodyCol,
            metalness: 0.1,
            roughness: 0.5,
            emissive: bodyCol,
            emissiveIntensity: 0.6,
            transparent: true,
            toneMapped: false,
          })
        : new THREE.MeshBasicMaterial({ color: col, transparent: true })
      const dg = new THREE.SphereGeometry(ph ? 0.05 : 0.023, 24, 16)
      const dot = new THREE.Mesh(dg, dm)
      const hm = new THREE.SpriteMaterial({
        map: haloTex,
        color: col,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
      })
      const halo = new THREE.Sprite(hm)
      halo.scale.set(0.16, 0.16, 1)
      g.add(dot, halo)
      dotGeos.push(dg)
      dotMats.push(dm)
      haloMats.push(hm)

      return {
        kind: ph ? 'principle' : 'capability',
        id: '',
        g,
        dot,
        halo,
        u: null,
        ph,
        name: '',
        ck: '',
        jp: '',
        ct: '',
        cd: '',
        orbit: false,
        o: null,
        M: 0,
        n: 0,
        b: 0,
        f: 0,
        vx: 0,
        vy: 0,
        ax: 0,
        ay: 0,
        zz: 9,
        slot: null,
        act: 0,
        hl: 0,
      }
    }

    const capCount = 7
    for (let i = 0; i < capCount; i++) {
      const yv = 1 - (2 * i + 1) / capCount
      const rv = Math.sqrt(1 - yv * yv)
      const tv = golden * i
      const g = new THREE.Group()
      spinG.add(g)
      const nd = mkNode(g, false, 0x7aa2ff)
      nd.u = [Math.cos(tv) * rv, yv, Math.sin(tv) * rv]
      nodes.push(nd)
    }

    ORBITS.forEach((o, i) => {
      const g = new THREE.Group()
      const nd = mkNode(g, true, o.body)
      nd.orbit = true
      nd.o = o
      nd.b = rings[i].b
      nd.M = o.M0
      nd.n = KEPLER / Math.pow(o.a, 1.5)
      placeBody(nd)
      rings[i].grp.add(g)
      nodes.push(nd)
    })

    // ---- Label slots: strictly 4 simultaneous labels (2 Capabilities on globe sides + 2 Philosophies on orbital rings) ----
    const SLOTS: RuntimeSlot[] = []
    const PSLOTS: RuntimeSlot[] = []
    let hov: RuntimeNode | null = null
    let pinned: RuntimeNode | null = null
    let labelHoveredNode: RuntimeNode | null = null
    let tscale = 1
    let lastCardKey = ''
    let capCycle = 0
    let philCycle = 0
    let lastCapCycleAt = performance.now()
    let lastPhilCycleAt = performance.now()

    const capNodes = nodes.filter((n) => !n.ph)
    const philNodes = nodes.filter((n) => n.ph)

    const syncSeedContent = () => {
      const { capabilitySeeds: caps, principleSeeds: princs, copySeed: copy } = seedRef.current
      nodes.forEach((n, idx) => {
        if (idx < capCount) {
          const item = caps[idx]
          if (item) {
            n.id = item.id
            n.name = item.shortTitle
            n.ck = `${copy.capabilityKicker} · ${item.shortTitle}`
            n.jp = `${item.n} · ${item.shortTitle}`
            n.ct = item.title
            n.cd = item.line
          }
        } else {
          const j = idx - capCount
          const item = princs[j]
          if (item) {
            const englishName = PHILOSOPHY_ENGLISH_NAMES[j] ?? item.name
            n.id = `principle-${j + 1}`
            n.name = `${item.number} · ${englishName}`
            n.ck = `${copy.principleKicker} · ${englishName}`
            n.jp = `${item.number} · ${item.name}`
            n.ct = item.title
            n.cd = item.description
          }
        }
        if (n.slot) {
          n.slot.kEl.textContent = n.ph ? copy.principleKicker : copy.capabilityKicker
          n.slot.nEl.textContent = n.name
          n.slot.w = n.slot.el.offsetWidth
          n.slot.h = n.slot.el.offsetHeight
        }
      })
      lastCardKey = ''
    }
    syncCopyFnRef.current = () => {
      syncSeedContent()
      cacheLabelSizes()
      updateLabels(str, performance.now())
      if (!disposed) renderer.render(scene, camera)
    }

    const mkSlot = (roleKind: 'capability' | 'principle', side: number, yo: number, cls: string): RuntimeSlot => {
      const el = document.createElement('button')
      el.type = 'button'
      el.className = `hero-sculpt-lab ${cls}${roleKind === 'principle' ? ' ph' : ''}`
      el.tabIndex = -1
      el.setAttribute('aria-hidden', 'true')
      const kEl = document.createElement('span')
      kEl.className = 'k'
      const nEl = document.createElement('span')
      nEl.className = 'n'
      el.append(kEl, nEl)
      labelsEl.appendChild(el)
      const path = document.createElementNS(SVGNS, 'path')
      leadersEl.appendChild(path)

      const slot: RuntimeSlot = {
        roleKind,
        side,
        yo,
        band: 0,
        row: 0,
        fit: false,
        el,
        kEl,
        nEl,
        path,
        node: null,
        freeAt: 0,
        lastSwapAt: 0,
        w: 0,
        h: 0,
        kx: 0,
        ys: 0,
      }

      const triggerHoverRender = () => {
        renderCard(rootEl.clientWidth || window.innerWidth, rootEl.clientHeight || 420)
      }

      el.addEventListener('pointerenter', () => {
        if (slot.node) {
          labelHoveredNode = slot.node
          triggerHoverRender()
        }
      })
      el.addEventListener('pointerleave', () => {
        if (slot.node && labelHoveredNode === slot.node) {
          labelHoveredNode = null
          triggerHoverRender()
        }
      })
      el.addEventListener('focus', () => {
        if (slot.node) {
          labelHoveredNode = slot.node
          triggerHoverRender()
        }
      })
      el.addEventListener('blur', () => {
        if (slot.node && labelHoveredNode === slot.node) {
          labelHoveredNode = null
          triggerHoverRender()
        }
      })
      el.addEventListener('click', (event) => {
        event.stopPropagation()
        if (!slot.node) return
        pinned = pinned === slot.node ? null : slot.node
        triggerHoverRender()
      })
      return slot
    }

    // Desktop: staggered 2 Capabilities + 2 Philosophies on opposite vertical corners strictly outside outer rings
    SLOTS.push(
      mkSlot('capability', -1, 0.56, 'l'),
      mkSlot('capability', 1, -0.44, 'r'),
      mkSlot('principle', -1, -0.78, 'l'),
      mkSlot('principle', 1, 0.78, 'r'),
    )

    // Compact / mobile: top band (Capability left, Philosophy right) & bottom band (Philosophy left, Capability right)
    const cpTop = mkSlot('capability', -1, 0, 'l')
    cpTop.band = -1
    const cpBot = mkSlot('capability', 1, 0, 'r')
    cpBot.band = 1
    const phTop = mkSlot('principle', 1, 0, 'r')
    phTop.band = -1
    const phBot = mkSlot('principle', -1, 0, 'l')
    phBot.band = 1
    PSLOTS.push(cpTop, cpBot, phTop, phBot)

    syncSeedContent()

    const measureSlot = (sl: RuntimeSlot) => {
      sl.w = sl.el.offsetWidth
      sl.h = sl.el.offsetHeight
    }

    const cacheLabelSizes = () => {
      const stageW = rootEl.clientWidth || window.innerWidth
      const lsc =
        stageW < 420
          ? Math.min(0.84, Math.max(0.76, stageW / 460))
          : stageW < 640
            ? Math.min(0.92, Math.max(0.8, stageW / 540))
            : Math.min(1, Math.max(0.86, stageW / 720))
      labelsEl.style.setProperty('--ls', lsc.toFixed(3))
      const longestName =
        nodes.reduce((longest, n) => (n.name.length > longest.length ? n.name : longest), '') ||
        '01 · Curiosity'
      const sampleKicker = seedRef.current.copySeed.capabilityKicker
      SLOTS.concat(PSLOTS).forEach((sl) => {
        if (sl.node) {
          measureSlot(sl)
          return
        }
        sl.kEl.textContent = sampleKicker
        sl.nEl.textContent = longestName
        measureSlot(sl)
        sl.kEl.textContent = ''
        sl.nEl.textContent = ''
      })
    }

    const assignSlot = (sl: RuntimeSlot, n: RuntimeNode, now: number) => {
      const copy = seedRef.current.copySeed
      const changed = sl.node !== n
      if (sl.node && sl.node !== n) {
        if (labelHoveredNode === sl.node) labelHoveredNode = null
        if (sl.node.slot === sl) sl.node.slot = null
      }
      sl.node = n
      n.slot = sl
      sl.kEl.textContent = n.ph ? copy.principleKicker : copy.capabilityKicker
      sl.nEl.textContent = n.name
      sl.el.classList.toggle('ph', n.ph)
      sl.el.classList.toggle('l', sl.side < 0)
      sl.el.classList.toggle('r', sl.side > 0)
      sl.path.setAttribute('stroke', n.ph ? '#d8bc94' : '#7aa2ff')
      if (changed && sl.lastSwapAt > 0 && now - sl.lastSwapAt > 600) {
        sl.el.classList.remove('is-changing')
        void sl.el.offsetWidth
        sl.el.classList.add('is-changing')
      }
      if (changed) sl.lastSwapAt = now
      measureSlot(sl)
      sl.el.style.opacity = '1'
      sl.el.style.pointerEvents = 'auto'
      sl.el.tabIndex = 0
      sl.el.setAttribute('aria-hidden', 'false')
      sl.path.style.opacity = '0.58'
      sl.freeAt = now
    }

    const releaseSlot = (sl: RuntimeSlot, now: number) => {
      if (sl.node) {
        if (labelHoveredNode === sl.node) labelHoveredNode = null
        if (sl.node.slot === sl) sl.node.slot = null
      }
      sl.node = null
      sl.freeAt = now
      sl.el.classList.remove('is-changing')
      sl.el.style.opacity = '0'
      sl.el.style.pointerEvents = 'none'
      sl.el.style.transform = 'translate3d(0px, 0px, 0px)'
      sl.el.tabIndex = -1
      sl.el.setAttribute('aria-hidden', 'true')
      sl.path.style.opacity = '0'
      sl.path.setAttribute('d', '')
    }

    const placeSlot = (sl: RuntimeSlot, n: RuntimeNode, kx: number, ys: number, w: number, pad = 10) => {
      const edge = w < 460 ? 6 : 8
      let left = sl.side > 0 ? kx + pad : kx - pad - sl.w
      left = Math.min(w - edge - sl.w, Math.max(edge, left))
      const top = ys - 5 - sl.h
      sl.kx = kx
      sl.ys = ys
      sl.el.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
      const endx = sl.side > 0 ? Math.min(w - edge, left + sl.w + 2) : Math.max(edge, left - 2)
      sl.path.setAttribute(
        'd',
        `M${n.ax.toFixed(1)} ${n.ay.toFixed(1)} L${kx.toFixed(1)} ${ys.toFixed(1)} L${endx.toFixed(1)} ${ys.toFixed(1)}`,
      )
    }

    const selectCapabilityPair = (): [RuntimeNode, RuntimeNode] => {
      const frontLeft = capNodes.filter((n) => n.f > 0.04 && n.vx < 0)
      const frontRight = capNodes.filter((n) => n.f > 0.04 && n.vx >= 0)
      const ordered = Array.from({ length: capNodes.length }, (_, k) => capNodes[(capCycle + k) % capNodes.length])

      const pickFrom = (pool: RuntimeNode[], exclude?: RuntimeNode): RuntimeNode | undefined =>
        ordered.find((n) => n !== exclude && pool.includes(n)) ?? pool.find((n) => n !== exclude)

      let leftNode = pickFrom(frontLeft) ?? pickFrom(capNodes)
      let rightNode = pickFrom(frontRight, leftNode) ?? pickFrom(capNodes, leftNode)
      if (!leftNode) leftNode = capNodes[0]
      if (!rightNode) rightNode = capNodes[1] ?? capNodes[0]
      if (leftNode.vx > rightNode.vx) {
        return [rightNode, leftNode]
      }
      return [leftNode, rightNode]
    }

    const selectPrinciplePair = (): [RuntimeNode, RuntimeNode] => {
      const a = philNodes[philCycle % philNodes.length]
      const b = philNodes[(philCycle + 2) % philNodes.length] ?? philNodes[(philCycle + 1) % philNodes.length]
      if (a.vy <= b.vy) return [a, b]
      return [b, a]
    }

    // ---- Ambient datum coordinate field ----
    const ap = new Float32Array(120 * 3)
    for (let j = 0; j < 120; j++) {
      const t2 = (j / 120) * Math.PI * 2 + (j % 5) * 0.4
      const rr = 3.7 + ((j * 17) % 100) / 60
      ap[j * 3] = Math.cos(t2) * rr
      ap[j * 3 + 1] = (((j * 29) % 100) / 100 - 0.5) * 6
      ap[j * 3 + 2] = Math.sin(t2) * rr - 0.5
    }
    const ambientGeo = new THREE.BufferGeometry()
    ambientGeo.setAttribute('position', new THREE.BufferAttribute(ap, 3))
    const ambientMat = new THREE.PointsMaterial({
      color: 0xd8dce5,
      size: 0.026,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    })
    const ambient = new THREE.Points(ambientGeo, ambientMat)
    ambient.frustumCulled = false
    scene.add(ambient)

    // ---- Two-piece official Zentaro Z 3D sculpture ----
    const upperGeo = createMarkPieceGeometry(UPPER_SEVEN, 0.145, 0.017)
    const lowerGeo = createMarkPieceGeometry(LOWER_CRADLE, 0.145, 0.017)
    const lowerEdgesGeo = new THREE.EdgesGeometry(lowerGeo, 35)
    const brushedMap = createBrushedMap(renderer.capabilities.getMaxAnisotropy())

    bakeWhitePieceShade(upperGeo)
    const upperFaceMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: 0xeef3fb,
      emissiveIntensity: 0.54,
      metalness: 0.25,
      roughness: 0.15,
      roughnessMap: brushedMap,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.45,
      toneMapped: false,
    })

    const upperBevelMat = new THREE.MeshPhysicalMaterial({
      color: 0xaab7cf,
      vertexColors: true,
      metalness: 0.86,
      roughness: 0.2,
      roughnessMap: brushedMap,
      bumpMap: brushedMap,
      bumpScale: 0.0022,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.75,
    })

    let disposed = false

    const lowerFaceMat = new THREE.MeshPhysicalMaterial({
      color: 0x24345a,
      emissive: 0xffffff,
      emissiveIntensity: 0.72,
      metalness: 0.26,
      roughness: 0.18,
      roughnessMap: brushedMap,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.35,
      toneMapped: false,
    })
    lowerFaceMat.customProgramCacheKey = () => 'zentaro-lower-mark-v1'
    lowerFaceMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vLowerMarkPx;`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\nvLowerMarkPx = vec2(position.x * 770.0 + 385.0, 252.5 - position.y * 770.0);`,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${LOWER_MARK_SHADER_COMMON}`)
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>\ndiffuseColor.rgb *= evalLowerMarkLinear(vLowerMarkPx);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= evalLowerMarkLinear(vLowerMarkPx);`,
        )
    }

    const lowerBevelMat = new THREE.MeshPhysicalMaterial({
      color: 0x1646c8,
      metalness: 0.88,
      roughness: 0.18,
      roughnessMap: brushedMap,
      bumpMap: brushedMap,
      bumpScale: 0.0022,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.7,
    })

    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x5c9bff,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    })

    const sculpt = new THREE.Group()
    sculpt.position.set(0, 0, 1.62)
    sculpt.rotation.set(0.05, 0.15, 0)
    scene.add(sculpt)
    sculpt.add(
      new THREE.Mesh(upperGeo, [upperFaceMat, upperBevelMat]),
      new THREE.Mesh(lowerGeo, [lowerFaceMat, lowerBevelMat]),
      new THREE.LineSegments(lowerEdgesGeo, edgeMat),
    )

    // ---- Shared runtime vectors, pointer, card & projection ----
    const tW = new THREE.Vector3()
    const tP = new THREE.Vector3()
    const tN = new THREE.Vector3()
    const tC = new THREE.Vector3()
    const hit = new THREE.Vector3()
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const hw = new THREE.Vector3()
    const ptr = { x: 0, y: 0, prevX: 0, prevY: 0, speed: 0, active: false }

    let spin = 0
    let tx = 0
    let ty = 0
    let str = 0
    let dirty = false
    let sx = 0
    let sy = 0
    let shineX = 1.5
    let shineY = 1.2
    let shinePower = 0.7
    let lastSampled = 0
    let sampleFrames = 0

    const pickNode = (px: number, py: number, radiusPx: number): RuntimeNode | null => {
      let best: RuntimeNode | null = null
      let bd = radiusPx
      nodes.forEach((n) => {
        if (n.f < 0.06 || n.zz < 0.9) return
        const d = Math.hypot(n.ax - px, n.ay - py)
        if (d < bd) {
          bd = d
          best = n
        }
      })
      return best
    }

    const renderCard = (w: number, h: number) => {
      const mobileDock = w < 560
      const active = mobileDock ? pinned : pinned || labelHoveredNode || hov
      const isDirectLabelOrPin = Boolean(active && (active === pinned || active === labelHoveredNode))
      if (!active || (!mobileDock && !isDirectLabelOrPin && active.f < 0.06)) {
        if (lastCardKey !== '') {
          lastCardKey = ''
          setCardSnapshot(null)
        }
        return
      }
      const cw = Math.min(284, w - 16)
      const ch = cardElRef.current?.offsetHeight || 205
      const activeSlot = isDirectLabelOrPin
        ? SLOTS.concat(PSLOTS).find((sl) => sl.node === active) ?? null
        : null
      let x = mobileDock ? 0 : active.ax > w * 0.5 ? active.ax - 24 - cw : active.ax + 24
      let y = mobileDock ? 0 : active.ay - ch / 2
      if (!mobileDock && activeSlot) {
        const rootRect = rootEl.getBoundingClientRect()
        const slotRect = activeSlot.el.getBoundingClientRect()
        const slotLeft = slotRect.left - rootRect.left
        const slotTop = slotRect.top - rootRect.top
        const slotWidth = slotRect.width || activeSlot.w
        const slotHeight = slotRect.height || activeSlot.h
        x = activeSlot.side < 0 ? slotLeft + slotWidth + 14 : slotLeft - cw - 14
        y = slotTop + slotHeight / 2 - ch / 2
      }
      if (!mobileDock) {
        x = Math.min(w - 10 - cw, Math.max(10, x))
        y = Math.min(h - 42 - ch, Math.max(10, y))
      }

      const posKey = mobileDock ? 'dock' : `${x.toFixed(0)},${y.toFixed(0)}`
      const key = `${active.kind}:${active.id}:${active.ct}:${active.jp}:${pinned ? '1' : '0'}:${posKey}`
      if (key !== lastCardKey) {
        lastCardKey = key
        setCardSnapshot({
          kind: active.kind,
          id: active.id,
          kicker: active.ck,
          japaneseLabel: active.jp || undefined,
          title: active.ct,
          description: active.cd,
          pinned: Boolean(pinned && pinned === active),
          isPrinciple: active.ph,
          mobileDock,
          x,
          y,
        })
      }
    }

    dismissPinFnRef.current = () => {
      pinned = null
      renderCard(rootEl.clientWidth || window.innerWidth, rootEl.clientHeight || 420)
    }

    const updateLabels = (s: number, now: number) => {
      const w = rootEl.clientWidth || window.innerWidth
      const h = rootEl.clientHeight || window.innerHeight
      const inv = 1 / (2 * SIG * SIG)

      scene.updateMatrixWorld(true)
      camera.updateMatrixWorld()

      tP.set(0, 0, 0).project(camera)
      const cx0 = (tP.x * 0.5 + 0.5) * w
      const cy0 = (-tP.y * 0.5 + 0.5) * h

      tP.set(R, 0, 0).project(camera)
      const Rg = Math.hypot((tP.x * 0.5 + 0.5) * w - cx0, (-tP.y * 0.5 + 0.5) * h - cy0) || 1

      // Measure actual projected perimeter of outermost orbital ring (ORBITS[3]) in world->screen space
      let orbMinX = cx0 - Rg
      let orbMaxX = cx0 + Rg
      let orbMinY = cy0 - Rg
      let orbMaxY = cy0 + Rg
      const outerRing = rings[rings.length - 1]
      if (outerRing) {
        outerRing.grp.updateWorldMatrix(true, false)
        const oa = outerRing.o.a
        const ob = outerRing.b
        for (let k = 0; k < 16; k++) {
          const ang = (k / 16) * Math.PI * 2
          tW.set(oa * Math.cos(ang), ob * Math.sin(ang), 0).applyMatrix4(outerRing.grp.matrixWorld)
          tP.copy(tW).project(camera)
          const sx = (tP.x * 0.5 + 0.5) * w
          const sy = (-tP.y * 0.5 + 0.5) * h
          if (sx < orbMinX) orbMinX = sx
          if (sx > orbMaxX) orbMaxX = sx
          if (sy < orbMinY) orbMinY = sy
          if (sy > orbMaxY) orbMaxY = sy
        }
      }

      nodes.forEach((n) => {
        if (n.orbit) {
          n.g.updateWorldMatrix(true, false)
          tW.setFromMatrixPosition(n.g.matrixWorld)
          tN.copy(tW).sub(camera.position)
          const dCam = tN.length()
          tN.divideScalar(dCam)
          const tt = -camera.position.dot(tN)
          let occl = false
          if (tt > 0 && tt < dCam) {
            tC.copy(tN).multiplyScalar(tt).add(camera.position)
            occl = tC.length() < R * 0.98
          }
          n.f = occl ? -0.5 : 0.85
        } else if (n.u) {
          const bx = n.u[0] * R
          const by = n.u[1] * R
          const bz = n.u[2] * R
          const ex = bx - hit.x
          const ey = by - hit.y
          const ez = bz - hit.z
          const dw = s === 0 ? 0 : Math.exp(-(ex * ex + ey * ey + ez * ez) * inv) * s
          const lf = 1 + LIFT * dw
          n.g.position.set(bx * lf + ex * SPREAD * dw, by * lf + ey * SPREAD * dw, bz * lf + ez * SPREAD * dw)
          n.g.updateWorldMatrix(true, false)
          tW.setFromMatrixPosition(n.g.matrixWorld)
          tN.copy(tW).normalize()
          tC.copy(camera.position).sub(tW).normalize()
          n.f = tN.dot(tC)
        }
        tP.copy(tW).project(camera)
        n.ax = (tP.x * 0.5 + 0.5) * w
        n.ay = (-tP.y * 0.5 + 0.5) * h
        n.vx = n.ax - cx0
        n.vy = n.ay - cy0
        n.zz = Math.hypot(n.vx / (0.7 * Rg), n.vy / (0.5 * Rg))
      })

      if (!staticModeRef.current && !pinned && !hov && !labelHoveredNode) {
        if (now - lastCapCycleAt >= 5600) {
          capCycle = (capCycle + 1) % capCount
          lastCapCycleAt = now
        }
        if (now - lastPhilCycleAt >= 6400) {
          philCycle = (philCycle + 1) % ORBITS.length
          lastPhilCycleAt = now
        }
      }

      let maxW = 0
      SLOTS.concat(PSLOTS).forEach((sl) => {
        if (sl.w > maxW) maxW = sl.w
      })
      const sideEdgePad = w < 640 ? 8 : 10
      const leftRoomFromRings = orbMinX - sideEdgePad - 12
      const rightRoomFromRings = w - orbMaxX - sideEdgePad - 12
      const requiredSideRoom = Math.max(108, maxW + 10)
      const compact = w < 640 || leftRoomFromRings < requiredSideRoom || rightRoomFromRings < requiredSideRoom
      rootEl.dataset.compact = compact ? '1' : '0'

      const [capLeftNode, capRightNode] = selectCapabilityPair()
      const [philUpperNode, philLowerNode] = selectPrinciplePair()

      if (compact) {
        SLOTS.forEach((sl) => releaseSlot(sl, now))
        const edge = w < 420 ? 8 : 12
        const centerGutter = w < 420 ? 16 : 22
        const colLimit = Math.max(108, Math.floor((w - 2 * edge - centerGutter) / 2))
        const bottomReserve = w < 520 ? 34 : 32
        const ringClearGap = w < 420 ? 10 : 12

        const [slotCapTopLeft, slotCapBotRight, slotPhilTopRight, slotPhilBotLeft] = PSLOTS
        const capUpper = capLeftNode.vy <= capRightNode.vy ? capLeftNode : capRightNode
        const capLower = capUpper === capLeftNode ? capRightNode : capLeftNode
        slotCapTopLeft.side = -1
        slotCapBotRight.side = 1
        slotPhilTopRight.side = 1
        slotPhilBotLeft.side = -1

        assignSlot(slotCapTopLeft, capUpper, now)
        assignSlot(slotCapBotRight, capLower, now)
        assignSlot(slotPhilTopRight, philUpperNode, now)
        assignSlot(slotPhilBotLeft, philLowerNode, now)

        const topBaseline = Math.max(
          edge + Math.max(slotCapTopLeft.h || 32, slotPhilTopRight.h || 32) + 4,
          Math.min(cy0 - 1.12 * Rg - ringClearGap, orbMinY - ringClearGap),
        )
        const botTopEdge = Math.max(cy0 + 1.12 * Rg + ringClearGap, orbMaxY + ringClearGap)

        PSLOTS.forEach((sl) => {
          const n = sl.node
          if (!n) return
          sl.w = Math.min(colLimit, sl.el.offsetWidth || sl.w)
          sl.h = sl.el.offsetHeight || sl.h || 32
          const ys =
            sl.band < 0
              ? Math.max(edge + sl.h + 4, topBaseline)
              : Math.min(h - bottomReserve, botTopEdge + sl.h + 5)
          const kx = sl.side < 0 ? edge + sl.w + 8 : w - edge - sl.w - 8
          placeSlot(sl, n, kx, ys, w, 6)
        })
      } else {
        PSLOTS.forEach((sl) => releaseSlot(sl, now))
        const [slotCapL, slotCapR, slotPhilTopL, slotPhilBotR] = SLOTS

        // Fixed clean quadrant layout outside outer orbital rings (zero cross-ring or same-side overlaps)
        slotCapL.side = -1
        slotCapR.side = 1
        slotPhilTopL.side = -1
        slotPhilBotR.side = 1

        // Pick philosophy node closest to left/upper vs right/lower cleanly
        const philL = philUpperNode.vx <= philLowerNode.vx ? philUpperNode : philLowerNode
        const philR = philL === philUpperNode ? philLowerNode : philUpperNode

        assignSlot(slotCapL, capLeftNode, now)
        assignSlot(slotCapR, capRightNode, now)
        assignSlot(slotPhilTopL, philL, now)
        assignSlot(slotPhilBotR, philR, now)

        const edge = 10
        const minGapY = 18
        const topClampBase = edge + 38
        const botClampBase = h - 38

        const placeDesktopSide = (topSlot: RuntimeSlot, botSlot: RuntimeSlot, side: -1 | 1) => {
          const nTop = topSlot.node
          const nBot = botSlot.node
          if (!nTop || !nBot) return
          topSlot.w = topSlot.el.offsetWidth || topSlot.w
          topSlot.h = topSlot.el.offsetHeight || topSlot.h || 34
          botSlot.w = botSlot.el.offsetWidth || botSlot.w
          botSlot.h = botSlot.el.offsetHeight || botSlot.h || 34

          const ringAnchor =
            side < 0
              ? Math.max(edge + topSlot.w + 12, Math.min(orbMinX - 12, cx0 - 1.9 * Rg))
              : Math.min(w - edge - topSlot.w - 12, Math.max(orbMaxX + 12, cx0 + 1.9 * Rg))
          const kxTop =
            side < 0
              ? Math.max(edge + topSlot.w + 10, ringAnchor)
              : Math.min(w - edge - topSlot.w - 10, ringAnchor)
          const kxBot =
            side < 0
              ? Math.max(edge + botSlot.w + 10, ringAnchor)
              : Math.min(w - edge - botSlot.w - 10, ringAnchor)

          let ysTop = Math.max(edge + topSlot.h + 6, Math.min(cy0 - 26, cy0 + topSlot.yo * Rg * 1.38))
          let ysBot = Math.min(botClampBase, Math.max(cy0 + 26 + botSlot.h, cy0 + botSlot.yo * Rg * 1.38))

          const topBottom = ysTop - 5
          const botTop = ysBot - 5 - botSlot.h
          if (botTop < topBottom + minGapY) {
            const need = topBottom + minGapY - botTop
            ysTop = Math.max(topClampBase, ysTop - need / 2)
            ysBot = Math.min(botClampBase, ysBot + need / 2)
          }

          placeSlot(topSlot, nTop, kxTop, ysTop, w, 10)
          placeSlot(botSlot, nBot, kxBot, ysBot, w, 10)
        }

        placeDesktopSide(slotPhilTopL, slotCapL, -1)
        placeDesktopSide(slotCapR, slotPhilBotR, 1)
      }

      const hp = (ptr.x * 0.5 + 0.5) * w
      const hq = (-ptr.y * 0.5 + 0.5) * h
      hov = ptr.active ? pickNode(hp, hq, 30) : null
      stage.style.cursor = hov ? 'pointer' : ''

      nodes.forEach((n) => {
        const target = n.slot ? 1 : 0
        n.act += (target - n.act) * 0.12
        const face = smoothstep(-0.1, 0.3, n.f)
        n.dot.material.opacity = n.orbit ? (n.f < 0 ? 0.35 : 1) : (0.55 + 0.45 * n.act) * (0.3 + 0.7 * face)
        const hb = n.orbit ? 0.3 : 0
        n.halo.material.opacity = (hb + (0.95 - hb) * n.act) * smoothstep(-0.05, 0.35, n.f)
        const isHot = n === hov || n === pinned || n === labelHoveredNode
        n.hl += ((isHot ? 1 : 0) - n.hl) * 0.2
        const sc = 0.115 + 0.09 * n.act + 0.1 * n.hl
        n.halo.scale.set(sc, sc, 1)
      })
      renderCard(w, h)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (effectiveReducedRef.current) return
      const rc = rootEl.getBoundingClientRect()
      if (rc.width <= 0 || rc.height <= 0) return
      const nx = ((e.clientX - rc.left) / rc.width) * 2 - 1
      const ny = -(((e.clientY - rc.top) / rc.height) * 2 - 1)
      const moveDist = Math.hypot(nx - ptr.prevX, ny - ptr.prevY)
      ptr.prevX = nx
      ptr.prevY = ny
      ptr.x = nx
      ptr.y = ny
      ptr.speed = Math.min(1, ptr.speed * 0.45 + moveDist * 14)
      ptr.active = true
      if (staticModeRef.current) {
        updateLabels(str, performance.now())
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      if (effectiveReducedRef.current) return
      const rc = rootEl.getBoundingClientRect()
      if (rc.width <= 0 || rc.height <= 0) return
      ptr.x = ((e.clientX - rc.left) / rc.width) * 2 - 1
      ptr.y = -(((e.clientY - rc.top) / rc.height) * 2 - 1)
      ptr.active = true
    }

    const onPointerLeave = () => {
      ptr.active = false
      hov = null
      stage.style.cursor = ''
      if (staticModeRef.current) {
        updateLabels(0, performance.now())
      }
    }

    const onStageClick = (e: MouseEvent) => {
      const rc = rootEl.getBoundingClientRect()
      const hitRadius = rc.width < 560 ? 44 : 34
      const picked = pickNode(e.clientX - rc.left, e.clientY - rc.top, hitRadius)
      pinned = picked && picked !== pinned ? picked : null
      renderCard(rc.width, rc.height)
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && pinned) {
        pinned = null
        renderCard(rootEl.clientWidth || window.innerWidth, rootEl.clientHeight || 420)
      }
    }

    rootEl.addEventListener('pointermove', onPointerMove)
    rootEl.addEventListener('pointerdown', onPointerDown)
    rootEl.addEventListener('pointerleave', onPointerLeave)
    rootEl.addEventListener('pointercancel', onPointerLeave)
    stage.addEventListener('click', onStageClick)
    window.addEventListener('keydown', onKeyDown)

    const resize = () => {
      const w = rootEl.clientWidth || window.innerWidth
      const h = rootEl.clientHeight || 420
      const asp = w / Math.max(h, 1)
      const maxTex = renderer.capabilities.maxTextureSize || 4096
      const clampedDpr = Math.min(getTargetPixelRatio(), Math.max(1, maxTex / Math.max(w, h, 1)))
      activePixelRatio = clampedDpr
      if (renderer.getPixelRatio() !== clampedDpr) {
        renderer.setPixelRatio(clampedDpr)
      }
      renderer.setSize(w, h, false)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = '100%'
      camera.aspect = asp
      // Adapt depth cleanly for both desktop split hero columns (~1.35 aspect) and narrow phone viewports
      const zDesktop = Math.max(10.6, 12.0 / Math.min(asp, 1.38))
      const zMobile = Math.max(11.6, 12.6 / Math.min(Math.max(asp, 0.74), 1.12))
      camera.position.set(0, w < 640 ? 0.0 : 0.04, w < 640 ? zMobile : zDesktop)
      camera.updateProjectionMatrix()
      cacheLabelSizes()
      updateLabels(0, performance.now())
      renderer.render(scene, camera)
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(rootEl)
    window.addEventListener('resize', resize)
    window.visualViewport?.addEventListener('resize', resize)

    // ---- Frame loop ----
    const clock = new THREE.Clock()
    let rafId = 0

    const frame = () => {
      if (disposed) return
      if (Math.abs(getTargetPixelRatio() - activePixelRatio) > 0.01) {
        resize()
      }
      const dt = Math.min(clock.getDelta(), 0.1)
      const t = clock.elapsedTime
      const isStatic = staticModeRef.current

      if (!isStatic) {
        const hoverSlow = pinned ? 0.05 : hov || labelHoveredNode ? 0.15 : 1
        tscale = damp(tscale, hoverSlow, 5, dt)
        const sdt = dt * tscale

        spin += sdt * 0.08
        spinG.rotation.y = spin
        tx = damp(tx, ptr.active ? -ptr.y * 0.14 : 0, 3.2, dt)
        ty = damp(ty, ptr.active ? ptr.x * 0.18 : 0, 3.2, dt)
        tilt.rotation.x = tx
        tilt.rotation.y = ty

        nodes.forEach((n) => {
          if (n.orbit) {
            n.M += sdt * n.n
            placeBody(n)
          }
        })
        ambient.rotation.y += dt * 0.03

        sx = damp(sx, ptr.active ? -ptr.y * 0.06 : 0, 2.4, dt)
        sy = damp(sy, ptr.active ? ptr.x * 0.12 : 0, 2.4, dt)
        sculpt.rotation.y = 0.15 + Math.sin(t * 0.3) * 0.12 + sy
        sculpt.rotation.x = 0.05 + Math.sin(t * 0.24) * 0.03 + sx
        sculpt.position.y = Math.sin(t * 0.65) * 0.012

        // Dynamic metallic shine sweep tracking cursor position and motion speed
        ptr.speed = damp(ptr.speed, 0, 6.5, dt)
        shineX = damp(shineX, ptr.active ? ptr.x * 3.2 : 1.5, 6.0, dt)
        shineY = damp(shineY, ptr.active ? ptr.y * 2.3 + 0.25 : 1.2, 6.0, dt)
        const targetShine = ptr.active ? 3.8 + ptr.speed * 3.4 : 0.7
        shinePower = damp(shinePower, targetShine, 5.5, dt)
        shineLight.position.set(shineX, shineY, 3.7)
        shineLight.intensity = shinePower
        rimGlint.position.set(-shineX * 0.85, -shineY * 0.75, 3.2)
        rimGlint.intensity = 0.35 + (shinePower - 0.7) * 0.28
        edgeMat.opacity = 0.48 + Math.min(0.32, (shinePower - 0.7) * 0.055)

        if (ptr.active) {
          ndc.set(ptr.x, ptr.y)
          ray.setFromCamera(ndc, camera)
          const o = ray.ray.origin
          const d = ray.ray.direction
          const bb = o.dot(d)
          const c = o.dot(o) - R * R
          const disc = bb * bb - c
          const tt = disc >= 0 ? -bb - Math.sqrt(disc) : -bb
          hw.copy(d).multiplyScalar(tt).add(o)
          if (disc < 0) hw.setLength(R)
          spinG.updateWorldMatrix(true, false)
          hit.copy(spinG.worldToLocal(hw))
        }

        str = damp(str, ptr.active ? 1 : 0, 4.5, dt)
        const s = str < 0.002 ? 0 : str
        let maxDisp = 0
        if (s !== 0 || dirty) {
          dirty = s !== 0
          const inv = 1 / (2 * SIG * SIG)
          for (let i = 0; i < N; i++) {
            const bx = base[i * 3]
            const by = base[i * 3 + 1]
            const bz = base[i * 3 + 2]
            const ex = bx - hit.x
            const ey = by - hit.y
            const ez = bz - hit.z
            const w = s === 0 ? 0 : Math.exp(-(ex * ex + ey * ey + ez * ez) * inv) * s
            const lift = 1 + LIFT * w
            cur[i * 3] = bx * lift + ex * SPREAD * w
            cur[i * 3 + 1] = by * lift + ey * SPREAD * w
            cur[i * 3 + 2] = bz * lift + ez * SPREAD * w
            const disp = w * (LIFT * R + SPREAD * SIG)
            if (disp > maxDisp) maxDisp = disp
          }
          syncGlobeBuffers()
        }

        sampleFrames += 1
        if (sampleFrames % 6 === 0 && Math.abs(maxDisp - lastSampled) > 0.015) {
          lastSampled = maxDisp
          rootEl.dataset.globeBulge = maxDisp.toFixed(3)
        }

        updateLabels(s, performance.now())
        renderer.render(scene, camera)
        rafId = window.requestAnimationFrame(frame)
      } else {
        clock.stop()
        rafId = 0
      }
    }

    const startOrStopLoop = () => {
      if (disposed) return
      if (!staticModeRef.current && !rafId) {
        clock.start()
        rafId = window.requestAnimationFrame(frame)
      } else if (staticModeRef.current) {
        clock.stop()
        updateLabels(0, performance.now())
        renderer.render(scene, camera)
      }
    }

    ;(rootEl as HTMLDivElement & { __syncLoop?: () => void }).__syncLoop = startOrStopLoop

    resize()
    rootEl.dataset.sculptureReady = '1'
    startOrStopLoop()

    return () => {
      disposed = true
      if (rafId) window.cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      window.removeEventListener('resize', resize)
      window.visualViewport?.removeEventListener('resize', resize)
      rootEl.removeEventListener('pointermove', onPointerMove)
      rootEl.removeEventListener('pointerdown', onPointerDown)
      rootEl.removeEventListener('pointerleave', onPointerLeave)
      rootEl.removeEventListener('pointercancel', onPointerLeave)
      stage.removeEventListener('click', onStageClick)
      window.removeEventListener('keydown', onKeyDown)
      leadersEl.innerHTML = ''
      labelsEl.innerHTML = ''

      silverGeo.dispose()
      cobaltGeo.dispose()
      lineGeo.dispose()
      silverPointsMat.dispose()
      cobaltPointsMat.dispose()
      linesMat.dispose()
      ringGeos.forEach((g) => g.dispose())
      ringMats.forEach((m) => m.dispose())
      dotGeos.forEach((g) => g.dispose())
      dotMats.forEach((m) => m.dispose())
      haloMats.forEach((m) => m.dispose())
      haloTex.dispose()
      ambientGeo.dispose()
      ambientMat.dispose()
      upperGeo.dispose()
      lowerGeo.dispose()
      lowerEdgesGeo.dispose()
      brushedMap.dispose()
      upperFaceMat.dispose()
      upperBevelMat.dispose()
      lowerFaceMat.dispose()
      lowerBevelMat.dispose()
      edgeMat.dispose()
      envTex.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === stage) {
        stage.removeChild(renderer.domElement)
      }
    }
  }, [])

  useLayoutEffect(() => {
    const cardEl = cardElRef.current
    const rootEl = rootRef.current
    if (!cardEl || !rootEl || !cardSnapshot || cardSnapshot.mobileDock) return
    const stageW = rootEl.clientWidth || 700
    const stageH = rootEl.clientHeight || 420
    const cw = cardEl.offsetWidth || 280
    const ch = cardEl.offsetHeight || 200
    const cx = Math.min(Math.max(10, cardSnapshot.x), Math.max(10, stageW - 10 - cw))
    const cy = Math.min(Math.max(10, cardSnapshot.y), Math.max(10, stageH - 42 - ch))
    cardEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`
  }, [cardSnapshot])

  useEffect(() => {
    const rootEl = rootRef.current as (HTMLDivElement & { __syncLoop?: () => void }) | null
    rootEl?.__syncLoop?.()
  }, [staticMode])

  const handleCardAction = useCallback(() => {
    if (!cardSnapshot) return
    dismissPinFnRef.current?.()
    if (cardSnapshot.isPrinciple) {
      scrollToSection('#principles', effectiveReduced)
      return
    }
    const idx = capabilitySeeds.findIndex((item) => item.id === cardSnapshot.id)
    if (idx >= 0) onSelectCapability?.(idx)
    navigate(localizePath(`/services/${cardSnapshot.id}`))
  }, [cardSnapshot, capabilitySeeds, effectiveReduced, localizePath, navigate, onSelectCapability])

  const captionText =
    ui.hero.sculptureCaption ||
    `${services.length} ${ui.nav.capabilities} · ${principles.length} ${ui.subnav.items.philosophy}`

  if (webglFailed) {
    return <StaticEmblemFallback />
  }

  return (
    <div
      ref={rootRef}
      className="hero-scene hero-sculpt-wrap"
      data-globe-bulge="0"
      role="region"
      aria-label="Interactive 3D Zentaro Technologies sculpture surrounded by capability and principle orbits"
    >
      <div ref={stageRef} className="hero-sculpt-stage" />
      <svg ref={leadersRef} className="hero-sculpt-leaders" aria-hidden="true" />
      <div ref={labelsRef} className="hero-sculpt-labels" />

      <div
        ref={cardElRef}
        className={[
          'hero-sculpt-card',
          cardSnapshot ? 'visible' : '',
          cardSnapshot?.pinned ? 'pinned' : '',
          cardSnapshot?.mobileDock ? 'mobile-dock' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        style={
          cardSnapshot && !cardSnapshot.mobileDock
            ? { transform: `translate3d(${cardSnapshot.x.toFixed(1)}px, ${cardSnapshot.y.toFixed(1)}px, 0)` }
            : undefined
        }
        role="status"
        aria-live="polite"
      >
        {cardSnapshot && (
          <>
            <div className="hero-sculpt-card-head">
              <span className="k">{cardSnapshot.kicker}</span>
              {cardSnapshot.pinned && (
                <button
                  type="button"
                  className="hero-sculpt-card-close"
                  aria-label={ui.common.close}
                  onClick={() => dismissPinFnRef.current?.()}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
            {cardSnapshot.japaneseLabel && (
              <div className="hero-sculpt-card-tag">{cardSnapshot.japaneseLabel}</div>
            )}
            <div className="t">{cardSnapshot.title}</div>
            <p className="d">{cardSnapshot.description}</p>
            {cardSnapshot.pinned && (
              <button type="button" className="hero-sculpt-card-cta" onClick={handleCardAction}>
                <span>
                  {cardSnapshot.isPrinciple ? copySeed.explorePhilosophyLabel : copySeed.exploreCapabilityLabel}
                </span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </div>

      <p className="hero-sculpt-cap">{captionText}</p>
    </div>
  )
}
