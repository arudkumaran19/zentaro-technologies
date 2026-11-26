import type { LucideIcon } from 'lucide-react'
import {
  BrainCircuit,
  Building2,
  Code2,
  Compass,
  Database,
  Factory,
  Globe2,
  GraduationCap,
  HeartPulse,
  Landmark,
  Layers3,
  Rocket,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sprout,
} from 'lucide-react'

export interface HeroSlide {
  id: string
  headlineTop: string
  headlineBottom: string
  summary: string
  primaryLabel: string
  primaryHref: string
  secondaryLabel: string
  secondaryHref: string
  sceneTag: string
}

export interface ServiceCapability {
  id: string
  n: string
  icon: LucideIcon
  title: string
  shortTitle: string
  line: string
  detail: string
  capabilities: string[]
  value: string
  diagramKind: 'ai' | 'software' | 'data' | 'security' | 'cloud' | 'growth' | 'consulting'
}

export interface IndustrySector {
  n: string
  id: string
  icon: LucideIcon
  title: string
  summary: string
  detail: string
  focusAreas: string[]
}

export interface PrincipleItem {
  number: string
  name: string
  japaneseTerm: string
  symbol: 'kaizen' | 'kodawari' | 'kizuna' | 'gaman'
  title: string
  description: string
}

export interface ConceptProject {
  id: string
  type: string
  title: string
  desc: string
  label: string
  serviceMatch: string
  kind: 'rag' | 'workflow' | 'analytics'
  image: string
  imageAlt: string
}

export interface InsightTheme {
  id: string
  category: string
  title: string
  desc: string
  status: string
  kind: 'ai' | 'engineering' | 'security' | 'data'
}

export const heroSlides: HeroSlide[] = [
  {
    id: 'intelligence',
    headlineTop: 'Engineering Intelligence.',
    headlineBottom: "Building What's Next.",
    summary:
      'From intelligent software and human-reviewed automation to secure digital platforms, we turn complex business challenges into dependable systems.',
    primaryLabel: 'Explore Capabilities',
    primaryHref: '#capabilities',
    secondaryLabel: 'Discuss a Project',
    secondaryHref: '#contact',
    sceneTag: 'Zentaro Core · Interconnected Systems',
  },
  {
    id: 'applied-ai',
    headlineTop: 'Applied AI Built Around',
    headlineBottom: 'Human Judgement.',
    summary:
      'We design knowledge assistants and workflow automation grounded in real operational context—keeping people in control wherever decisions matter.',
    primaryLabel: 'View AI Systems',
    primaryHref: '#capabilities',
    secondaryLabel: 'See Working Concepts',
    secondaryHref: '#work',
    sceneTag: 'Applied AI · Context-Aware Architecture',
  },
  {
    id: 'security-first',
    headlineTop: 'Security-Minded Systems.',
    headlineBottom: 'Engineered to Evolve.',
    summary:
      'Software architecture, data engineering, cloud delivery, and identity-first security designed together before a product ever goes live.',
    primaryLabel: 'Explore Our Approach',
    primaryHref: '#approach',
    secondaryLabel: 'Meet Leadership',
    secondaryHref: '#leadership',
    sceneTag: 'Trust & Delivery · Security by Design',
  },
]

export const services: ServiceCapability[] = [
  {
    id: 'ai-systems',
    n: '01',
    icon: BrainCircuit,
    title: 'AI & Intelligent Systems',
    shortTitle: 'AI & Systems',
    line: 'Turn knowledge and repetitive work into useful intelligence',
    detail:
      'When teams spend too much time searching for information or repeating the same steps, AI can help in carefully chosen places. We shape AI-enabled product features and workflows around real business context, with human review wherever judgement matters.',
    capabilities: [
      'LLM-powered product features and knowledge assistants',
      'AI agents and human-reviewed workflow automation',
      'Machine learning and computer vision applications',
    ],
    value:
      'Help people find relevant information, reduce avoidable manual steps and make more consistent decisions—without treating automation as a substitute for human judgement.',
    diagramKind: 'ai',
  },
  {
    id: 'software-engineering',
    n: '02',
    icon: Code2,
    title: 'Software Engineering',
    shortTitle: 'Software',
    line: 'Build digital products around the way people work',
    detail:
      'Off-the-shelf tools do not always fit the way a business operates. We design and engineer web, mobile and backend applications around the users, workflows and integrations that matter to the product.',
    capabilities: [
      'Web and mobile application development',
      'Backend services, APIs and system integrations',
      'Application architecture, testing and modernisation',
    ],
    value:
      'Create software that is easier to use, maintain and extend as the organisation and its requirements change.',
    diagramKind: 'software',
  },
  {
    id: 'data-analytics',
    n: '03',
    icon: Database,
    title: 'Data & Analytics',
    shortTitle: 'Data',
    line: 'Make operational data easier to understand and use',
    detail:
      'Useful information often sits across disconnected systems, spreadsheets and databases. We help organise data, create clear reporting foundations and present information in ways people can act on.',
    capabilities: [
      'Data preparation, modelling and engineering',
      'Business intelligence dashboards and reporting',
      'Exploratory analysis and decision-support views',
    ],
    value:
      'Give teams a clearer picture of what is happening, where attention is needed and which questions to investigate next.',
    diagramKind: 'data',
  },
  {
    id: 'cybersecurity',
    n: '04',
    icon: ShieldCheck,
    title: 'Cybersecurity',
    shortTitle: 'Security',
    line: 'Build security into the product from the beginning',
    detail:
      'Security is most useful when it is considered before a system goes live—not added as an afterthought. We bring security-minded practices into application design, integrations, access and data handling.',
    capabilities: [
      'Secure application and API design practices',
      'Identity, access and data-protection foundations',
      'Risk-aware development and security reviews',
    ],
    value:
      'Make security considerations visible throughout delivery and reduce avoidable weaknesses in digital systems.',
    diagramKind: 'security',
  },
  {
    id: 'cloud-devops',
    n: '05',
    icon: Layers3,
    title: 'Cloud & DevOps',
    shortTitle: 'Cloud',
    line: 'Make software delivery more repeatable and dependable',
    detail:
      'Manual releases and unclear environments make software harder to operate. We help teams establish cloud-ready foundations and delivery workflows that support consistent deployment and ongoing improvement.',
    capabilities: [
      'Cloud-ready application and infrastructure design',
      'Containers, CI/CD and deployment automation',
      'Monitoring, environment management and operational practices',
    ],
    value:
      'Improve release consistency and make applications easier to deploy, observe and maintain.',
    diagramKind: 'cloud',
  },
  {
    id: 'digital-growth',
    n: '06',
    icon: Globe2,
    title: 'Digital Growth',
    shortTitle: 'Growth',
    line: 'Make your digital presence easier to find and use',
    detail:
      'A digital presence should help the right people understand what a business offers and take a meaningful next step. We connect useful content, discoverability and experience improvements to clear business goals.',
    capabilities: [
      'Search visibility and SEO foundations',
      'Content structure and digital channel planning',
      'Analytics, usability and conversion improvements',
    ],
    value:
      'Build a stronger foundation for discovery and make digital channels easier to evaluate and improve over time.',
    diagramKind: 'growth',
  },
  {
    id: 'design-consulting',
    n: '07',
    icon: Sparkles,
    title: 'Design & Consulting',
    shortTitle: 'Consulting',
    line: 'Turn an early idea into a clear direction',
    detail:
      'Before choosing a technology or writing code, teams need a shared understanding of the problem. We help clarify user needs, product priorities and technical options so the next step is grounded in context.',
    capabilities: [
      'Product discovery and requirements definition',
      'User experience and interface design',
      'Technology roadmaps and transformation planning',
    ],
    value:
      'Reduce uncertainty, align stakeholders and move forward with a solution that is useful, feasible and clearly scoped.',
    diagramKind: 'consulting',
  },
]

export const industries: IndustrySector[] = [
  {
    n: '01',
    id: 'banking',
    icon: Landmark,
    title: 'Banking & financial services',
    summary: 'Customer portals, internal workflows, secure integrations and reporting.',
    detail:
      'Financial organisations rely on clarity, auditability, and resilient access control. We shape customer-facing portals, internal approval workflows, and reporting foundations built with security-minded architecture.',
    focusAreas: ['Customer portals', 'Secure integrations', 'Operational reporting'],
  },
  {
    n: '02',
    id: 'healthcare',
    icon: HeartPulse,
    title: 'Healthcare & life sciences',
    summary: 'Patient-facing experiences, appointment workflows and carefully managed information.',
    detail:
      'Care teams and patients need intuitive tools that respect privacy and reduce administrative friction. We design structured intake journeys, scheduling workflows, and carefully governed information systems.',
    focusAreas: ['Patient experiences', 'Appointment workflows', 'Data stewardship'],
  },
  {
    n: '03',
    id: 'education',
    icon: GraduationCap,
    title: 'Education & EdTech',
    summary: 'Learning platforms, student portals, digital assessments and administration tools.',
    detail:
      'Modern learning environments depend on accessible portals and dependable administration. We engineer digital assessment tools, student portals, and structured academic workflows.',
    focusAreas: ['Learning platforms', 'Digital assessments', 'Administration tools'],
  },
  {
    n: '04',
    id: 'retail',
    icon: ShoppingBag,
    title: 'Retail & e-commerce',
    summary: 'Online shopping journeys, inventory visibility and customer-facing services.',
    detail:
      'Digital commerce succeeds when discovery, inventory visibility, and fulfilment connect cleanly. We build responsive storefronts, stock visibility layers, and service integrations.',
    focusAreas: ['Shopping journeys', 'Inventory visibility', 'Customer services'],
  },
  {
    n: '05',
    id: 'manufacturing',
    icon: Factory,
    title: 'Manufacturing',
    summary: 'Production workflows, operational dashboards and connected business data.',
    detail:
      'Production environments generate critical operational signals across disconnected tools. We unify production tracking, exception reporting, and connected operational dashboards.',
    focusAreas: ['Production workflows', 'Operational dashboards', 'Connected data'],
  },
  {
    n: '06',
    id: 'agriculture',
    icon: Sprout,
    title: 'Agriculture & food technology',
    summary: 'Farm and supply-chain applications, monitoring workflows and traceability tools.',
    detail:
      'Supply-chain transparency requires practical field tools and reliable traceability records. We design monitoring workflows and supply-chain applications shaped around field realities.',
    focusAreas: ['Supply-chain apps', 'Monitoring workflows', 'Traceability tools'],
  },
  {
    n: '07',
    id: 'professional-services',
    icon: Building2,
    title: 'Professional services',
    summary: 'Client portals, service websites, document workflows and business automation.',
    detail:
      'Advisory and service firms depend on trust and smooth client collaboration. We build client portals, structured document workflows, and targeted process automation.',
    focusAreas: ['Client portals', 'Document workflows', 'Process automation'],
  },
  {
    n: '08',
    id: 'startups',
    icon: Rocket,
    title: 'Startups & SMEs',
    summary: 'MVPs, product foundations, integrations and practical technology roadmaps.',
    detail:
      'Growing teams need focused product foundations without unnecessary complexity. We help scope MVPs, architect core integrations, and establish pragmatic roadmaps built to scale.',
    focusAreas: ['Focused MVPs', 'Product foundations', 'Technology roadmaps'],
  },
]

export const principles: PrincipleItem[] = [
  {
    number: '01',
    name: 'CURIOSITY',
    japaneseTerm: 'Kaizen · Continuous Exploration',
    symbol: 'kaizen',
    title: 'Think Beyond the Obvious.',
    description:
      'We question assumptions, explore new perspectives and remain curious about what technology can make possible.',
  },
  {
    number: '02',
    name: 'PURPOSE',
    japaneseTerm: 'Kodawari · Intentional Craft',
    symbol: 'kodawari',
    title: 'Create With Intention.',
    description:
      'We believe every solution should address a meaningful need. We focus on understanding problems before engineering the answers.',
  },
  {
    number: '03',
    name: 'INTEGRITY',
    japaneseTerm: 'Kizuna · Enduring Trust',
    symbol: 'kizuna',
    title: 'Trust Is Part of Every Solution.',
    description:
      'We value transparency, responsibility and thoughtful engineering. The way technology is built matters just as much as what it achieves.',
  },
  {
    number: '04',
    name: 'EVOLUTION',
    japaneseTerm: 'Gaman · Steadfast Progress',
    symbol: 'gaman',
    title: 'Progress Never Stands Still.',
    description:
      'We embrace change, learn from experience and continuously improve. Every challenge is an opportunity to develop better thinking and stronger solutions.',
  },
]

export const technologyGroups = [
  {
    category: 'AI & intelligent systems',
    tools: ['Python', 'Scikit-learn', 'LLM integration', 'Computer vision'],
  },
  {
    category: 'Application engineering',
    tools: ['React', 'TypeScript', 'Node.js', 'ASP.NET Core', 'REST APIs', 'Flutter'],
  },
  {
    category: 'Data & analytics',
    tools: ['PostgreSQL', 'MongoDB', 'Power BI', 'ETL pipelines'],
  },
  {
    category: 'Security & delivery',
    tools: ['API security', 'Docker', 'GitHub Actions', 'CI/CD', 'Cloud services', 'Monitoring'],
  },
]

export const approachSteps = [
  {
    n: '01',
    title: 'Discover',
    desc: 'Listen to users, understand the workflow and define the real need.',
  },
  {
    n: '02',
    title: 'Define',
    desc: 'Agree on priorities, constraints and a suitable technical approach.',
  },
  {
    n: '03',
    title: 'Engineer',
    desc: 'Develop, connect and test the parts that make the product work.',
  },
  {
    n: '04',
    title: 'Evolve',
    desc: 'Review what is working and identify the next useful improvement.',
  },
]

export const projects: ConceptProject[] = [
  {
    id: 'knowledge-assistant',
    type: 'AI & KNOWLEDGE',
    title: 'A context-aware knowledge assistant',
    desc: 'Connect selected information sources so people can find relevant answers, trace where information came from and keep human review in the loop.',
    label: 'Concept demonstration',
    serviceMatch: 'AI & Intelligent Systems',
    kind: 'rag',
    image: '/images/art/concept-knowledge.webp',
    imageAlt: 'Conceptual studio render of layered obsidian glass knowledge cards connected by cobalt filaments',
  },
  {
    id: 'human-workflow',
    type: 'WORKFLOW AUTOMATION',
    title: 'A human-reviewed workflow',
    desc: 'Guide repeatable tasks through clear stages, surface exceptions early and keep important decisions visible to the people responsible.',
    label: 'Concept demonstration',
    serviceMatch: 'Software Engineering',
    kind: 'workflow',
    image: '/images/art/concept-workflow.webp',
    imageAlt: 'Conceptual studio render of sequential titanium and porcelain workflow stages on a cobalt track',
  },
  {
    id: 'insight-dashboard',
    type: 'DATA & ANALYTICS',
    title: 'An operational insight dashboard',
    desc: 'Bring selected operational measures into one view, make patterns easier to spot and let teams investigate the context behind the numbers.',
    label: 'Concept demonstration',
    serviceMatch: 'Data & Analytics',
    kind: 'analytics',
    image: '/images/art/concept-analytics.webp',
    imageAlt: 'Conceptual studio render of sculpted mist-glass telemetry planes with cobalt trajectory ribbon',
  },
]

export const insights: InsightTheme[] = [
  {
    id: 'ai-friction',
    category: 'AI & INTELLIGENT SYSTEMS',
    title: 'Where AI removes friction—and where people stay in control',
    desc: 'Exploring useful assistants, structured agents, machine learning and responsible human-in-the-loop automation.',
    status: 'Perspective theme · Articles added after editorial review',
    kind: 'ai',
  },
  {
    id: 'understandable-systems',
    category: 'SOFTWARE ENGINEERING',
    title: 'Building software systems that remain clear as they grow',
    desc: 'Examining modular architecture, clean APIs, automated testing, system integrations and long-term maintainability.',
    status: 'Perspective theme · Articles added after editorial review',
    kind: 'engineering',
  },
  {
    id: 'dependable-cloud',
    category: 'SECURITY & CLOUD',
    title: 'What makes a digital platform dependable in production',
    desc: 'Looking at secure-by-design development, identity and access foundations, cloud delivery and operational resilience.',
    status: 'Perspective theme · Articles added after editorial review',
    kind: 'security',
  },
  {
    id: 'decision-data',
    category: 'DATA & DIGITAL GROWTH',
    title: 'Turning operational data and digital channels into clarity',
    desc: 'Exploring practical analytics, search discoverability, user journeys and grounded digital transformation.',
    status: 'Perspective theme · Articles added after editorial review',
    kind: 'data',
  },
]

export const stickyAnchors = [
  { label: 'Industries', href: '#industries' },
  { label: 'Capabilities', href: '#capabilities' },
  { label: 'Philosophy', href: '#principles' },
  { label: 'Approach', href: '#approach' },
  { label: 'Working Concepts', href: '#work' },
  { label: 'Leadership', href: '#leadership' },
  { label: 'Insights', href: '#insights' },
]

export interface SearchCatalogItem {
  title: string
  group: string
  detail: string
  href: string
  serviceIndex?: number
  industryIndex?: number
}

export const searchCatalog: SearchCatalogItem[] = [
  ...services.map((s) => ({
    title: s.title,
    group: 'Capability',
    detail: s.line,
    href: '#capabilities',
    serviceIndex: Number(s.n) - 1,
  })),
  ...industries.map((ind, idx) => ({
    title: ind.title,
    group: 'Industry',
    detail: ind.summary,
    href: '#industries',
    industryIndex: idx,
  })),
  ...projects.map((p) => ({
    title: p.title,
    group: 'Concept',
    detail: p.desc,
    href: '#work',
  })),
  ...principles.map((pr) => ({
    title: `${pr.name} — ${pr.title}`,
    group: 'Philosophy',
    detail: pr.description,
    href: '#principles',
  })),
  {
    title: 'Founding Leadership',
    group: 'Company',
    detail: 'Arudkumaran Vengadeswaran (CEO), Ravichandran Harini (CTO), Shehani Lakshika Chandrakumar (CISO)',
    href: '#leadership',
  },
  {
    title: 'Insights & Editorial Articles',
    group: 'Editorial',
    detail: 'Read published engineering perspectives across AI, software, security, and data',
    href: '/insights',
  },
  {
    title: 'Technology Landscape',
    group: 'Stack',
    detail: 'Python, React, TypeScript, Node.js, ASP.NET Core, PostgreSQL, Docker, CI/CD',
    href: '#technology',
  },
]

export const navigationIcon = Compass
