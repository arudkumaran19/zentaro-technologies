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

export interface ServiceDisciplineGroup {
  title: string
  summary: string
  items: string[]
}

export interface RelatedServiceLink {
  id: string
  role: string
  summary: string
}

export interface TechnologyGroupItem {
  category: string
  summary?: string
  tools: string[]
  subgroups?: Array<{ title: string; items: string[] }>
  linkHref?: string
  linkLabel?: string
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
  offerings: string[]
  applications: string[]
  value: string
  image: string
  imageSrcSet: string
  imageAlt: string
  imageCaption: string
  imagePosition?: string
  disciplinesLead?: string
  disciplineGroups?: ServiceDisciplineGroup[]
  relatedServices?: RelatedServiceLink[]
}

export interface IndustrySector {
  n: string
  id: string
  icon: LucideIcon
  title: string
  summary: string
  detail: string
  challenges: string
  relevantCapabilities: Array<{ id: string; label: string }>
  applications: string[]
  outcome: string
  focusAreas: string[]
}

export interface PrincipleItem {
  number: string
  name: string
  japaneseTerm: string
  howItShapes: string
  symbol: 'kaizen' | 'kodawari' | 'kizuna' | 'gaman'
  title: string
  description: string
}

export interface ConceptHighlightItem {
  id: string
  tag: string
  title: string
  summary: string
  href: string
  ctaLabel: string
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

export interface FaqItem {
  question: string
  answer: string
}

export const heroSlides: HeroSlide[] = [
  {
    id: 'intelligence',
    headlineTop: 'Engineering Intelligence.',
    headlineBottom: "Building What's Next.",
    summary:
      'Everything Digital. One Technology Partner. We combine AI & ML engineering with software platforms, data, cybersecurity, and cloud delivery to help organisations build and scale.',
    primaryLabel: 'Explore Capabilities',
    primaryHref: '#capabilities',
    secondaryLabel: 'Discuss a Project',
    secondaryHref: '#contact',
    sceneTag: 'Zentaro Core · Integrated Technology Partner',
  },
  {
    id: 'applied-ai',
    headlineTop: 'AI & ML Solutions Built',
    headlineBottom: 'Around Real Operations.',
    summary:
      'From custom machine learning, deep learning, and computer vision models to Generative AI, document-aware AI assistants, and agent workflows, we build systems grounded in real data and human oversight.',
    primaryLabel: 'View AI & ML Systems',
    primaryHref: '#capabilities',
    secondaryLabel: 'Read AI Perspectives',
    secondaryHref: '/insights/where-ai-removes-friction-and-where-people-stay-in-control',
    sceneTag: 'AI & ML · Custom Models, Vision & AI Assistants',
  },
  {
    id: 'security-first',
    headlineTop: 'Security-Minded Systems.',
    headlineBottom: 'Engineered to Evolve.',
    summary:
      'Custom software, model serving APIs, cloud infrastructure, and identity-first security designed together by one integrated partner from discovery through ongoing evolution.',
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
    title: 'AI & ML Intelligent Systems',
    shortTitle: 'AI & ML',
    line: 'Automate work, extract insights and improve decision-making',
    detail:
      'Designing and engineering tailored AI & ML solutions that help organisations automate repetitive workflows, analyse complex information and transform operational data into dependable decisions. From custom machine learning and deep learning models to computer vision, Generative AI and intelligent assistants, we develop solutions around real business requirements.',
    capabilities: [
      'Custom machine learning, deep learning and computer vision models.',
      'Generative AI, fine-tuned LLMs and Retrieval-Augmented Generation (RAG).',
      'AI assistants, intelligent agents, predictive analytics and MLOps automation.',
    ],
    offerings: [
      'Custom AI model development',
      'Dataset curation & feature engineering',
      'Supervised & unsupervised ML',
      'Deep learning (CNNs, RNNs & transfer learning)',
      'Computer vision & visual inspection',
      'Object detection, segmentation & tracking',
      'Generative AI & fine-tuned LLMs',
      'Retrieval-Augmented Generation (RAG)',
      'Business-specific & employee AI assistants',
      'Document-aware & customer support assistants',
      'AI retrieval & productivity tools',
      'Multi-agent workflow automation',
      'MLOps, evaluation & model serving',
    ],
    applications: [
      'Internal employee knowledge assistants',
      'Customer support & conversational assistants',
      'Document-aware RAG information retrieval',
      'API-integrated AI productivity tools',
      'Automated visual inspection & quality control',
      'Image classification, segmentation & video analytics',
      'Demand, churn & predictive modelling',
      'Fraud & anomaly pattern detection',
    ],
    value:
      'Deliver practical, reliable AI systems built around relevant business data, measurable evaluation and appropriate human oversight, whether through custom model training, fine-tuning or API integration.',
    image: '/images/capabilities/ai-systems.webp',
    imageSrcSet: '/images/capabilities/ai-systems-640w.webp 640w, /images/capabilities/ai-systems.webp 1200w',
    imageAlt: 'Machine learning and computer vision engineers reviewing model training curves and inspection heatmaps on studio monitors',
    imageCaption: 'AI & ML Intelligent Systems',
    imagePosition: '48% 28%',
    disciplinesLead:
      'Six specialist AI & ML practices spanning custom model development, deep learning, computer vision, Generative AI and AI assistants, agent workflows, and MLOps.',
    disciplineGroups: [
      {
        title: 'Custom AI & Machine Learning',
        summary: 'Custom statistical and machine learning models trained on domain data with clear validation criteria.',
        items: [
          'Custom AI model development',
          'Dataset preparation, cleaning & validation',
          'Supervised & unsupervised learning',
          'Classification, regression & clustering',
          'Predictive modelling & forecasting',
          'Feature engineering & model optimisation',
        ],
      },
      {
        title: 'Deep Learning Engineering',
        summary: 'Neural network architectures selected and adapted for complex visual, temporal, and structured inputs.',
        items: [
          'Custom neural network design',
          'Convolutional Neural Networks (CNNs)',
          'Recurrent Neural Networks (RNNs) & sequence models',
          'Transfer learning & domain adaptation',
          'Cross-validation & architecture benchmarking',
          'Loss-function & latency optimisation',
        ],
      },
      {
        title: 'Computer Vision Systems',
        summary: 'Automated image and video understanding tailored for inspection, recognition, and operational safety.',
        items: [
          'Image classification & tagging',
          'Object detection & recognition',
          'Semantic & instance segmentation',
          'Multi-object tracking',
          'Automated visual inspection & quality control',
          'Video analytics & optical extraction',
        ],
      },
      {
        title: 'Generative AI & LLM Engineering',
        summary:
          'Business-specific AI assistants, document-aware RAG systems, and multimodal tools engineered using RAG, fine-tuning, or API integration matched to the use case.',
        items: [
          'Business-specific AI & employee knowledge assistants',
          'Document-aware assistants powered by RAG',
          'Customer support & conversational assistants',
          'AI information retrieval & productivity tools',
          'Domain fine-tuning, adaptation & LLM API integration',
          'Prompt engineering & grounded evaluation suites',
        ],
      },
      {
        title: 'AI Agents & Workflow Automation',
        summary: 'Assistants and structured multi-step agents integrated cleanly with existing business systems, APIs, and human oversight.',
        items: [
          'Assistants integrated with ERPs, CRMs & APIs',
          'Autonomous & semi-autonomous agent workflows',
          'Multi-step tool-calling & orchestration',
          'Rule-and-model workflow coordination',
          'Guardrails & human-in-the-loop sign-off',
          'Audit trails for consequential actions',
        ],
      },
      {
        title: 'Data, Model Engineering & MLOps',
        summary: 'Reliable infrastructure taking models from curated training runs to monitored production APIs.',
        items: [
          'Reproducible training & eval pipelines',
          'Dataset versioning & experiment tracking',
          'Real-time inference APIs & batch scoring',
          'Containerised model serving & scaling',
          'Drift monitoring, feedback loops & CI/CD',
          'Privacy-conscious deployment architecture',
        ],
      },
    ],
    relatedServices: [
      {
        id: 'data-analytics',
        role: 'UPSTREAM DATA FOUNDATION',
        summary: 'Curated pipelines, warehousing, and clean feature datasets feeding training, RAG, and evaluation.',
      },
      {
        id: 'software-engineering',
        role: 'APPLICATION & API DELIVERY',
        summary: 'Embeds model inference endpoints, vision reviews, and assistants directly into web, mobile, and ERP tools.',
      },
      {
        id: 'cloud-devops',
        role: 'MLOPS & MODEL SERVING',
        summary: 'Provides containerised GPU/CPU serving, CI/CD release workflows, and production latency observability.',
      },
      {
        id: 'cybersecurity',
        role: 'AI SECURITY & GOVERNANCE',
        summary: 'Protects dataset access boundaries, PII masking, prompt safety, and role-based API authorisation.',
      },
    ],
  },
  {
    id: 'software-engineering',
    n: '02',
    icon: Code2,
    title: 'Software Engineering',
    shortTitle: 'Software',
    line: 'Software products built around your operational workflows',
    detail:
      'Designing and developing custom software products, web and mobile applications, backend APIs, SaaS platforms, and modernised systems tailored to specific operational and business requirements.',
    capabilities: [
      'Custom software, web, mobile, and enterprise application development',
      'Backend & API engineering, database architecture, and system integration',
      'SaaS product engineering, legacy modernisation, and ongoing maintenance',
    ],
    offerings: [
      'Custom software development',
      'Web application development',
      'Mobile application development',
      'Enterprise application development',
      'Backend and API engineering',
      'Frontend development',
      'Database architecture',
      'System integration',
      'SaaS product development',
      'Legacy system modernisation',
      'Software maintenance and optimisation',
    ],
    applications: [
      'Business management platforms',
      'Enterprise portals',
      'Customer relationship management systems',
      'Inventory and operational management',
      'Point-of-sale (POS) systems',
      'Booking and reservation platforms',
      'Workflow management systems',
      'Custom business applications',
    ],
    value:
      'Deliver reliable, scalable business software, from POS and booking platforms to enterprise portals, that stays maintainable as requirements evolve.',
    image: '/images/capabilities/software-engineering.webp',
    imageSrcSet:
      '/images/capabilities/software-engineering-640w.webp 640w, /images/capabilities/software-engineering.webp 1200w',
    imageAlt: 'Two software engineers pair-programming application architecture at a studio workstation',
    imageCaption: 'Software & Platform Engineering',
    imagePosition: '52% 24%',
    disciplinesLead:
      'Six integrated software practices uniting backend APIs, intuitive web and mobile interfaces, SaaS foundations, database integrity, and maintainable system modernisation.',
    disciplineGroups: [
      {
        title: 'Software & API Architecture',
        summary: 'Clean domain boundaries and typed API contracts engineered so applications stay extensible and easy to integrate.',
        items: [
          'API-first service design (REST & GraphQL)',
          'Modular & microservices boundaries',
          'Contract validation & API versioning',
          'Webhook & third-party ERP/CRM adapters',
          'High-reliability backend architecture',
        ],
      },
      {
        title: 'Frontend & Client Engineering',
        summary: 'Responsive web, mobile, POS, and operator portals crafted for daily speed, clarity, and cross-device accessibility.',
        items: [
          'React & TypeScript web applications',
          'Cross-platform mobile experiences',
          'Point-of-sale (POS) & booking workflows',
          'Enterprise admin & customer portals',
          'WCAG-minded accessible UI systems',
        ],
      },
      {
        title: 'Backend & Business Workflow Systems',
        summary: 'Server-side business rules, scheduling engines, and background queues tailored around real operational steps.',
        items: [
          'Node.js & typed backend engineering',
          'Approval & multi-role workflow logic',
          'Inventory, ordering & booking state machines',
          'Idempotent background job processing',
          'Real-time status & notification feeds',
        ],
      },
      {
        title: 'SaaS Platforms & Enterprise Portals',
        summary: 'Multi-tenant product foundations designed to onboard organisations cleanly without accumulating architectural debt.',
        items: [
          'Multi-tenant SaaS data isolation',
          'Organisation & role management',
          'Custom client self-service workspaces',
          'Operational dashboards & reporting views',
          'Flexible configuration & licensing workflows',
        ],
      },
      {
        title: 'Database Architecture & Persistence',
        summary: 'Reliable transactional storage built with referential integrity, fast indexing, and predictable schema evolution.',
        items: [
          'Relational modelling (PostgreSQL & SQLite)',
          'Query & index performance tuning',
          'Versioned schema migration scripts',
          'Audit trails & data consistency checks',
          'Backup verification & retention planning',
        ],
      },
      {
        title: 'Legacy Modernisation & Quality Assurance',
        summary: 'Incremental upgrades for ageing systems backed by automated test suites and maintainable handover documentation.',
        items: [
          'Phased legacy replacement patterns',
          'Spreadsheet & manual workflow migration',
          'Automated unit, API & UI verification',
          'Clean code standards & type safety',
          'Technical documentation & team handover',
        ],
      },
    ],
    relatedServices: [
      {
        id: 'ai-systems',
        role: 'INTELLIGENT PRODUCT CAPABILITIES',
        summary: 'Embeds custom ML scoring, computer vision processing, RAG assistants, and agent actions into software products.',
      },
      {
        id: 'cybersecurity',
        role: 'SECURE BY DESIGN',
        summary: 'Hardens API boundaries, role-based access control, authentication flows, and sensitive data persistence.',
      },
      {
        id: 'cloud-devops',
        role: 'AUTOMATED RELEASE & SCALING',
        summary: 'Delivers containerised hosting, CI/CD pipelines, environment parity, and uptime observability.',
      },
    ],
  },
  {
    id: 'data-analytics',
    n: '03',
    icon: Database,
    title: 'Data & Analytics',
    shortTitle: 'Data',
    line: 'Turn organisational data into structured decision support',
    detail:
      'Transforming disconnected operational data into clean ETL pipelines, data warehouses, visualisations, and governed datasets so teams can monitor performance and power downstream AI/ML workflows.',
    capabilities: [
      'Data engineering, data pipelines, data integration & data warehousing',
      'Business intelligence, interactive dashboards & data visualisation',
      'Data quality governance, reporting automation & ML-ready dataset strategy',
    ],
    offerings: [
      'Data engineering',
      'Data analytics',
      'Business intelligence',
      'Data visualisation',
      'Dashboard development',
      'Data integration',
      'Data pipeline development',
      'Data warehousing',
      'Analytics & ML dataset preparation',
      'Reporting automation',
      'Data strategy and consulting',
    ],
    applications: [
      'Performance dashboards',
      'Sales analytics',
      'Operational reporting',
      'Customer behaviour analysis',
      'Business performance monitoring',
      'Demand forecasting',
      'Data-driven decision support',
    ],
    value:
      'Replace fragmented spreadsheet exports with structured reporting, forecasting, and unified operational visibility.',
    image: '/images/capabilities/data-analytics.webp',
    imageSrcSet:
      '/images/capabilities/data-analytics-640w.webp 640w, /images/capabilities/data-analytics.webp 1200w',
    imageAlt: 'Business intelligence analysts discussing executive revenue and operational trend dashboards on a wall display',
    imageCaption: 'Business Intelligence & Analytics',
    imagePosition: '50% 30%',
    disciplinesLead:
      'Four foundational data practices that unify scattered operational exports into clean pipelines, governed warehouses, decision-support dashboards, and ML-ready datasets.',
    disciplineGroups: [
      {
        title: 'Data Engineering & ETL Pipelines',
        summary: 'Automated ingestion and transformation pipelines replacing fragile spreadsheet copying with repeatable data flows.',
        items: [
          'API, ERP, POS & database ingestion',
          'Automated cleaning & deduplication',
          'Schema contracts & anomaly checks',
          'Scheduled batch & incremental syncs',
          'Error recovery & pipeline observability',
        ],
      },
      {
        title: 'Data Warehousing & Analytical Modelling',
        summary: 'Centralised analytical stores structured for fast cross-department queries and historical trend comparisons.',
        items: [
          'Dimensional & medallion warehouse design',
          'Consistent business entity definitions',
          'Time-series & historical snapshots',
          'Cross-channel sales & inventory models',
          'Partitioning & query cost optimisation',
        ],
      },
      {
        title: 'Business Intelligence & Decision Dashboards',
        summary: 'Interactive visual reporting tailored to finance, operations, and leadership teams needing clear daily metrics.',
        items: [
          'Executive KPI & margin dashboards',
          'Operational bottleneck visibility',
          'Self-service filterable report views',
          'Scheduled automated stakeholder reports',
          'Drill-down cohort & trend exploration',
        ],
      },
      {
        title: 'Data Governance & ML Dataset Readiness',
        summary: 'Source lineage, permission boundaries, and curated feature tables that support analytics and downstream AI initiatives.',
        items: [
          'Row-level source & audit lineage',
          'Sensitive-field anonymisation & governance',
          'Data quality SLA & completeness checks',
          'Feature preparation for forecasting & ML',
          'Clean documentation of metric definitions',
        ],
      },
    ],
    relatedServices: [
      {
        id: 'ai-systems',
        role: 'AI & ML TRAINING READINESS',
        summary: 'Transforms clean warehouses, feature tables, and governed metadata into reliable inputs for ML, vision, and RAG.',
      },
      {
        id: 'software-engineering',
        role: 'SOURCE APPLICATIONS',
        summary: 'Connects transactional web, mobile, POS, and ERP systems directly to automated ingestion jobs.',
      },
      {
        id: 'cloud-devops',
        role: 'SCALABLE PIPELINE INFRASTRUCTURE',
        summary: 'Runs scheduled ETL workflows, warehouse storage, and batch/stream processing reliably in the cloud.',
      },
    ],
  },
  {
    id: 'cybersecurity',
    n: '04',
    icon: ShieldCheck,
    title: 'Cybersecurity',
    shortTitle: 'Security',
    line: 'Protect systems, applications, infrastructure and information',
    detail:
      'Embedding security-conscious engineering into software development, identity and access controls, vulnerability reviews, and data protection practices before systems go live.',
    capabilities: [
      'Application security, secure software development & security architecture',
      'Identity and access management, authentication & authorisation design',
      'Security assessments, vulnerability reviews, monitoring & data protection',
    ],
    offerings: [
      'Security assessment and consulting',
      'Application security',
      'Secure software development',
      'Vulnerability assessment',
      'Security architecture',
      'Identity and access management',
      'Authentication and authorisation implementation',
      'Security monitoring integration',
      'Data protection',
      'Security awareness support',
    ],
    applications: [
      'Secure business applications',
      'Identity management systems',
      'Access control',
      'Security-focused infrastructure',
      'Risk reduction',
      'Secure cloud environments',
    ],
    value:
      'Reduce avoidable weaknesses across APIs, identity boundaries, and cloud environments through disciplined security practices.',
    image: '/images/capabilities/cybersecurity.webp',
    imageSrcSet:
      '/images/capabilities/cybersecurity-640w.webp 640w, /images/capabilities/cybersecurity.webp 1200w',
    imageAlt: 'Physical enterprise hardware security enclosure behind smoked glass and brushed titanium',
    imageCaption: 'Application & Identity Security',
    disciplinesLead:
      'Four defensive engineering practices embedding architecture reviews, application hardening, identity governance, and data protection directly into delivery lifecycles.',
    disciplineGroups: [
      {
        title: 'Security Architecture & Risk Reviews',
        summary: 'Early architecture threat modelling and risk evaluations designed to catch structural exposures before launch.',
        items: [
          'Trust boundary & data-flow mapping',
          'Pre-production security architecture checks',
          'Third-party integration risk reviews',
          'Configuration & hardening baselines',
          'Prioritised remediation roadmaps',
        ],
      },
      {
        title: 'Application & API Security',
        summary: 'Secure coding standards, strict validation, and runtime protections guarding web applications and backend APIs.',
        items: [
          'Server-side schema & input validation',
          'XSS, CSRF & injection defences',
          'Rate limiting & brute-force protection',
          'HTTP security headers & CSP design',
          'Dependency & supply-chain hygiene',
        ],
      },
      {
        title: 'Identity & Access Governance (IAM)',
        summary: 'Least-privilege authentication, signed session management, and auditable role-based access control.',
        items: [
          'Role-based & attribute access control',
          'HttpOnly signed session architecture',
          'Multi-factor & privileged route guards',
          'API key, secret & credential scoping',
          'Comprehensive administrative audit logs',
        ],
      },
      {
        title: 'Data Protection & Security Monitoring',
        summary: 'Practical data minimisation, encrypted handling, and logging integration to support rapid incident visibility.',
        items: [
          'PII classification & minimisation',
          'Transport & storage encryption design',
          'Consent-aware telemetry architecture',
          'Security event logging & alerting hooks',
          'Recovery & access revocation playbooks',
        ],
      },
    ],
    relatedServices: [
      {
        id: 'ai-systems',
        role: 'GOVERNED AI & DATA BOUNDARIES',
        summary: 'Enforces PII redaction, retrieval ACLs, dataset governance, and audit logs across ML and LLM endpoints.',
      },
      {
        id: 'software-engineering',
        role: 'SECURE SDLC & API HARDENING',
        summary: 'Embeds schema validation, session security, and threat reviews directly into application engineering.',
      },
      {
        id: 'cloud-devops',
        role: 'INFRASTRUCTURE & DEPLOYMENT GUARDRAILS',
        summary: 'Secures secrets, container boundaries, network policies, and release verification in CI/CD pipelines.',
      },
    ],
  },
  {
    id: 'cloud-devops',
    n: '05',
    icon: Layers3,
    title: 'Cloud & DevOps',
    shortTitle: 'Cloud',
    line: 'Build, deploy and maintain scalable technology infrastructure',
    detail:
      'Establishing cloud architecture, containerised workloads, CI/CD release automation, monitoring, and backup planning for repeatable and dependable software operations.',
    capabilities: [
      'Cloud architecture consulting, migration & application deployment',
      'Docker and Kubernetes containerisation, CI/CD pipelines & automation',
      'Infrastructure monitoring, performance optimisation & backup planning',
    ],
    offerings: [
      'Cloud architecture and consulting',
      'Cloud migration',
      'Cloud application deployment',
      'Infrastructure automation',
      'CI/CD pipeline implementation',
      'Containerisation',
      'Docker and Kubernetes solutions',
      'Infrastructure monitoring',
      'DevOps implementation',
      'Performance optimisation',
      'Backup and recovery planning',
    ],
    applications: [
      'Scalable application hosting',
      'Automated deployment',
      'Cloud infrastructure management',
      'Development environment standardisation',
      'Application availability monitoring',
      'Infrastructure cost optimisation',
    ],
    value:
      'Standardise development environments, automate deployments, and improve application availability and infrastructure efficiency.',
    image: '/images/capabilities/cloud-devops.webp',
    imageSrcSet: '/images/capabilities/cloud-devops-640w.webp 640w, /images/capabilities/cloud-devops.webp 1200w',
    imageAlt: 'Symmetrical enterprise cloud data center corridor with matte midnight-navy enclosures and silver busbars',
    imageCaption: 'Cloud Infrastructure & CI/CD',
    disciplinesLead:
      'Four infrastructure practices providing reproducible cloud environments, containerised services, automated delivery pipelines, and resilient observability.',
    disciplineGroups: [
      {
        title: 'Cloud Architecture & Migration',
        summary: 'Well-structured cloud environments balancing availability, isolated staging/production tiers, and predictable spend.',
        items: [
          'Cloud architecture design & right-sizing',
          'Zero-downtime application migrations',
          'Multi-environment parity (dev, stage, prod)',
          'Network segmentation & firewall rules',
          'Infrastructure-as-code foundations',
        ],
      },
      {
        title: 'Containerisation & Workload Orchestration',
        summary: 'Consistent packaging across local development, testing runners, and scalable production clusters.',
        items: [
          'Minimal production Docker images',
          'Kubernetes deployment & autoscaling',
          'Health checks & graceful shutdowns',
          'GPU/CPU workload separation for AI/API jobs',
          'Private container registry workflows',
        ],
      },
      {
        title: 'CI/CD & Release Automation',
        summary: 'Automated pipelines enforcing builds, tests, and checks before software changes reach production.',
        items: [
          'Automated build, lint & type verification',
          'Pre-merge integration test execution',
          'Repeatable blue-green / rolling releases',
          'Database migration safety checks',
          'Fast rollback procedures',
        ],
      },
      {
        title: 'Observability, Backups & Reliability',
        summary: 'Proactive uptime monitoring, log aggregation, and tested backup strategies keeping operations dependable.',
        items: [
          'Structured logging & health dashboards',
          'Latency, CPU & error-rate alerting',
          'Automated database & object backups',
          'Disaster recovery restore rehearsals',
          'Continuous capacity & cost optimisation',
        ],
      },
    ],
    relatedServices: [
      {
        id: 'ai-systems',
        role: 'MLOPS & INFERENCE RUNTIME',
        summary: 'Supports reproducible training pipelines, containerised model serving, autoscaling inference APIs, and drift telemetry.',
      },
      {
        id: 'software-engineering',
        role: 'CONTINUOUS APPLICATION DELIVERY',
        summary: 'Automates builds, automated tests, database migrations, and zero-downtime releases for web and API workloads.',
      },
      {
        id: 'cybersecurity',
        role: 'RESILIENT & HARDENED OPS',
        summary: 'Applies least-privilege IAM, encrypted backups, and security monitoring across cloud clusters.',
      },
    ],
  },
  {
    id: 'digital-growth',
    n: '06',
    icon: Globe2,
    title: 'Digital Growth',
    shortTitle: 'Growth',
    line: 'Strengthen online presence and digital customer experience',
    detail:
      'Connecting search engine optimisation, digital marketing strategy, content clarity, and performance analytics to grow qualified visibility and customer engagement.',
    capabilities: [
      'Search Engine Optimisation (SEO), search marketing & online positioning',
      'Digital marketing strategy, content marketing & campaign management',
      'Website optimisation, digital performance analytics & conversion UX',
    ],
    offerings: [
      'Digital marketing strategy',
      'Search Engine Optimisation (SEO)',
      'Search engine marketing',
      'Social media strategy',
      'Content marketing',
      'Digital campaign management',
      'Website optimisation',
      'Online brand positioning',
      'Digital performance analytics',
    ],
    applications: [
      'Website traffic growth',
      'Online visibility',
      'Lead generation',
      'Customer acquisition',
      'Digital campaign performance',
      'Online business growth',
    ],
    value:
      'Make your digital channels easier to discover, evaluate, and measure against clear lead and customer-acquisition outcomes.',
    image: '/images/capabilities/digital-growth.webp',
    imageSrcSet:
      '/images/capabilities/digital-growth-640w.webp 640w, /images/capabilities/digital-growth.webp 1200w',
    imageAlt: 'Digital strategist desk with laptop and tablet showing conversion analytics curves and product strategy layouts',
    imageCaption: 'Digital Growth & Product Strategy',
    imagePosition: '50% 45%',
    disciplinesLead:
      'Four growth practices connecting clean technical SEO, brand positioning, fast conversion journeys, and privacy-respecting analytics.',
    disciplineGroups: [
      {
        title: 'Technical SEO & Search Architecture',
        summary: 'Structural site health ensuring search engines and prospective clients discover core pages cleanly.',
        items: [
          'Semantic markup & heading hierarchy',
          'Dynamic XML sitemaps & canonical URLs',
          'SSR / pre-render metadata & Open Graph',
          'Core Web Vitals performance optimisation',
          'International multi-locale URL architecture',
        ],
      },
      {
        title: 'Digital Strategy & Brand Positioning',
        summary: 'Coherent messaging and channel roadmaps turning technical strengths into clear market value propositions.',
        items: [
          'Audience & buyer-journey mapping',
          'Service positioning & information architecture',
          'Content & editorial pillar planning',
          'Search market opportunity research',
          'Channel priority roadmaps',
        ],
      },
      {
        title: 'Conversion UX & Website Optimisation',
        summary: 'Frictionless enquiry flows, readable layouts, and fast responsive pages designed to convert qualified visitors.',
        items: [
          'Landing page clarity & visual hierarchy',
          'Accessible multi-step enquiry flows',
          'Mobile-first responsiveness & speed tuning',
          'Trust signals & editorial insights linking',
          'Clear call-to-action placement',
        ],
      },
      {
        title: 'Digital Performance Analytics',
        summary: 'Privacy-respecting engagement measurement aligning campaign effort with meaningful business enquiries.',
        items: [
          'Consent-Mode-compliant event tracking',
          'First-party conversion funnel insights',
          'Search & organic landing page attribution',
          'Engagement reporting dashboards',
          'Iterative content & UX refinement',
        ],
      },
    ],
    relatedServices: [
      {
        id: 'data-analytics',
        role: 'MEASUREMENT & CONVERSION INSIGHTS',
        summary: 'Connects web telemetry, search visibility metrics, and customer cohort analytics into clear attribution views.',
      },
      {
        id: 'software-engineering',
        role: 'FAST, ACCESSIBLE WEB DELIVERY',
        summary: 'Pairs technical SEO architecture and Core Web Vitals performance with custom digital platforms.',
      },
      {
        id: 'ai-systems',
        role: 'INTELLIGENT CUSTOMER DISCOVERY',
        summary: 'Supports structured knowledge bases, contextual search experiences, and governed customer assistants.',
      },
    ],
  },
  {
    id: 'design-consulting',
    n: '07',
    icon: Sparkles,
    title: 'Design & Consulting',
    shortTitle: 'Consulting',
    line: 'Connect business understanding, strategy and user-centred design',
    detail:
      'Aligning UI/UX design, product planning, technical feasibility assessment, and IT strategy so teams select the right architecture before writing production code.',
    capabilities: [
      'UI/UX design, product design, digital experience & brand identity',
      'Technology consulting, IT strategy & digital transformation planning',
      'Product discovery, technical feasibility & system architecture roadmaps',
    ],
    offerings: [
      'UI/UX design',
      'Product design',
      'Brand identity development',
      'Digital experience design',
      'Technology consulting',
      'IT strategy',
      'Digital transformation consulting',
      'Product planning',
      'Technical feasibility assessment',
      'System architecture planning',
      'Technology recommendations',
    ],
    applications: [
      'New digital product planning',
      'Existing system improvement',
      'User experience optimisation',
      'Technology selection',
      'Business process improvement',
      'Digital transformation roadmaps',
    ],
    value:
      'Clarify requirements, validate feasibility early, and establish an actionable technology roadmap grounded in real workflows.',
    image: '/images/capabilities/design-consulting.webp',
    imageSrcSet:
      '/images/capabilities/design-consulting-640w.webp 640w, /images/capabilities/design-consulting.webp 1200w',
    imageAlt: 'Senior engineering consultants and solution architects collaborating over notebooks, laptops, and architecture plans',
    imageCaption: 'Technology Strategy & Consulting',
    imagePosition: '50% 28%',
    disciplinesLead:
      'Four advisory and design practices clarifying business requirements, user experience, technical feasibility, and practical delivery roadmaps before code is written.',
    disciplineGroups: [
      {
        title: 'Product Discovery & Technical Feasibility',
        summary: 'Structured workshops defining the real problem, constraints, data readiness, and realistic delivery scope.',
        items: [
          'Workflow & stakeholder discovery sessions',
          'Feasibility & build-vs-buy evaluations',
          'AI, data & integration readiness checks',
          'MVP scoping & milestone prioritisation',
          'Risk & dependency mapping',
        ],
      },
      {
        title: 'UI/UX & Digital Experience Design',
        summary: 'Clean interface systems, interactive wireframes, and accessible workflows shaped around real operators.',
        items: [
          'User flows & wireframe prototyping',
          'Scalable UI design token systems',
          'Enterprise dashboard & form usability',
          'Brand visual direction & hierarchy',
          'Responsive desktop & mobile layouts',
        ],
      },
      {
        title: 'System Architecture & IT Strategy',
        summary: 'Actionable technical blueprints helping organisations select fit-for-purpose software and cloud stacks.',
        items: [
          'End-to-end architecture planning',
          'Technology stack selection guidance',
          'Integration sequencing across tools',
          'Security & scalability trade-off planning',
          'Maintainability & ownership standards',
        ],
      },
      {
        title: 'Digital Transformation & Growth Advisory',
        summary: 'Practical guidance phasing manual-process digitisation, automation, and digital customer channels.',
        items: [
          'Phased modernisation roadmaps',
          'Cross-discipline capability alignment',
          'Advisory alongside Digital Growth execution',
          'Vendor & technical partner coordination',
          'Continuous improvement reviews',
        ],
      },
    ],
    relatedServices: [
      {
        id: 'ai-systems',
        role: 'AI FEASIBILITY & HUMAN-CENTRED UX',
        summary: 'Assesses dataset readiness, custom training vs. fine-tuning trade-offs, and transparent human-review interfaces.',
      },
      {
        id: 'software-engineering',
        role: 'BLUEPRINT TO PRODUCTION BUILD',
        summary: 'Translates product architecture, wireframes, and scoping into dependable modular engineering.',
      },
      {
        id: 'data-analytics',
        role: 'KPI & DECISION DESIGN',
        summary: 'Aligns operational metrics, reporting workflows, and business questions before pipelines are built.',
      },
    ],
  },
]

export const industries: IndustrySector[] = [
  {
    n: '01',
    id: 'banking',
    icon: Landmark,
    title: 'Banking & Financial Services',
    summary: 'Financial platforms, anomaly pattern detection, secure integrations, and workflow automation.',
    detail:
      'Financial teams require auditable workflows, protected access boundaries, anomaly monitoring, and reliable reporting across internal and customer-facing systems.',
    challenges: 'Fragmented legacy workflows, strict access-control demands, and slow manual reconciliation.',
    relevantCapabilities: [
      { id: 'ai-systems', label: 'AI & ML Intelligent Systems' },
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'cybersecurity', label: 'Cybersecurity' },
      { id: 'data-analytics', label: 'Data & Analytics' },
    ],
    applications: [
      'Fraud & anomaly pattern detection',
      'Document & KYC extraction',
      'Financial platforms & integrations',
      'Automated operational reporting',
    ],
    outcome: 'Stronger data integrity, clearer audit trails, and streamlined internal and customer operations.',
    focusAreas: ['Anomaly & risk ML', 'Document extraction', 'Reporting & automation'],
  },
  {
    n: '02',
    id: 'healthcare',
    icon: HeartPulse,
    title: 'Healthcare & Life Sciences',
    summary: 'Healthcare applications, non-diagnostic imaging/triage support, and structured data management.',
    detail:
      'Clinical and administrative staff depend on responsive digital tools and human-supervised AI assistance that simplify scheduling and records while protecting sensitive data.',
    challenges: 'Administrative scheduling bottlenecks, disconnected patient records, and strict privacy obligations.',
    relevantCapabilities: [
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'ai-systems', label: 'AI & ML Intelligent Systems' },
      { id: 'data-analytics', label: 'Data & Analytics' },
      { id: 'cybersecurity', label: 'Cybersecurity' },
    ],
    applications: [
      'Medical workflow & intake triage support',
      'Structured imaging & document indexing',
      'Appointment platforms',
      'Privacy-conscious record portals',
    ],
    outcome: 'Smoother patient coordination, reduced intake friction, and disciplined information stewardship.',
    focusAreas: ['Healthcare apps', 'Intake & imaging support', 'Data governance'],
  },
  {
    n: '03',
    id: 'education',
    icon: GraduationCap,
    title: 'Education & EdTech',
    summary: 'Learning platforms, adaptive ML insights, student management, and RAG study assistants.',
    detail:
      'Educational institutions and EdTech providers benefit from unified learning portals, predictive learner engagement signals, and guided RAG study tools.',
    challenges: 'Manual student administration, fragmented course materials, and high educator support overhead.',
    relevantCapabilities: [
      { id: 'ai-systems', label: 'AI & ML Intelligent Systems' },
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'design-consulting', label: 'Design & Consulting' },
    ],
    applications: [
      'Learning & student management platforms',
      'Curriculum-grounded AI study assistants (RAG)',
      'Predictive learner engagement signals',
    ],
    outcome: 'More accessible digital learning experiences and cleaner academic administration workflows.',
    focusAreas: ['Learning platforms', 'Adaptive ML insights', 'RAG study assistants'],
  },
  {
    n: '04',
    id: 'retail',
    icon: ShoppingBag,
    title: 'Retail & E-commerce',
    summary: 'POS systems, inventory forecasting, visual catalogue tagging, and unified e-commerce.',
    detail:
      'Retail operators need in-store point-of-sale tools, visual merchandising automation, demand forecasting, and online storefronts working off the same data.',
    challenges: 'Out-of-sync store and online inventory, manual catalogue tagging, and limited demand visibility.',
    relevantCapabilities: [
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'ai-systems', label: 'AI & ML Intelligent Systems' },
      { id: 'data-analytics', label: 'Data & Analytics' },
      { id: 'digital-growth', label: 'Digital Growth' },
    ],
    applications: [
      'POS & omnichannel e-commerce platforms',
      'Visual product tagging & catalogue search (CV)',
      'Demand & stock forecasting models (ML)',
      'Customer behaviour analytics',
    ],
    outcome: 'Accurate real-time stock visibility, cohesive checkout journeys, and measurable digital growth.',
    focusAreas: ['POS & e-commerce', 'Demand forecasting', 'Visual catalogue search'],
  },
  {
    n: '05',
    id: 'manufacturing',
    icon: Factory,
    title: 'Manufacturing',
    summary: 'Automated visual inspection, predictive maintenance signals, and production monitoring.',
    detail:
      'Industrial teams generate continuous imagery and sensor telemetry that become actionable when combined with computer vision quality checks and anomaly forecasting.',
    challenges: 'Siloed floor reporting, delayed defect detection, and manual production handoffs.',
    relevantCapabilities: [
      { id: 'ai-systems', label: 'AI & ML Intelligent Systems' },
      { id: 'data-analytics', label: 'Data & Analytics' },
      { id: 'cloud-devops', label: 'Cloud & DevOps' },
    ],
    applications: [
      'Automated visual defect inspection (CV)',
      'Predictive maintenance anomaly scoring (ML)',
      'Production throughput monitoring',
      'Operational workflow automation',
    ],
    outcome: 'Earlier visibility into quality exceptions, equipment bottlenecks, and cleaner shift coordination.',
    focusAreas: ['Visual QC inspection', 'Predictive maintenance', 'Production analytics'],
  },
  {
    n: '06',
    id: 'agriculture',
    icon: Sprout,
    title: 'Agriculture & Food Technology',
    summary: 'Agricultural data systems, visual grading support, yield forecasting, and supply traceability.',
    detail:
      'Food producers and agribusinesses benefit from dependable field data collection, image-assisted quality sorting, yield modelling, and batch traceability.',
    challenges: 'Disconnected field logs, manual batch grading, and limited supply-chain visibility.',
    relevantCapabilities: [
      { id: 'ai-systems', label: 'AI & ML Intelligent Systems' },
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'data-analytics', label: 'Data & Analytics' },
      { id: 'cloud-devops', label: 'Cloud & DevOps' },
    ],
    applications: [
      'Crop & produce visual quality screening (CV)',
      'Yield & harvest demand forecasting (ML)',
      'Supply-chain & batch traceability platforms',
      'Agricultural production management',
    ],
    outcome: 'Clearer field-to-supply visibility, consistent grading records, and dependable forecasting.',
    focusAreas: ['Supply traceability', 'Visual grading CV', 'Yield forecasting'],
  },
  {
    n: '07',
    id: 'professional-services',
    icon: Building2,
    title: 'Professional Services',
    summary: 'Client portals, citation-grounded knowledge search, and intelligent document workflows.',
    detail:
      'Advisory and service firms rely on smooth client communication, verifiable RAG search across internal precedents, and reliable document classification workflows.',
    challenges: 'Repetitive client onboarding steps, scattered project files, and manual document approvals.',
    relevantCapabilities: [
      { id: 'ai-systems', label: 'AI & ML Intelligent Systems' },
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'cybersecurity', label: 'Cybersecurity' },
    ],
    applications: [
      'Client portals & workflow automation',
      'Document classification & OCR extraction',
      'Citation-backed RAG knowledge search',
    ],
    outcome: 'Faster knowledge retrieval, structured client collaboration, and dependable access governance.',
    focusAreas: ['Client portals', 'Document ML/OCR', 'RAG knowledge search'],
  },
  {
    n: '08',
    id: 'startups',
    icon: Rocket,
    title: 'Startups & SMEs',
    summary: 'MVP development, custom AI/ML product features, SaaS platforms, and automation.',
    detail:
      'Growing teams need focused product foundations, practical ML or LLM features engineered with cost controls, and scalable SaaS architecture without overengineering.',
    challenges: 'Translating early AI or product concepts into dependable software within disciplined budgets.',
    relevantCapabilities: [
      { id: 'design-consulting', label: 'Design & Consulting' },
      { id: 'ai-systems', label: 'AI & ML Intelligent Systems' },
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'cloud-devops', label: 'Cloud & DevOps' },
    ],
    applications: [
      'Custom AI & ML product capabilities',
      'MVP & SaaS platform engineering',
      'Business process automation',
      'Digital transformation foundations',
    ],
    outcome: 'Faster validated product launches on clean architectural foundations ready to grow.',
    focusAreas: ['AI product MVPs', 'SaaS platforms', 'Business automation'],
  },
]

export const principles: PrincipleItem[] = [
  {
    number: '01',
    name: 'KAIZEN (改善)',
    japaneseTerm: 'Kaizen · Continuous Improvement',
    howItShapes: 'How we improve',
    symbol: 'kaizen',
    title: 'Continuous Improvement.',
    description:
      'We believe progress comes from consistently improving how we think, work and build. We value learning, refinement and meaningful progress over standing still.',
  },
  {
    number: '02',
    name: 'KODAWARI (こだわり)',
    japaneseTerm: 'Kodawari · Dedication to Excellence',
    howItShapes: 'How we build',
    symbol: 'kodawari',
    title: 'Dedication to Excellence.',
    description:
      'We believe quality is found in the details. We approach every challenge with care, precision and a commitment to building solutions that are purposeful and dependable.',
  },
  {
    number: '03',
    name: 'KIZUNA (絆)',
    japaneseTerm: 'Kizuna · Connection and Trust',
    howItShapes: 'How we connect',
    symbol: 'kizuna',
    title: 'Connection and Trust.',
    description:
      'Strong outcomes are built through strong relationships. We value transparency, collaboration, accountability and lasting connections with clients and partners.',
  },
  {
    number: '04',
    name: 'GAMAN (我慢)',
    japaneseTerm: 'Gaman · Resilience and Perseverance',
    howItShapes: 'How we persevere',
    symbol: 'gaman',
    title: 'Resilience and Perseverance.',
    description:
      'Meaningful engineering requires patience and determination. We approach difficult challenges with discipline, adaptability and the willingness to keep improving.',
  },
]

export const technologyGroups: TechnologyGroupItem[] = [
  {
    category: 'AI & ML Engineering',
    summary: 'Tailored AI models, computer vision, AI assistants and workflow automation.',
    tools: ['Custom AI & ML', 'Computer vision', 'AI assistants', 'Automation'],
    linkHref: '/services/ai-systems',
  },
  {
    category: 'Software & API Architecture',
    summary: 'Custom business software, internal platforms and connected integrations.',
    tools: ['Custom software', 'API integrations', 'SaaS platforms', 'Modernisation'],
    linkHref: '/services/software-engineering',
  },
  {
    category: 'Frontend & Client Engineering',
    summary: 'Intuitive web, mobile, POS and portal experiences for daily workflows.',
    tools: ['Web & mobile apps', 'POS & booking', 'Client portals', 'Responsive UI'],
    linkHref: '/services/software-engineering#discipline-frontend-client-engineering',
  },
  {
    category: 'Data Engineering & Decision BI',
    summary: 'Clean pipelines and warehousing turned into clear decision dashboards.',
    tools: ['Data pipelines', 'Data warehousing', 'Data quality', 'BI dashboards'],
    linkHref: '/services/data-analytics',
  },
  {
    category: 'Cloud Infrastructure & DevOps',
    summary: 'Resilient cloud hosting, automated releases and continuous monitoring.',
    tools: ['Cloud hosting', 'Containers', 'CI/CD releases', 'Backup planning'],
    linkHref: '/services/cloud-devops',
  },
  {
    category: 'Cybersecurity & Access Governance',
    summary: 'Practical security protecting applications, records and user access.',
    tools: ['Secure design', 'Access control', 'Code reviews', 'Data privacy'],
    linkHref: '/services/cybersecurity',
  },
  {
    category: 'Advisory, UX & Digital Growth',
    summary: 'Technology planning, user experience design and measurable search growth.',
    tools: ['IT planning', 'UX design', 'Technical SEO', 'Web analytics'],
    linkHref: '/services/design-consulting',
  },
]

export const approachSteps = [
  {
    n: '01',
    title: 'Discover',
    desc: 'Understand the client’s business, objectives, existing systems, challenges and requirements.',
  },
  {
    n: '02',
    title: 'Define',
    desc: 'Identify the problem, establish priorities, evaluate feasibility and define the appropriate solution.',
  },
  {
    n: '03',
    title: 'Design',
    desc: 'Plan the architecture, user experience, technical structure and implementation strategy.',
  },
  {
    n: '04',
    title: 'Develop',
    desc: 'Engineer the solution, integrate the required technologies and implement the agreed functionality.',
  },
  {
    n: '05',
    title: 'Deliver',
    desc: 'Test, validate, deploy and hand over the solution with appropriate documentation.',
  },
  {
    n: '06',
    title: 'Evolve',
    desc: 'Monitor, maintain, optimise and improve the solution as business requirements change.',
  },
]

export const whoWeServe = [
  'Startups & entrepreneurs',
  'Small & medium-sized enterprises',
  'Growing businesses',
  'Established organisations',
  'Enterprise teams',
  'Digital transformation initiatives',
  'External technology partners',
]

export const companyObjectives = [
  'Make advanced technology more accessible to businesses.',
  'Build reliable and scalable digital products.',
  'Help organisations improve operational efficiency.',
  'Apply AI to meaningful real-world challenges.',
  'Encourage responsible and practical technology adoption.',
  'Build long-term relationships with clients.',
  'Continuously improve the quality of our solutions.',
]

export const engagementTypes = [
  'Custom AI, ML & computer vision',
  'Custom software development',
  'Enterprise application development',
  'Generative AI, RAG & agents',
  'Technology & AI readiness consulting',
  'Cloud & MLOps infrastructure',
  'Ongoing development & maintenance',
  'Technical partnerships',
]

export const whyChooseZentaro = [
  {
    title: 'Integrated capabilities',
    desc: 'Multiple technology disciplines connected through one technology partner.',
  },
  {
    title: 'Business-oriented engineering',
    desc: 'Solutions begin with understanding the actual business challenge.',
  },
  {
    title: 'Practical innovation',
    desc: 'Technology is selected and implemented to solve meaningful problems.',
  },
  {
    title: 'Scalable foundations',
    desc: 'Solutions are developed with maintainability, growth and future requirements in mind.',
  },
  {
    title: 'Security-conscious development',
    desc: 'Security and responsible engineering are considered throughout implementation.',
  },
  {
    title: 'Continuous improvement',
    desc: 'Solutions can evolve as organisations, processes and technology change.',
  },
]

export const conceptHighlights: ConceptHighlightItem[] = [
  {
    id: 'highlight-ai-governance',
    tag: 'AI & ML · VISION · RAG',
    title: 'Custom ML, vision & AI assistants',
    summary: 'Purpose-built ML and vision models, plus document-aware AI assistants and agents with human oversight.',
    href: '/services/ai-systems',
    ctaLabel: 'Explore AI & ML',
    image: '/images/capabilities/ai-systems-640w.webp',
    imageAlt: 'Machine learning and computer vision engineers reviewing training curves and inspection heatmaps',
  },
  {
    id: 'highlight-modular-systems',
    tag: 'API-FIRST & DATA PIPELINES',
    title: 'Modular software & operational data',
    summary: 'API-first services, SaaS foundations, and clean data pipelines built to connect everyday systems and AI workloads.',
    href: '/services/software-engineering',
    ctaLabel: 'Explore software',
    image: '/images/capabilities/software-engineering-640w.webp',
    imageAlt: 'Software engineering studio with anodized workstations',
  },
  {
    id: 'highlight-security-delivery',
    tag: 'SECURITY, CLOUD & MLOPS',
    title: 'Secure architecture & resilient delivery',
    summary: 'Identity boundaries, vulnerability reviews, containerised hosting, MLOps serving, and automated release pipelines.',
    href: '/services/cybersecurity',
    ctaLabel: 'Explore security',
    image: '/images/capabilities/cybersecurity-640w.webp',
    imageAlt: 'Enterprise hardware security enclosure behind smoked glass',
  },
]

export const insights: InsightTheme[] = [
  {
    id: 'ai-friction',
    category: 'AI & ML INTELLIGENT SYSTEMS',
    title: 'Where AI removes operational friction, and where people must stay in control',
    desc: 'Custom ML, computer vision, document-aware AI assistants, RAG, and human-governed workflow automation.',
    status: 'Perspective theme · Articles added after editorial review',
    kind: 'ai',
  },
  {
    id: 'understandable-systems',
    category: 'SOFTWARE ENGINEERING',
    title: 'Designing software systems that remain understandable as organisations grow',
    desc: 'API-first architecture, clean modular boundaries, system integrations, and scalable SaaS delivery.',
    status: 'Perspective theme · Articles added after editorial review',
    kind: 'engineering',
  },
  {
    id: 'dependable-cloud',
    category: 'CYBERSECURITY & CLOUD',
    title: 'Building secure and scalable cloud applications from day one',
    desc: 'Application security, identity and access management, containerisation, CI/CD, and resilience.',
    status: 'Perspective theme · Articles added after editorial review',
    kind: 'security',
  },
  {
    id: 'decision-data',
    category: 'DATA & DIGITAL TRANSFORMATION',
    title: 'Turning business data and digital channels into actionable insights',
    desc: 'Data engineering, business intelligence, search visibility, and practical technology adoption.',
    status: 'Perspective theme · Articles added after editorial review',
    kind: 'data',
  },
]

export const faqs: FaqItem[] = [
  {
    question: 'What does Zentaro Technologies do?',
    answer:
      'Zentaro Technologies provides integrated digital engineering across AI & ML, deep learning and computer vision, AI assistants, custom software development, data & analytics, cybersecurity, cloud & DevOps, digital growth, and design & consulting.',
  },
  {
    question: 'Does Zentaro build custom AI & ML and Computer Vision models or only integrate third-party APIs?',
    answer:
      'We do both depending on the problem. Where API integrations, RAG, or parameter-efficient fine-tuning fit best, such as business-specific or document-aware AI assistants, we choose those practical approaches rather than training a foundation model from scratch. Where domain data requires bespoke behaviour, we prepare datasets and build custom supervised/unsupervised ML models, deep neural networks (CNNs, RNNs), and computer vision systems.',
  },
  {
    question: 'Can Zentaro build business-specific AI assistants?',
    answer:
      'Yes. We develop internal employee knowledge assistants, document-aware RAG assistants, customer support conversational assistants, and AI-powered retrieval tools integrated directly with existing business systems and APIs under appropriate human oversight.',
  },
  {
    question: 'Does Zentaro develop custom software and SaaS platforms?',
    answer:
      'Yes. Our software engineering offering covers custom web and mobile applications, enterprise portals, backend APIs, POS systems, booking platforms, workflow tools, legacy modernisation, and scalable SaaS products.',
  },
  {
    question: 'Can Zentaro integrate AI & ML into existing business systems?',
    answer:
      'Yes. We connect custom ML scoring APIs, computer vision inspection feeds, AI assistants, document extraction, and multi-step AI agents cleanly into existing ERPs, CRMs, and portals with human review and security controls.',
  },
  {
    question: 'Does Zentaro work with startups and SMEs?',
    answer:
      'Startups, entrepreneurs, and SMEs are key intended customer segments alongside growing businesses, established organisations, and enterprise teams.',
  },
  {
    question: 'Can I request a customised solution?',
    answer:
      'Yes. Project enquiries can be submitted with details about your business requirements, operational constraints, and expected outcomes so we can tailor a practical architecture.',
  },
  {
    question: 'Does Zentaro provide ongoing support and MLOps monitoring after launch?',
    answer:
      'Ongoing maintenance, infrastructure observability, model drift checks, dataset refinement, and continuous improvement are part of our delivery framework, with exact support scopes defined in each project agreement.',
  },
  {
    question: 'How do I start a project?',
    answer:
      'Submit a project enquiry through the website with your contact details and a brief description of the challenge you want to solve, and our team will respond to arrange a discovery discussion.',
  },
]

export const careersPotentialAreas = [
  'AI & ML Engineering',
  'Computer Vision Engineering',
  'MLOps & Data Engineering',
  'Software Engineering',
  'Web & Mobile Development',
  'Cloud & DevOps',
  'Cybersecurity',
  'UI/UX & Product Design',
  'Digital Marketing',
]

export const partnershipCategories = [
  'Technology partnerships',
  'Software development partnerships',
  'Business solution partnerships',
  'Implementation partnerships',
  'Strategic collaborations',
  'Client and delivery partnerships',
]

export const stickyAnchors = [
  { label: 'Overview', href: '#about' },
  { label: 'Philosophy', href: '#principles' },
  { label: 'Why Zentaro', href: '#why-zentaro' },
  { label: 'Approach', href: '#approach' },
  { label: 'Expertise', href: '#technology' },
  { label: 'Leadership', href: '#leadership' },
  { label: 'FAQ', href: '#faq' },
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
  ...conceptHighlights.map((h) => ({
    title: h.title,
    group: 'Highlight',
    detail: h.summary,
    href: h.href,
  })),
  ...principles.map((pr) => ({
    title: `${pr.name} | ${pr.title}`,
    group: 'Philosophy',
    detail: pr.description,
    href: '#principles',
  })),
  {
    title: 'Founding Leadership',
    group: 'Company',
    detail: 'Leadership team, responsibilities, and confirmed profiles',
    href: '#leadership',
  },
  {
    title: 'Insights & Engineering Perspectives',
    group: 'Editorial',
    detail: 'Read published engineering perspectives across AI, software, security, cloud, and data',
    href: '/insights',
  },
  {
    title: 'Business-Specific AI & RAG Assistants',
    group: 'Expertise',
    detail: 'Internal employee knowledge assistants, document-aware RAG, customer support assistants, and API integrations',
    href: '/services/ai-systems#discipline-generative-ai-llm-engineering',
  },
  {
    title: 'Custom Machine Learning & Deep Learning',
    group: 'Expertise',
    detail: 'Dataset preparation, supervised/unsupervised ML, CNNs, RNNs, transfer learning, and predictive modelling',
    href: '/services/ai-systems',
  },
  {
    title: 'Computer Vision & Visual Inspection',
    group: 'Expertise',
    detail: 'Image classification, object detection, segmentation, object tracking, visual QC, and video analytics',
    href: '/services/ai-systems',
  },
  {
    title: 'Generative AI, RAG & MLOps Serving',
    group: 'Expertise',
    detail: 'LLM fine-tuning, citation-locked RAG, multi-agent workflows, experiment tracking, and drift monitoring',
    href: '/services/ai-systems',
  },
  {
    title: 'Technical Expertise & Stack',
    group: 'Expertise',
    detail: 'AI/ML, Deep Learning, Computer Vision, API-first architecture, ETL pipelines, Docker & Kubernetes, CI/CD',
    href: '#technology',
  },
  {
    title: 'Why Choose Zentaro & Objectives',
    group: 'Company',
    detail: 'Integrated capabilities, business-oriented engineering, company objectives, and audience fit',
    href: '#why-zentaro',
  },
  {
    title: 'Frequently Asked Questions',
    group: 'Support',
    detail: 'Common questions on custom software, AI integration, startup fit, ongoing support, and onboarding',
    href: '#faq',
  },
]

export const navigationIcon = Compass
