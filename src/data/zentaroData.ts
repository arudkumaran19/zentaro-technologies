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
  offerings: string[]
  applications: string[]
  value: string
  diagramKind: 'ai' | 'software' | 'data' | 'security' | 'cloud' | 'growth' | 'consulting'
  image: string
  imageSrcSet: string
  imageAlt: string
  imageCaption: string
  imagePosition?: string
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
      'Everything Digital. One Technology Partner. We bring together AI systems, software engineering, data, cybersecurity, cloud, and digital solutions to help businesses build, modernise, and scale.',
    primaryLabel: 'Explore Capabilities',
    primaryHref: '#capabilities',
    secondaryLabel: 'Discuss a Project',
    secondaryHref: '#contact',
    sceneTag: 'Zentaro Core · Integrated Technology Partner',
  },
  {
    id: 'applied-ai',
    headlineTop: 'Applied AI Built Around',
    headlineBottom: 'Human Judgement.',
    summary:
      'From RAG knowledge assistants and multi-agent systems to intelligent workflow automation, we integrate practical AI around real operational context with people in control.',
    primaryLabel: 'View AI Systems',
    primaryHref: '#capabilities',
    secondaryLabel: 'Read AI Perspectives',
    secondaryHref: '/insights/where-ai-removes-friction-and-where-people-stay-in-control',
    sceneTag: 'Applied AI · Retrieval & Workflow Automation',
  },
  {
    id: 'security-first',
    headlineTop: 'Security-Minded Systems.',
    headlineBottom: 'Engineered to Evolve.',
    summary:
      'Custom software, API architecture, cloud infrastructure, and identity-first security designed together by one integrated partner from discovery through ongoing improvement.',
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
    line: 'Automate work, extract insights and improve decision-making',
    detail:
      'Developing intelligent solutions that help organisations automate repetitive tasks, extract verified insights from scattered information, and integrate AI responsibly into existing business systems.',
    capabilities: [
      'Machine Learning, Generative AI & Large Language Model (LLM) integrations',
      'AI agents, multi-agent systems & Retrieval-Augmented Generation (RAG)',
      'AI assistants, computer vision, predictive analytics & intelligent workflows',
    ],
    offerings: [
      'Artificial Intelligence solutions',
      'Machine Learning development',
      'Generative AI applications',
      'Large Language Model (LLM) integrations',
      'AI agents and multi-agent systems',
      'Retrieval-Augmented Generation (RAG)',
      'AI-powered chatbots and virtual assistants',
      'Computer vision applications',
      'Predictive analytics',
      'Intelligent workflow automation',
      'AI integration into existing business systems',
    ],
    applications: [
      'Customer support automation',
      'Knowledge management assistants',
      'Document processing',
      'Business process automation',
      'Intelligent search',
      'Predictive business insights',
      'Automated reporting',
      'AI-enabled enterprise applications',
    ],
    value:
      'Reduce manual effort across document processing, customer support, and search, while keeping verifiable sources and human oversight in place.',
    diagramKind: 'ai',
    image: '/images/capabilities/ai-systems.webp',
    imageSrcSet: '/images/capabilities/ai-systems-640w.webp 640w, /images/capabilities/ai-systems.webp 1200w',
    imageAlt: 'Applied AI systems engineer reviewing retrieval pipelines and model evaluation metrics at dual studio displays',
    imageCaption: 'AI & Intelligent Systems',
    imagePosition: '58% 28%',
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
    diagramKind: 'software',
    image: '/images/capabilities/software-engineering.webp',
    imageSrcSet:
      '/images/capabilities/software-engineering-640w.webp 640w, /images/capabilities/software-engineering.webp 1200w',
    imageAlt: 'Two software engineers pair-programming application architecture at a studio workstation',
    imageCaption: 'Software & Platform Engineering',
    imagePosition: '52% 24%',
  },
  {
    id: 'data-analytics',
    n: '03',
    icon: Database,
    title: 'Data & Analytics',
    shortTitle: 'Data',
    line: 'Turn organisational data into structured decision support',
    detail:
      'Transforming disconnected operational data into clean pipelines, data warehouses, visualisations, and predictive models so teams can monitor performance and act with clarity.',
    capabilities: [
      'Data engineering, data pipelines, data integration & data warehousing',
      'Business intelligence, interactive dashboards & data visualisation',
      'Predictive modelling, reporting automation & data strategy consulting',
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
      'Predictive modelling',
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
    diagramKind: 'data',
    image: '/images/capabilities/data-analytics.webp',
    imageSrcSet:
      '/images/capabilities/data-analytics-640w.webp 640w, /images/capabilities/data-analytics.webp 1200w',
    imageAlt: 'Precision brushed-steel optical fiber patch bay with structured cobalt and silver conduits',
    imageCaption: 'Data Pipelines & Warehousing',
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
    diagramKind: 'security',
    image: '/images/capabilities/cybersecurity.webp',
    imageSrcSet:
      '/images/capabilities/cybersecurity-640w.webp 640w, /images/capabilities/cybersecurity.webp 1200w',
    imageAlt: 'Physical enterprise hardware security enclosure behind smoked glass and brushed titanium',
    imageCaption: 'Application & Identity Security',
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
    diagramKind: 'cloud',
    image: '/images/capabilities/cloud-devops.webp',
    imageSrcSet: '/images/capabilities/cloud-devops-640w.webp 640w, /images/capabilities/cloud-devops.webp 1200w',
    imageAlt: 'Symmetrical enterprise cloud data center corridor with matte midnight-navy enclosures and silver busbars',
    imageCaption: 'Cloud Infrastructure & CI/CD',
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
    diagramKind: 'growth',
    image: '/images/capabilities/digital-growth.webp',
    imageSrcSet:
      '/images/capabilities/digital-growth-640w.webp 640w, /images/capabilities/digital-growth.webp 1200w',
    imageAlt: 'Commercial studio setup of unbranded aluminum devices on dark slate against a cobalt architectural backdrop',
    imageCaption: 'Digital Presence & Search Visibility',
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
    diagramKind: 'consulting',
    image: '/images/capabilities/design-consulting.webp',
    imageSrcSet:
      '/images/capabilities/design-consulting-640w.webp 640w, /images/capabilities/design-consulting.webp 1200w',
    imageAlt: 'Engineering consultation desk with steel calipers, architectural scale blocks, and slate workspace',
    imageCaption: 'UI/UX Design & Technology Strategy',
  },
]

export const industries: IndustrySector[] = [
  {
    n: '01',
    id: 'banking',
    icon: Landmark,
    title: 'Banking & Financial Services',
    summary: 'Financial platforms, secure integrations, reporting, and workflow automation.',
    detail:
      'Financial teams require auditable workflows, protected access boundaries, and reliable reporting across internal and customer-facing systems.',
    challenges: 'Fragmented legacy workflows, strict access-control demands, and slow manual reconciliation.',
    relevantCapabilities: [
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'cybersecurity', label: 'Cybersecurity' },
      { id: 'data-analytics', label: 'Data & Analytics' },
    ],
    applications: ['Financial platforms', 'Secure integrations', 'Operational reporting', 'Workflow automation'],
    outcome: 'Stronger data integrity, clearer audit trails, and streamlined internal and customer operations.',
    focusAreas: ['Financial platforms', 'Secure integrations', 'Reporting & automation'],
  },
  {
    n: '02',
    id: 'healthcare',
    icon: HeartPulse,
    title: 'Healthcare & Life Sciences',
    summary: 'Healthcare applications, appointment platforms, and structured data management.',
    detail:
      'Clinical and administrative staff depend on responsive digital tools that simplify scheduling while protecting sensitive records.',
    challenges: 'Administrative scheduling bottlenecks, disconnected patient records, and strict privacy obligations.',
    relevantCapabilities: [
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'data-analytics', label: 'Data & Analytics' },
      { id: 'cybersecurity', label: 'Cybersecurity' },
    ],
    applications: ['Healthcare applications', 'Appointment platforms', 'Structured data management'],
    outcome: 'Smoother patient coordination, reduced intake friction, and disciplined information stewardship.',
    focusAreas: ['Healthcare apps', 'Appointment platforms', 'Data management'],
  },
  {
    n: '03',
    id: 'education',
    icon: GraduationCap,
    title: 'Education & EdTech',
    summary: 'Learning platforms, student management, and AI learning assistants.',
    detail:
      'Educational institutions and EdTech providers benefit from unified learning portals, student administration tools, and guided study support.',
    challenges: 'Manual student administration, fragmented course materials, and high educator support overhead.',
    relevantCapabilities: [
      { id: 'ai-systems', label: 'AI & Intelligent Systems' },
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'design-consulting', label: 'Design & Consulting' },
    ],
    applications: ['Learning platforms', 'Student management systems', 'AI learning assistants'],
    outcome: 'More accessible digital learning experiences and cleaner academic administration workflows.',
    focusAreas: ['Learning platforms', 'Student management', 'AI learning assistants'],
  },
  {
    n: '04',
    id: 'retail',
    icon: ShoppingBag,
    title: 'Retail & E-commerce',
    summary: 'POS systems, inventory management, e-commerce, and customer analytics.',
    detail:
      'Retail operators need in-store point-of-sale tools, inventory visibility, and online storefronts working off the same data.',
    challenges: 'Out-of-sync store and online inventory, manual stock tracking, and limited customer insight.',
    relevantCapabilities: [
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'data-analytics', label: 'Data & Analytics' },
      { id: 'digital-growth', label: 'Digital Growth' },
    ],
    applications: ['POS systems', 'Inventory management', 'E-commerce platforms', 'Customer analytics'],
    outcome: 'Accurate real-time stock visibility, cohesive checkout journeys, and measurable digital growth.',
    focusAreas: ['POS systems', 'Inventory management', 'E-commerce & analytics'],
  },
  {
    n: '05',
    id: 'manufacturing',
    icon: Factory,
    title: 'Manufacturing',
    summary: 'Production monitoring, operational automation, and connected analytics.',
    detail:
      'Industrial teams generate continuous operational records that become far more actionable when unified into clear monitoring views.',
    challenges: 'Siloed floor reporting, delayed exception detection, and manual production handoffs.',
    relevantCapabilities: [
      { id: 'data-analytics', label: 'Data & Analytics' },
      { id: 'ai-systems', label: 'AI & Intelligent Systems' },
      { id: 'cloud-devops', label: 'Cloud & DevOps' },
    ],
    applications: ['Production monitoring', 'Operational automation', 'Performance analytics'],
    outcome: 'Earlier visibility into workflow bottlenecks and cleaner operational coordination.',
    focusAreas: ['Production monitoring', 'Operational automation', 'Analytics'],
  },
  {
    n: '06',
    id: 'agriculture',
    icon: Sprout,
    title: 'Agriculture & Food Technology',
    summary: 'Agricultural data systems, supply-chain platforms, and production management.',
    detail:
      'Food producers and agribusinesses require dependable field data collection, supply-chain tracking, and production oversight.',
    challenges: 'Disconnected field logs, manual supply-chain reconciliation, and limited batch traceability.',
    relevantCapabilities: [
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'data-analytics', label: 'Data & Analytics' },
      { id: 'cloud-devops', label: 'Cloud & DevOps' },
    ],
    applications: ['Agricultural data systems', 'Supply-chain platforms', 'Production management'],
    outcome: 'Clearer field-to-supply visibility and dependable record-keeping across operations.',
    focusAreas: ['Agricultural data systems', 'Supply-chain platforms', 'Production management'],
  },
  {
    n: '07',
    id: 'professional-services',
    icon: Building2,
    title: 'Professional Services',
    summary: 'Client portals, workflow automation, and structured document management.',
    detail:
      'Advisory and service firms rely on smooth client communication, searchable internal knowledge, and reliable document workflows.',
    challenges: 'Repetitive client onboarding steps, scattered project files, and manual document approvals.',
    relevantCapabilities: [
      { id: 'ai-systems', label: 'AI & Intelligent Systems' },
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'cybersecurity', label: 'Cybersecurity' },
    ],
    applications: ['Client portals', 'Workflow automation', 'Document management'],
    outcome: 'Faster knowledge retrieval, structured client collaboration, and dependable access governance.',
    focusAreas: ['Client portals', 'Workflow automation', 'Document management'],
  },
  {
    n: '08',
    id: 'startups',
    icon: Rocket,
    title: 'Startups & SMEs',
    summary: 'MVP development, SaaS platforms, business automation, and digital transformation.',
    detail:
      'Growing teams need focused product foundations, practical automation, and scalable SaaS architecture without unnecessary complexity.',
    challenges: 'Translating early product concepts into dependable software within disciplined budgets and timelines.',
    relevantCapabilities: [
      { id: 'design-consulting', label: 'Design & Consulting' },
      { id: 'software-engineering', label: 'Software Engineering' },
      { id: 'cloud-devops', label: 'Cloud & DevOps' },
    ],
    applications: ['MVP development', 'SaaS platforms', 'Business automation', 'Digital transformation'],
    outcome: 'Faster validated product launches on clean architectural foundations ready to grow.',
    focusAreas: ['MVP development', 'SaaS platforms', 'Business automation'],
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

export const technologyGroups = [
  {
    category: 'AI & intelligent systems',
    tools: ['AI agents & human-in-the-loop', 'Retrieval-Augmented Generation (RAG)', 'LLM integrations', 'Machine learning & automation'],
  },
  {
    category: 'Software & API architecture',
    tools: ['API-first development', 'Microservices & modular backends', 'Scalable SaaS platforms', 'Web & mobile apps'],
  },
  {
    category: 'Data engineering & analytics',
    tools: ['Data pipelines & ETL', 'Data warehousing', 'Business intelligence dashboards', 'Predictive modelling'],
  },
  {
    category: 'Security & cloud delivery',
    tools: ['Secure application architecture', 'Identity & access control', 'Docker & Kubernetes', 'DevOps & CI/CD'],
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
  'Custom software development',
  'AI solution development',
  'Enterprise application development',
  'Technology consulting',
  'Digital transformation projects',
  'Cloud infrastructure projects',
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
    tag: 'APPLIED AI & RAG',
    title: 'Retrieval & human-in-the-loop AI',
    summary: 'Ground LLM workflows and AI agents in verified business data while keeping people in control of decisions.',
    href: '/insights/where-ai-removes-friction-and-where-people-stay-in-control',
    ctaLabel: 'Read essay',
    image: '/images/art/insight-ai.webp',
    imageAlt: 'Obsidian and porcelain monoliths connected by a cobalt optical prism',
  },
  {
    id: 'highlight-modular-systems',
    tag: 'API-FIRST & SAAS',
    title: 'Modular software & enterprise systems',
    summary: 'API-first services, SaaS foundations, and system integrations built to stay understandable as teams grow.',
    href: '/services/software-engineering',
    ctaLabel: 'Explore software',
    image: '/images/capabilities/software-engineering-640w.webp',
    imageAlt: 'Software engineering studio with anodized workstations',
  },
  {
    id: 'highlight-security-delivery',
    tag: 'SECURITY & CLOUD',
    title: 'Secure architecture & CI/CD delivery',
    summary: 'Identity boundaries, vulnerability reviews, containerised cloud hosting, and automated release pipelines.',
    href: '/services/cybersecurity',
    ctaLabel: 'Explore security',
    image: '/images/capabilities/cybersecurity-640w.webp',
    imageAlt: 'Enterprise hardware security enclosure behind smoked glass',
  },
]

export const insights: InsightTheme[] = [
  {
    id: 'ai-friction',
    category: 'AI & AUTOMATION',
    title: 'Where AI removes operational friction, and where people must stay in control',
    desc: 'AI agents, LLMs, Retrieval-Augmented Generation (RAG), and business workflow automation.',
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
      'Zentaro Technologies provides integrated digital engineering and technology solutions across AI & intelligent systems, custom software development, data & analytics, cybersecurity, cloud & DevOps, digital growth, and design & consulting.',
  },
  {
    question: 'Does Zentaro develop custom software and SaaS platforms?',
    answer:
      'Yes. Our software engineering offering covers custom web and mobile applications, enterprise portals, backend APIs, POS systems, booking platforms, workflow tools, legacy modernisation, and scalable SaaS products.',
  },
  {
    question: 'Can Zentaro integrate AI into existing business systems?',
    answer:
      'AI integration is a core service area. Applications include RAG knowledge assistants, document processing, intelligent search, AI-powered workflows, and LLM integrations connected cleanly with human review.',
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
    question: 'Does Zentaro provide ongoing support after launch?',
    answer:
      'Ongoing maintenance, monitoring, optimisation, and continuous improvement are part of our delivery framework, with exact support scopes defined in each project agreement.',
  },
  {
    question: 'How do I start a project?',
    answer:
      'Submit a project enquiry through the website with your contact details and a brief description of the challenge you want to solve, and our team will respond to arrange a discovery discussion.',
  },
]

export const careersPotentialAreas = [
  'AI & Machine Learning',
  'Software Engineering',
  'Web & Mobile Development',
  'Data Engineering & Analytics',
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
    title: 'Technical Expertise & Stack',
    group: 'Expertise',
    detail: 'AI agents, RAG, API-first architecture, microservices, SaaS, Docker & Kubernetes, CI/CD',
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
