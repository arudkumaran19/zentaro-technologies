import { useEffect, useState } from 'react'
import type { ServiceCapability } from '../../data/zentaroData'

interface ArchNode {
  id: string
  layer: string
  label: string
  sublabel: string
  detail: string
  io: string
  x: number
  y: number
  w: number
  h: number
  tone: 'graphite' | 'teal' | 'bronze' | 'sage'
}

interface ArchEdge {
  d: string
  accent?: boolean
}

interface ArchSpec {
  title: string
  subtitle: string
  nodes: ArchNode[]
  edges: ArchEdge[]
}

const ARCH_SPECS: Record<ServiceCapability['diagramKind'], ArchSpec> = {
  ai: {
    title: 'ARCHITECTURE · RETRIEVAL-GROUNDED & HUMAN-GOVERNED AI',
    subtitle: 'Click any architectural stage to inspect data boundaries and verification controls.',
    edges: [
      { d: 'M148 92 H188' },
      { d: 'M148 164 H188' },
      { d: 'M148 236 H188' },
      { d: 'M324 128 H366', accent: true },
      { d: 'M324 202 H366', accent: true },
      { d: 'M502 164 H540', accent: true },
    ],
    nodes: [
      {
        id: 'sources',
        layer: '01 INGESTION',
        label: 'Verified Knowledge',
        sublabel: 'Docs · Runbooks · DB',
        detail: 'Access-controlled internal documents chunked with source identifiers and metadata.',
        io: 'In: Raw repositories -> Out: Permission-tagged chunks',
        x: 24,
        y: 66,
        w: 124,
        h: 52,
        tone: 'sage',
      },
      {
        id: 'context',
        layer: '01 CONTEXT',
        label: 'Operational State',
        sublabel: 'Workflow & User Role',
        detail: 'Current ticket, role permissions, and session state passed alongside the user query.',
        io: 'In: Session claim -> Out: Scoped filter policy',
        x: 24,
        y: 138,
        w: 124,
        h: 52,
        tone: 'sage',
      },
      {
        id: 'guard',
        layer: '01 POLICY',
        label: 'Prompt Guardrails',
        sublabel: 'PII & Scope Rules',
        detail: 'Boundary validation ensuring sensitive attributes are masked before external model calls.',
        io: 'In: User prompt -> Out: Policy-checked query',
        x: 24,
        y: 210,
        w: 124,
        h: 52,
        tone: 'bronze',
      },
      {
        id: 'retrieval',
        layer: '02 RETRIEVAL',
        label: 'Hybrid Index & LLM',
        sublabel: 'Citation-Locked',
        detail: 'Combines lexical and semantic retrieval so generated responses cite verifiable records.',
        io: 'In: Scoped query -> Out: Draft + source citations',
        x: 188,
        y: 100,
        w: 136,
        h: 128,
        tone: 'teal',
      },
      {
        id: 'review',
        layer: '03 GOVERNANCE',
        label: 'Human Review Gate',
        sublabel: 'Approve · Escalate',
        detail: 'Operators inspect citations and approve or revise consequential workflow outputs.',
        io: 'In: Cited draft -> Out: Signed decision',
        x: 366,
        y: 100,
        w: 136,
        h: 128,
        tone: 'bronze',
      },
      {
        id: 'audit',
        layer: '04 AUDIT',
        label: 'System Action & Log',
        sublabel: 'Traceable Record',
        detail: 'Immutable audit entry links input sources, reviewer identity, and final downstream state.',
        io: 'In: Signed decision -> Out: Audited state change',
        x: 540,
        y: 128,
        w: 136,
        h: 72,
        tone: 'graphite',
      },
    ],
  },
  software: {
    title: 'ARCHITECTURE · MODULAR DOMAIN & API PLATFORM',
    subtitle: 'Layered application structure separating experience, domain contracts, and persistence.',
    edges: [
      { d: 'M162 164 H202', accent: true },
      { d: 'M346 116 H386', accent: true },
      { d: 'M346 212 H386' },
      { d: 'M528 116 H564' },
      { d: 'M528 212 H564', accent: true },
    ],
    nodes: [
      {
        id: 'clients',
        layer: '01 SURFACES',
        label: 'Web & Mobile UI',
        sublabel: 'React · TypeScript · Flutter',
        detail: 'Responsive client applications consuming typed API contracts with accessible validation.',
        io: 'In: User actions -> Out: Authenticated HTTPS requests',
        x: 24,
        y: 112,
        w: 138,
        h: 104,
        tone: 'sage',
      },
      {
        id: 'gateway',
        layer: '02 EDGE',
        label: 'API Gateway & Auth',
        sublabel: 'Schema & Rate Limits',
        detail: 'Central request validation, session verification, and rate-limiting before domain logic.',
        io: 'In: HTTP payload -> Out: Verified domain command',
        x: 202,
        y: 112,
        w: 144,
        h: 104,
        tone: 'teal',
      },
      {
        id: 'domain',
        layer: '03 CORE',
        label: 'Domain Services',
        sublabel: 'Node / ASP.NET Core',
        detail: 'Business rules isolated from transport and third-party vendor formats for clean testing.',
        io: 'In: Domain command -> Out: Validated state event',
        x: 386,
        y: 78,
        w: 142,
        h: 76,
        tone: 'graphite',
      },
      {
        id: 'integrations',
        layer: '03 ADAPTERS',
        label: 'System Integrations',
        sublabel: 'REST · Webhooks · ERP',
        detail: 'Resilient retry-safe adapters connecting external payment, messaging, or ERP tools.',
        io: 'In: Domain event -> Out: Idempotent sync',
        x: 386,
        y: 174,
        w: 142,
        h: 76,
        tone: 'bronze',
      },
      {
        id: 'store',
        layer: '04 DATA',
        label: 'Relational Store',
        sublabel: 'PostgreSQL / SQLite',
        detail: 'Transactional persistence with foreign-key integrity and versioned schema migrations.',
        io: 'In: Write transaction -> Out: Durable state',
        x: 564,
        y: 78,
        w: 114,
        h: 76,
        tone: 'sage',
      },
      {
        id: 'tests',
        layer: '04 QUALITY',
        label: 'Automated Tests',
        sublabel: 'Types · API · UI',
        detail: 'Continuous contract and integration checks verifying behaviour before release.',
        io: 'In: Pull request -> Out: Verified build',
        x: 564,
        y: 174,
        w: 114,
        h: 76,
        tone: 'teal',
      },
    ],
  },
  data: {
    title: 'ARCHITECTURE · MEDALLION ETL & DECISION ANALYTICS',
    subtitle: 'Traceable preparation pipeline transforming raw operational feeds into governed metrics.',
    edges: [
      { d: 'M148 100 H190' },
      { d: 'M148 224 H190' },
      { d: 'M334 162 H376', accent: true },
      { d: 'M518 118 H558', accent: true },
      { d: 'M518 206 H558' },
    ],
    nodes: [
      {
        id: 'ops-db',
        layer: '01 SOURCE',
        label: 'Operational DBs',
        sublabel: 'PostgreSQL · MongoDB',
        detail: 'Transactional application records extracted on scheduled or change-capture intervals.',
        io: 'In: App transactions -> Out: Raw snapshots',
        x: 24,
        y: 68,
        w: 124,
        h: 64,
        tone: 'sage',
      },
      {
        id: 'files',
        layer: '01 SOURCE',
        label: 'External Feeds',
        sublabel: 'CSV · APIs · Sheets',
        detail: 'Partner exports and legacy spreadsheets normalised against strict column contracts.',
        io: 'In: Vendor feeds -> Out: Schema-checked rows',
        x: 24,
        y: 192,
        w: 124,
        h: 64,
        tone: 'sage',
      },
      {
        id: 'etl',
        layer: '02 CURATION',
        label: 'ETL & Lineage Layer',
        sublabel: 'Dedupe · Validate · Join',
        detail: 'Cleans identifiers, resolves missing values, and preserves row-level source lineage.',
        io: 'In: Raw extracts -> Out: Curated entities',
        x: 190,
        y: 102,
        w: 144,
        h: 120,
        tone: 'teal',
      },
      {
        id: 'mart',
        layer: '03 MODELLING',
        label: 'Semantic Metrics',
        sublabel: 'Shared KPI Definitions',
        detail: 'Single-source metric definitions preventing conflicting spreadsheet numbers across teams.',
        io: 'In: Curated entities -> Out: Governed metrics',
        x: 376,
        y: 102,
        w: 142,
        h: 120,
        tone: 'graphite',
      },
      {
        id: 'bi',
        layer: '04 DECISION',
        label: 'Power BI & Views',
        sublabel: 'Drill-Down Dashboards',
        detail: 'Role-scoped dashboards linking headline trends directly to underlying operational records.',
        io: 'In: Governed metrics -> Out: Actionable insight',
        x: 558,
        y: 82,
        w: 120,
        h: 72,
        tone: 'bronze',
      },
      {
        id: 'alerts',
        layer: '04 EXCEPTIONS',
        label: 'Anomaly Queue',
        sublabel: 'Threshold Flags',
        detail: 'Surfaces overdue items and variance thresholds for immediate operator follow-up.',
        io: 'In: Metric variance -> Out: Triage task',
        x: 558,
        y: 170,
        w: 120,
        h: 72,
        tone: 'teal',
      },
    ],
  },
  security: {
    title: 'ARCHITECTURE · SECURITY-MINDED APPLICATION BOUNDARIES',
    subtitle: 'Layered controls protecting identity, transport, content, and stored operational data.',
    edges: [
      { d: 'M152 162 H194', accent: true },
      { d: 'M338 116 H380', accent: true },
      { d: 'M338 208 H380' },
      { d: 'M524 162 H562', accent: true },
    ],
    nodes: [
      {
        id: 'identity',
        layer: '01 PERIMETER',
        label: 'Identity & Session',
        sublabel: 'HttpOnly · Rate Limit',
        detail: 'Hashed credentials, signed HttpOnly cookies, and brute-force throttling at login.',
        io: 'In: Credentials -> Out: Verified session claim',
        x: 24,
        y: 110,
        w: 128,
        h: 104,
        tone: 'teal',
      },
      {
        id: 'validation',
        layer: '02 INPUTS',
        label: 'Schema & Sanitiser',
        sublabel: 'Zod · XSS Strip · MIME',
        detail: 'Strict payload validation, server-side HTML sanitisation, and binary magic-byte upload checks.',
        io: 'In: Untrusted input -> Out: Safe typed data',
        x: 194,
        y: 110,
        w: 144,
        h: 104,
        tone: 'bronze',
      },
      {
        id: 'rbac',
        layer: '03 ACCESS',
        label: 'Role Enforcement',
        sublabel: 'Least Privilege',
        detail: 'Server middleware isolates administrative endpoints and draft content from public routes.',
        io: 'In: Session claim -> Out: Authorised handler',
        x: 380,
        y: 78,
        w: 144,
        h: 76,
        tone: 'graphite',
      },
      {
        id: 'secrets',
        layer: '03 CONFIG',
        label: 'Secrets Hygiene',
        sublabel: 'Env-Only · Zero Client Keys',
        detail: 'Private tokens, signing keys, and DB paths remain strictly server-side in environment config.',
        io: 'In: Server env -> Out: Isolated runtime',
        x: 380,
        y: 170,
        w: 144,
        h: 76,
        tone: 'sage',
      },
      {
        id: 'audit-sec',
        layer: '04 GOVERNANCE',
        label: 'Audit & Revisions',
        sublabel: 'Traceable Changes',
        detail: 'Content edits, logins, and state transitions maintain clear revision logs and security headers.',
        io: 'In: Mutation event -> Out: Revision history',
        x: 562,
        y: 110,
        w: 116,
        h: 104,
        tone: 'teal',
      },
    ],
  },
  cloud: {
    title: 'ARCHITECTURE · REPEATABLE CONTAINER DELIVERY PIPELINE',
    subtitle: 'Automated build, verification, and runtime observability stages from commit to production.',
    edges: [
      { d: 'M144 162 H182', accent: true },
      { d: 'M308 162 H346', accent: true },
      { d: 'M472 162 H510', accent: true },
    ],
    nodes: [
      {
        id: 'ci',
        layer: '01 VERIFY',
        label: 'CI Quality Gates',
        sublabel: 'Typecheck · Lint · Test',
        detail: 'Every commit runs automated TypeScript checks, unit tests, and production bundle verification.',
        io: 'In: Git push -> Out: Verified source',
        x: 22,
        y: 108,
        w: 122,
        h: 108,
        tone: 'sage',
      },
      {
        id: 'container',
        layer: '02 PACKAGE',
        label: 'Immutable Container',
        sublabel: 'Docker · Reproducible',
        detail: 'Deterministic build artefacts eliminate environment drift between developer laptops and servers.',
        io: 'In: Verified source -> Out: Signed image',
        x: 182,
        y: 108,
        w: 126,
        h: 108,
        tone: 'teal',
      },
      {
        id: 'deploy',
        layer: '03 RELEASE',
        label: 'Staged Deployment',
        sublabel: 'Health Probes · Rollback',
        detail: 'Zero-downtime rollout gated on health checks with rapid rollback if latency or errors spike.',
        io: 'In: Signed image -> Out: Live service',
        x: 346,
        y: 108,
        w: 126,
        h: 108,
        tone: 'graphite',
      },
      {
        id: 'observe',
        layer: '04 OPERATE',
        label: 'Runtime Telemetry',
        sublabel: 'Logs · Metrics · Alerts',
        detail: 'Structured application logs and endpoint latency tracking detect regressions early.',
        io: 'In: Service signals -> Out: Operational health',
        x: 510,
        y: 108,
        w: 168,
        h: 108,
        tone: 'bronze',
      },
    ],
  },
  growth: {
    title: 'ARCHITECTURE · DISCOVERABILITY & CONVERSION TELEMETRY',
    subtitle: 'Connecting semantic content structure, technical SEO, and measurable user journeys.',
    edges: [
      { d: 'M162 162 H204', accent: true },
      { d: 'M348 162 H390', accent: true },
      { d: 'M534 162 H570' },
    ],
    nodes: [
      {
        id: 'taxonomy',
        layer: '01 STRUCTURE',
        label: 'Semantic Content',
        sublabel: 'Headings · Meta · URLs',
        detail: 'Clean URL hierarchies, descriptive metadata, and fast page loads for search indexing.',
        io: 'In: Editorial CMS -> Out: Indexable pages',
        x: 24,
        y: 108,
        w: 138,
        h: 108,
        tone: 'sage',
      },
      {
        id: 'journey',
        layer: '02 EXPERIENCE',
        label: 'Focused User Paths',
        sublabel: 'Clarity · Speed · A11y',
        detail: 'Clear calls to action, responsive layouts, and accessible forms that remove enquiry friction.',
        io: 'In: Visitor intent -> Out: Qualified enquiry',
        x: 204,
        y: 108,
        w: 144,
        h: 108,
        tone: 'teal',
      },
      {
        id: 'measure',
        layer: '03 EVALUATION',
        label: 'Funnel Diagnostics',
        sublabel: 'Drop-off · Intent Signals',
        detail: 'Evaluate which topics and capability pages drive meaningful business conversations.',
        io: 'In: Page telemetry -> Out: Content priorities',
        x: 390,
        y: 108,
        w: 144,
        h: 108,
        tone: 'bronze',
      },
      {
        id: 'iterate',
        layer: '04 REFINE',
        label: 'Editorial Iteration',
        sublabel: 'CMS Publishing Loop',
        detail: 'Continuously refine articles and landing copy directly through the Insights CMS.',
        io: 'In: Content priorities -> Out: Updated pages',
        x: 570,
        y: 108,
        w: 108,
        h: 108,
        tone: 'graphite',
      },
    ],
  },
  consulting: {
    title: 'ARCHITECTURE · DISCOVERY TO FEASIBLE DELIVERY ROADMAP',
    subtitle: 'Aligning stakeholders, workflows, and technical constraints before full implementation.',
    edges: [
      { d: 'M162 162 H204', accent: true },
      { d: 'M348 162 H390', accent: true },
      { d: 'M534 162 H570', accent: true },
    ],
    nodes: [
      {
        id: 'frame',
        layer: '01 DISCOVER',
        label: 'Workflow Mapping',
        sublabel: 'Bottlenecks · Users',
        detail: 'Shadow real tasks and interview operators to separate symptoms from root bottlenecks.',
        io: 'In: Business goal -> Out: Problem definition',
        x: 24,
        y: 108,
        w: 138,
        h: 108,
        tone: 'sage',
      },
      {
        id: 'ux',
        layer: '02 DEFINE',
        label: 'Interface Prototypes',
        sublabel: 'Flows · Scope · Tradeoffs',
        detail: 'Validate navigation, data density, and edge cases before committing heavy engineering.',
        io: 'In: Problem definition -> Out: Validated scope',
        x: 204,
        y: 108,
        w: 144,
        h: 108,
        tone: 'teal',
      },
      {
        id: 'arch-plan',
        layer: '03 ARCHITECT',
        label: 'Technical Blueprint',
        sublabel: 'Stack · Security · Risk',
        detail: 'Select maintainable technologies, integration boundaries, and realistic milestones.',
        io: 'In: Validated scope -> Out: Phased roadmap',
        x: 390,
        y: 108,
        w: 144,
        h: 108,
        tone: 'bronze',
      },
      {
        id: 'handoff',
        layer: '04 EXECUTE',
        label: 'Iterative Build',
        sublabel: 'Measurable Releases',
        detail: 'Deliver working slices early so teams validate value continuously in real conditions.',
        io: 'In: Phased roadmap -> Out: Production release',
        x: 570,
        y: 108,
        w: 108,
        h: 108,
        tone: 'graphite',
      },
    ],
  },
}

const NODE_COLORS = {
  graphite: { fill: '#191B20', stroke: '#8E96A8', label: '#C8AD82', text: '#F5F2EA', sub: '#D8DCE5' },
  teal: { fill: '#1E2C5E', stroke: '#4E6FE8', label: '#9BB4FF', text: '#FAF8F3', sub: '#D8DCE5' },
  bronze: { fill: '#28231D', stroke: '#B89B72', label: '#D6BC94', text: '#FAF8F3', sub: '#DDD3C3' },
  sage: { fill: '#222630', stroke: '#6E778B', label: '#D8DCE5', text: '#F5F2EA', sub: '#B8BFCE' },
}

export function CapabilitySchematic({ kind }: { kind: ServiceCapability['diagramKind'] }) {
  const spec = ARCH_SPECS[kind]
  const [selectedId, setSelectedId] = useState(spec.nodes[0].id)

  useEffect(() => {
    setSelectedId(ARCH_SPECS[kind].nodes[0].id)
  }, [kind])

  const activeNode = spec.nodes.find((n) => n.id === selectedId) ?? spec.nodes[0]

  return (
    <div className="arch-diagram-panel">
      <div className="arch-diagram-head">
        <span className="arch-diagram-kicker">{spec.title}</span>
        <small>{spec.subtitle}</small>
      </div>

      <svg viewBox="0 0 700 300" fill="none" className="arch-svg" role="img" aria-label={spec.title}>
        <defs>
          <marker id={`arrow-${kind}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 8 5 L 0 9 z" fill="#A7AEBD" />
          </marker>
          <marker
            id={`arrow-accent-${kind}`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M 0 1 L 8 5 L 0 9 z" fill="#7B9BFF" />
          </marker>
        </defs>

        <rect width="700" height="300" rx="12" fill="#121418" />
        <line x1="24" y1="36" x2="676" y2="36" stroke="rgba(216, 220, 229, 0.14)" />
        <text x="24" y="25" fill="#C8AD82" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" letterSpacing="1">
          ZENTARO REFERENCE ARCHITECTURE · INTERACTIVE NODES
        </text>

        {spec.edges.map((edge, idx) => (
          <path
            key={idx}
            d={edge.d}
            stroke={edge.accent ? '#7B9BFF' : 'rgba(216, 220, 229, 0.5)'}
            strokeWidth={edge.accent ? 2 : 1.5}
            markerEnd={edge.accent ? `url(#arrow-accent-${kind})` : `url(#arrow-${kind})`}
          />
        ))}

        {spec.nodes.map((node) => {
          const palette = NODE_COLORS[node.tone]
          const isSelected = node.id === activeNode.id
          return (
            <g
              key={node.id}
              onClick={() => setSelectedId(node.id)}
              style={{ cursor: 'pointer' }}
              role="button"
              tabIndex={0}
              aria-label={`${node.label}: ${node.sublabel}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setSelectedId(node.id)
                }
              }}
            >
              <rect
                x={node.x}
                y={node.y}
                width={node.w}
                height={node.h}
                rx="9"
                fill={palette.fill}
                stroke={isSelected ? '#F3F1EA' : palette.stroke}
                strokeWidth={isSelected ? 2.2 : 1.25}
              />
              <text
                x={node.x + 12}
                y={node.y + 20}
                fill={palette.label}
                fontSize="8.5"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="500"
              >
                {node.layer}
              </text>
              <text
                x={node.x + 12}
                y={node.y + 39}
                fill={palette.text}
                fontSize="11.5"
                fontFamily="Manrope, sans-serif"
                fontWeight="600"
              >
                {node.label}
              </text>
              <text
                x={node.x + 12}
                y={node.y + node.h - 14}
                fill={palette.sub}
                fontSize="9"
                fontFamily="Inter, sans-serif"
              >
                {node.sublabel}
              </text>
            </g>
          )
        })}
      </svg>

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

export function ConceptArtwork({ kind }: { kind: 'rag' | 'workflow' | 'analytics' }) {
  return (
    <svg viewBox="0 0 460 240" fill="none" className="concept-artwork" aria-hidden="true">
      <rect width="460" height="240" fill="#121418" />
      <line x1="24" y1="34" x2="436" y2="34" stroke="rgba(216, 220, 229, 0.14)" />
      <text x="24" y="23" fill="#C8AD82" fontSize="9" fontFamily="IBM Plex Mono, monospace">
        {kind === 'rag'
          ? 'CONCEPT BLUEPRINT · GROUNDED RETRIEVAL'
          : kind === 'workflow'
            ? 'CONCEPT BLUEPRINT · STATE & APPROVALS'
            : 'CONCEPT BLUEPRINT · TELEMETRY LINEAGE'}
      </text>

      {kind === 'rag' && (
        <g>
          <rect x="28" y="54" width="122" height="38" rx="7" fill="#191B20" stroke="#6E778B" />
          <rect x="28" y="106" width="122" height="38" rx="7" fill="#191B20" stroke="#6E778B" />
          <rect x="28" y="158" width="122" height="38" rx="7" fill="#191B20" stroke="#6E778B" />
          <text x="42" y="77" fill="#F5F2EA" fontSize="10.5" fontFamily="Inter, sans-serif">Policy Records</text>
          <text x="42" y="129" fill="#F5F2EA" fontSize="10.5" fontFamily="Inter, sans-serif">Technical Specs</text>
          <text x="42" y="181" fill="#F5F2EA" fontSize="10.5" fontFamily="Inter, sans-serif">Ops Runbooks</text>

          <path d="M150 73 C190 73, 190 125, 224 125 M150 125 H224 M150 177 C190 177, 190 125, 224 125" stroke="#7B9BFF" strokeWidth="1.6" />
          <rect x="224" y="74" width="104" height="102" rx="8" fill="#1E2C5E" stroke="#4E6FE8" strokeWidth="1.5" />
          <text x="276" y="114" textAnchor="middle" fill="#FAF8F3" fontSize="11" fontWeight="600">Grounded</text>
          <text x="276" y="131" textAnchor="middle" fill="#FAF8F3" fontSize="11" fontWeight="600">Synthesis</text>
          <text x="276" y="153" textAnchor="middle" fill="#D8DCE5" fontSize="9" fontFamily="IBM Plex Mono, monospace">CITED</text>

          <path d="M328 125 H354" stroke="#B89B72" strokeWidth="1.8" />
          <rect x="354" y="92" width="82" height="66" rx="8" fill="#28231D" stroke="#B89B72" />
          <text x="395" y="122" textAnchor="middle" fill="#FAF8F3" fontSize="10.5" fontWeight="600">Human</text>
          <text x="395" y="138" textAnchor="middle" fill="#D6BC94" fontSize="9.5">Sign-Off</text>
        </g>
      )}

      {kind === 'workflow' && (
        <g>
          {[
            { x: 28, title: '01 Intake', sub: 'Schema Check', fill: '#191B20', stroke: '#6E778B' },
            { x: 174, title: '02 Policy Gate', sub: 'Rules & Risk', fill: '#1E2C5E', stroke: '#4E6FE8' },
            { x: 320, title: '03 Approval', sub: 'Audit Log', fill: '#28231D', stroke: '#B89B72' },
          ].map((b) => (
            <g key={b.title}>
              <rect x={b.x} y="76" width="114" height="78" rx="8" fill={b.fill} stroke={b.stroke} strokeWidth="1.4" />
              <text x={b.x + 14} y="108" fill="#FAF8F3" fontSize="11" fontWeight="600">{b.title}</text>
              <text x={b.x + 14} y="128" fill="#D8DCE5" fontSize="9.5">{b.sub}</text>
            </g>
          ))}
          <path d="M142 115 H174 M288 115 H320" stroke="#7B9BFF" strokeWidth="1.8" />
          <path d="M231 154 V190 H377 V154" stroke="rgba(216, 220, 229, 0.45)" strokeDasharray="4 4" />
          <text x="304" y="207" textAnchor="middle" fill="#A7AEBD" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            EXCEPTION ESCALATION PATH
          </text>
        </g>
      )}

      {kind === 'analytics' && (
        <g>
          <rect x="28" y="54" width="404" height="156" rx="8" fill="#191B20" stroke="rgba(216, 220, 229, 0.22)" />
          {[76, 124, 172, 220, 268, 316, 364].map((x, idx) => {
            const h = [38, 56, 48, 78, 66, 92, 108][idx]
            return (
              <rect
                key={x}
                x={x}
                y={190 - h}
                width="22"
                height={h}
                rx="3"
                fill={idx >= 5 ? '#3457D5' : idx >= 3 ? '#5E78D8' : 'rgba(216, 220, 229, 0.26)'}
              />
            )
          })}
          <path d="M87 148 L135 128 L183 136 L231 104 L279 116 L327 88 L375 74" stroke="#B89B72" strokeWidth="2.2" />
          <circle cx="231" cy="104" r="4.5" fill="#F5F2EA" stroke="#B89B72" strokeWidth="2" />
          <circle cx="375" cy="74" r="4.5" fill="#F5F2EA" stroke="#3457D5" strokeWidth="2" />
          <text x="44" y="76" fill="#D8DCE5" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            LINEAGE-BACKED METRICS
          </text>
        </g>
      )}
    </svg>
  )
}
