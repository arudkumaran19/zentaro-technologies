import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { ServiceCapability } from '../../data/zentaroData'

interface FlowNodeData extends Record<string, unknown> {
  layer: string
  label: string
  sublabel: string
  detail: string
  io: string
  tone: 'obsidian' | 'cobalt' | 'champagne' | 'mist'
  selected: boolean
}

function ArchFlowNode({ data }: NodeProps<Node<FlowNodeData>>) {
  return (
    <div className={`rf-arch-node tone-${data.tone} ${data.selected ? 'is-selected' : ''}`}>
      <Handle type="target" position={Position.Left} className="rf-handle" />
      <span className="rf-node-layer">{data.layer}</span>
      <strong className="rf-node-title">{data.label}</strong>
      <small className="rf-node-sub">{data.sublabel}</small>
      <Handle type="source" position={Position.Right} className="rf-handle" />
    </div>
  )
}

const nodeTypes = { archNode: ArchFlowNode }

interface FlowBlueprint {
  title: string
  subtitle: string
  nodes: Array<{
    id: string
    x: number
    y: number
    layer: string
    label: string
    sublabel: string
    detail: string
    io: string
    tone: 'obsidian' | 'cobalt' | 'champagne' | 'mist'
  }>
  edges: Array<{ id: string; source: string; target: string; animated?: boolean; label?: string }>
}

const FLOW_BLUEPRINTS: Record<ServiceCapability['diagramKind'], FlowBlueprint> = {
  ai: {
    title: 'ENTERPRISE AI · RETRIEVAL-GROUNDED & HUMAN-GOVERNED PIPELINE',
    subtitle: 'Click any component node to inspect boundary contracts and verification guards.',
    nodes: [
      {
        id: 'sources',
        x: 20,
        y: 30,
        layer: '01 INGESTION',
        label: 'Verified Knowledge',
        sublabel: 'Docs · Runbooks · DB',
        detail: 'Access-controlled internal documents chunked with source identifiers and metadata.',
        io: 'Raw repositories -> Permission-tagged chunks',
        tone: 'mist',
      },
      {
        id: 'policy',
        x: 20,
        y: 165,
        layer: '01 POLICY',
        label: 'Guardrails & PII',
        sublabel: 'Scope & Role Filter',
        detail: 'Boundary validation ensuring sensitive attributes are masked before inference.',
        io: 'User prompt -> Policy-checked query',
        tone: 'champagne',
      },
      {
        id: 'retrieval',
        x: 235,
        y: 95,
        layer: '02 SYNTHESIS',
        label: 'Hybrid Index & LLM',
        sublabel: 'Citation-Locked',
        detail: 'Combines lexical and vector search so every draft cites verifiable internal records.',
        io: 'Scoped query -> Grounded draft + citations',
        tone: 'cobalt',
      },
      {
        id: 'review',
        x: 455,
        y: 95,
        layer: '03 GOVERNANCE',
        label: 'Human Review Gate',
        sublabel: 'Approve · Escalate',
        detail: 'Operators verify citations and sign off on consequential workflow outputs.',
        io: 'Cited draft -> Approved action',
        tone: 'champagne',
      },
      {
        id: 'audit',
        x: 665,
        y: 95,
        layer: '04 AUDIT',
        label: 'System Action & Log',
        sublabel: 'Traceable Record',
        detail: 'Immutable log links source citations, reviewer identity, and downstream state.',
        io: 'Approved action -> Audited record',
        tone: 'obsidian',
      },
    ],
    edges: [
      { id: 'e1', source: 'sources', target: 'retrieval', animated: true },
      { id: 'e2', source: 'policy', target: 'retrieval', animated: true },
      { id: 'e3', source: 'retrieval', target: 'review', animated: true, label: 'Citations' },
      { id: 'e4', source: 'review', target: 'audit', label: 'Signed' },
    ],
  },
  software: {
    title: 'SOFTWARE ENGINEERING · MODULAR DOMAIN & API PLATFORM',
    subtitle: 'Clean boundaries separating user surfaces, domain rules, and resilient integrations.',
    nodes: [
      {
        id: 'clients',
        x: 20,
        y: 95,
        layer: '01 SURFACES',
        label: 'Web & Mobile UI',
        sublabel: 'React · TypeScript · Flutter',
        detail: 'Responsive client applications consuming typed API contracts with accessible validation.',
        io: 'User action -> Authenticated HTTPS',
        tone: 'mist',
      },
      {
        id: 'gateway',
        x: 225,
        y: 95,
        layer: '02 EDGE',
        label: 'API Gateway & Auth',
        sublabel: 'Schema & Rate Limits',
        detail: 'Central request validation, session verification, and rate-limiting before domain logic.',
        io: 'HTTP payload -> Verified command',
        tone: 'cobalt',
      },
      {
        id: 'domain',
        x: 435,
        y: 30,
        layer: '03 CORE',
        label: 'Domain Services',
        sublabel: 'Node / ASP.NET Core',
        detail: 'Business rules isolated from transport and external vendor formats for clean testing.',
        io: 'Command -> Validated state event',
        tone: 'obsidian',
      },
      {
        id: 'adapters',
        x: 435,
        y: 165,
        layer: '03 ADAPTERS',
        label: 'System Integrations',
        sublabel: 'REST · Webhooks · ERP',
        detail: 'Retry-safe adapters connecting external payment, messaging, or ERP tools.',
        io: 'Domain event -> Idempotent sync',
        tone: 'champagne',
      },
      {
        id: 'store',
        x: 650,
        y: 95,
        layer: '04 DATA',
        label: 'Relational Store',
        sublabel: 'PostgreSQL · Migrations',
        detail: 'Transactional persistence with foreign-key integrity and automated test coverage.',
        io: 'Write transaction -> Durable state',
        tone: 'mist',
      },
    ],
    edges: [
      { id: 's1', source: 'clients', target: 'gateway', animated: true },
      { id: 's2', source: 'gateway', target: 'domain', animated: true },
      { id: 's3', source: 'gateway', target: 'adapters' },
      { id: 's4', source: 'domain', target: 'store', animated: true },
      { id: 's5', source: 'adapters', target: 'store' },
    ],
  },
  data: {
    title: 'DATA & ANALYTICS · LINEAGE-BACKED ETL & DECISION VIEWS',
    subtitle: 'Structured preparation transforming fragmented operational records into governed KPIs.',
    nodes: [
      {
        id: 'ops',
        x: 20,
        y: 30,
        layer: '01 SOURCE',
        label: 'Operational DBs',
        sublabel: 'PostgreSQL · MongoDB',
        detail: 'Transactional application records extracted on scheduled or change-capture intervals.',
        io: 'App records -> Raw extracts',
        tone: 'mist',
      },
      {
        id: 'feeds',
        x: 20,
        y: 165,
        layer: '01 SOURCE',
        label: 'Partner Feeds',
        sublabel: 'CSV · APIs · Sheets',
        detail: 'External spreadsheets and feeds validated against strict column contracts.',
        io: 'Vendor feeds -> Schema-checked rows',
        tone: 'mist',
      },
      {
        id: 'etl',
        x: 235,
        y: 95,
        layer: '02 CURATION',
        label: 'ETL & Lineage Layer',
        sublabel: 'Dedupe · Validate · Join',
        detail: 'Cleans identifiers and preserves row-level lineage back to origin systems.',
        io: 'Raw extracts -> Curated entities',
        tone: 'cobalt',
      },
      {
        id: 'mart',
        x: 450,
        y: 95,
        layer: '03 MODELLING',
        label: 'Semantic Metrics',
        sublabel: 'Governed KPI Definitions',
        detail: 'Single-source metric definitions preventing conflicting spreadsheet numbers across teams.',
        io: 'Curated entities -> Shared KPIs',
        tone: 'obsidian',
      },
      {
        id: 'bi',
        x: 660,
        y: 95,
        layer: '04 DECISION',
        label: 'Power BI & Queues',
        sublabel: 'Drill-Down Insight',
        detail: 'Role-scoped dashboards linking headline trends to underlying exception queues.',
        io: 'Shared KPIs -> Actionable views',
        tone: 'champagne',
      },
    ],
    edges: [
      { id: 'd1', source: 'ops', target: 'etl', animated: true },
      { id: 'd2', source: 'feeds', target: 'etl' },
      { id: 'd3', source: 'etl', target: 'mart', animated: true },
      { id: 'd4', source: 'mart', target: 'bi', animated: true },
    ],
  },
  security: {
    title: 'CYBERSECURITY · DEFENSE-IN-DEPTH APPLICATION BOUNDARIES',
    subtitle: 'Layered identity, input sanitisation, least-privilege access, and audit controls.',
    nodes: [
      {
        id: 'identity',
        x: 20,
        y: 95,
        layer: '01 PERIMETER',
        label: 'Identity & Session',
        sublabel: 'HttpOnly · Rate Limit',
        detail: 'Scrypt-hashed credentials, signed HttpOnly cookies, and rate limiting at login.',
        io: 'Credentials -> Verified session',
        tone: 'cobalt',
      },
      {
        id: 'sanitise',
        x: 235,
        y: 95,
        layer: '02 INPUTS',
        label: 'Schema & Sanitiser',
        sublabel: 'Zod · XSS · Magic Bytes',
        detail: 'Strict payload schemas, server HTML sanitisation, and binary upload header checks.',
        io: 'Untrusted input -> Safe data',
        tone: 'champagne',
      },
      {
        id: 'rbac',
        x: 450,
        y: 30,
        layer: '03 ACCESS',
        label: 'Role Enforcement',
        sublabel: 'Least Privilege',
        detail: 'Middleware isolates admin routes and draft records from unauthenticated requests.',
        io: 'Session claim -> Authorised route',
        tone: 'obsidian',
      },
      {
        id: 'vault',
        x: 450,
        y: 165,
        layer: '03 SECRETS',
        label: 'Secrets Isolation',
        sublabel: 'Env-Only · Zero Client Keys',
        detail: 'Signing keys and database credentials remain strictly server-side.',
        io: 'Server env -> Isolated runtime',
        tone: 'mist',
      },
      {
        id: 'audit',
        x: 660,
        y: 95,
        layer: '04 GOVERNANCE',
        label: 'Audit & Revisions',
        sublabel: 'Traceable History',
        detail: 'Mutations maintain revision records paired with defensive HTTP security headers.',
        io: 'Mutation -> Revision entry',
        tone: 'cobalt',
      },
    ],
    edges: [
      { id: 'sec1', source: 'identity', target: 'sanitise', animated: true },
      { id: 'sec2', source: 'sanitise', target: 'rbac', animated: true },
      { id: 'sec3', source: 'sanitise', target: 'vault' },
      { id: 'sec4', source: 'rbac', target: 'audit', animated: true },
      { id: 'sec5', source: 'vault', target: 'audit' },
    ],
  },
  cloud: {
    title: 'CLOUD & DEVOPS · REPEATABLE CONTAINER DELIVERY PIPELINE',
    subtitle: 'Deterministic verification, container packaging, staged rollout, and telemetry.',
    nodes: [
      {
        id: 'ci',
        x: 20,
        y: 95,
        layer: '01 VERIFY',
        label: 'CI Quality Gates',
        sublabel: 'Types · Lint · API Tests',
        detail: 'Every commit runs automated TypeScript checks, API integration tests, and builds.',
        io: 'Git push -> Verified source',
        tone: 'mist',
      },
      {
        id: 'container',
        x: 235,
        y: 95,
        layer: '02 PACKAGE',
        label: 'Immutable Container',
        sublabel: 'Docker · Reproducible',
        detail: 'Deterministic build artefacts eliminate configuration drift across environments.',
        io: 'Verified source -> Signed image',
        tone: 'cobalt',
      },
      {
        id: 'deploy',
        x: 450,
        y: 95,
        layer: '03 RELEASE',
        label: 'Staged Rollout',
        sublabel: 'Health Probes · Rollback',
        detail: 'Zero-downtime deployment gated on readiness checks with rapid rollback.',
        io: 'Signed image -> Live service',
        tone: 'obsidian',
      },
      {
        id: 'observe',
        x: 660,
        y: 95,
        layer: '04 OPERATE',
        label: 'Runtime Telemetry',
        sublabel: 'Logs · Metrics · Alerts',
        detail: 'Structured application logs and latency tracking surface regressions early.',
        io: 'Service signals -> Operational health',
        tone: 'champagne',
      },
    ],
    edges: [
      { id: 'c1', source: 'ci', target: 'container', animated: true },
      { id: 'c2', source: 'container', target: 'deploy', animated: true },
      { id: 'c3', source: 'deploy', target: 'observe', animated: true },
    ],
  },
  growth: {
    title: 'DIGITAL GROWTH · DISCOVERABILITY & CONVERSION TELEMETRY',
    subtitle: 'Connecting semantic structure, technical SEO, and measurable user journeys.',
    nodes: [
      {
        id: 'taxonomy',
        x: 20,
        y: 95,
        layer: '01 STRUCTURE',
        label: 'Semantic Content',
        sublabel: 'Headings · Meta · URLs',
        detail: 'Clean URL hierarchies, descriptive metadata, and fast page loads for indexing.',
        io: 'Editorial CMS -> Indexable pages',
        tone: 'mist',
      },
      {
        id: 'journey',
        x: 235,
        y: 95,
        layer: '02 EXPERIENCE',
        label: 'Focused User Paths',
        sublabel: 'Clarity · Speed · A11y',
        detail: 'Clear calls to action, responsive layouts, and accessible enquiry workflows.',
        io: 'Visitor intent -> Qualified enquiry',
        tone: 'cobalt',
      },
      {
        id: 'measure',
        x: 450,
        y: 95,
        layer: '03 EVALUATION',
        label: 'Funnel Diagnostics',
        sublabel: 'Engagement Signals',
        detail: 'Evaluate which topics and capability pages drive meaningful conversations.',
        io: 'Page telemetry -> Priorities',
        tone: 'champagne',
      },
      {
        id: 'iterate',
        x: 660,
        y: 95,
        layer: '04 REFINE',
        label: 'Editorial Iteration',
        sublabel: 'CMS Publishing Loop',
        detail: 'Continuously refine articles and landing copy through the Insights CMS.',
        io: 'Priorities -> Updated pages',
        tone: 'obsidian',
      },
    ],
    edges: [
      { id: 'g1', source: 'taxonomy', target: 'journey', animated: true },
      { id: 'g2', source: 'journey', target: 'measure', animated: true },
      { id: 'g3', source: 'measure', target: 'iterate' },
    ],
  },
  consulting: {
    title: 'DESIGN & CONSULTING · DISCOVERY TO DELIVERY ROADMAP',
    subtitle: 'Aligning stakeholders, real workflows, and constraints before heavy engineering.',
    nodes: [
      {
        id: 'discover',
        x: 20,
        y: 95,
        layer: '01 DISCOVER',
        label: 'Workflow Mapping',
        sublabel: 'Bottlenecks · Users',
        detail: 'Interview operators and map existing workflows to isolate root bottlenecks.',
        io: 'Business goal -> Problem frame',
        tone: 'mist',
      },
      {
        id: 'define',
        x: 235,
        y: 95,
        layer: '02 DEFINE',
        label: 'Interface Prototypes',
        sublabel: 'Flows · Scope · Tradeoffs',
        detail: 'Validate information hierarchy and edge cases before full-scale implementation.',
        io: 'Problem frame -> Validated scope',
        tone: 'cobalt',
      },
      {
        id: 'blueprint',
        x: 450,
        y: 95,
        layer: '03 ARCHITECT',
        label: 'Technical Blueprint',
        sublabel: 'Stack · Security · Risk',
        detail: 'Select maintainable technologies, integration boundaries, and phased milestones.',
        io: 'Validated scope -> Phased roadmap',
        tone: 'champagne',
      },
      {
        id: 'deliver',
        x: 660,
        y: 95,
        layer: '04 EXECUTE',
        label: 'Iterative Build',
        sublabel: 'Measurable Releases',
        detail: 'Ship working slices early so stakeholders validate value under real conditions.',
        io: 'Phased roadmap -> Live product',
        tone: 'obsidian',
      },
    ],
    edges: [
      { id: 'dc1', source: 'discover', target: 'define', animated: true },
      { id: 'dc2', source: 'define', target: 'blueprint', animated: true },
      { id: 'dc3', source: 'blueprint', target: 'deliver', animated: true },
    ],
  },
}

function FlowAutoFit({
  kind,
  shellRef,
}: {
  kind: string
  shellRef: React.RefObject<HTMLDivElement | null>
}) {
  const { fitView } = useReactFlow()

  useEffect(() => {
    const el = shellRef.current
    if (!el) return
    const runFit = () => {
      window.requestAnimationFrame(() => {
        void fitView({ padding: 0.14, minZoom: 0.25, maxZoom: 1.05, duration: 0 })
      })
    }
    runFit()
    const timer = window.setTimeout(runFit, 160)
    const ro = new ResizeObserver(runFit)
    ro.observe(el)
    return () => {
      window.clearTimeout(timer)
      ro.disconnect()
    }
  }, [kind, fitView, shellRef])

  return null
}

export default function EnterpriseFlowDiagram({ kind }: { kind: ServiceCapability['diagramKind'] }) {
  const blueprint = FLOW_BLUEPRINTS[kind]
  const [selectedId, setSelectedId] = useState(blueprint.nodes[0].id)
  const shellRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setSelectedId(FLOW_BLUEPRINTS[kind].nodes[0].id)
  }, [kind])

  const rfNodes = useMemo<Node<FlowNodeData>[]>(
    () =>
      blueprint.nodes.map((n) => ({
        id: n.id,
        type: 'archNode',
        position: { x: n.x, y: n.y },
        data: {
          layer: n.layer,
          label: n.label,
          sublabel: n.sublabel,
          detail: n.detail,
          io: n.io,
          tone: n.tone,
          selected: n.id === selectedId,
        },
        draggable: false,
        selectable: true,
      })),
    [blueprint, selectedId],
  )

  const rfEdges = useMemo<Edge[]>(
    () =>
      blueprint.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        animated: Boolean(e.animated),
        label: e.label,
        type: 'smoothstep',
        style: {
          stroke: e.animated ? '#7292FF' : '#9299B0',
          strokeWidth: e.animated ? 2.1 : 1.5,
        },
        labelStyle: {
          fill: '#F3A659',
          fontFamily: 'IBM Plex Mono, monospace',
          fontSize: 10,
          fontWeight: 500,
        },
        labelBgStyle: {
          fill: '#0B0D1B',
          fillOpacity: 0.94,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: e.animated ? '#7292FF' : '#9299B0',
          width: 16,
          height: 16,
        },
      })),
    [blueprint],
  )

  const activeNode = blueprint.nodes.find((n) => n.id === selectedId) ?? blueprint.nodes[0]

  return (
    <div className="arch-diagram-panel">
      <div className="arch-diagram-head">
        <span className="arch-diagram-kicker">{blueprint.title}</span>
        <small>{blueprint.subtitle}</small>
      </div>

      <div className="rf-canvas-shell" ref={shellRef} role="region" aria-label={blueprint.title}>
        <ReactFlow
          key={kind}
          nodes={rfNodes}
          edges={rfEdges}
          nodeTypes={nodeTypes}
          fitView
          minZoom={0.25}
          maxZoom={1.2}
          fitViewOptions={{ padding: 0.14 }}
          panOnScroll={false}
          zoomOnScroll={false}
          preventScrolling={false}
          nodesConnectable={false}
          onNodeClick={(_event, node) => setSelectedId(node.id)}
          proOptions={{ hideAttribution: true }}
        >
          <FlowAutoFit kind={kind} shellRef={shellRef} />
          <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="rgba(200, 206, 216, 0.16)" />
          <Controls showInteractive={false} position="bottom-right" />
        </ReactFlow>
      </div>

      <div className="arch-inspector">
        <div className="arch-inspector-top">
          <span className="mono-badge">{activeNode.layer}</span>
          <strong>{activeNode.label}</strong>
          <span className="arch-io">{activeNode.io}</span>
        </div>
        <p>{activeNode.detail}</p>
      </div>
    </div>
  )
}
