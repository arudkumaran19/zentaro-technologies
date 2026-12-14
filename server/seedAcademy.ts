export interface SeedAcademyCategory {
  slug: string
  name: string
  description: string
  iconName: string
  sortOrder: number
}

export interface SeedAcademyCourse {
  categorySlug: string
  slug: string
  title: string
  shortDescription: string
  skillLevel: string
  intendedAudience: string
  learningTopics: string[]
  deliveryModes: Array<'self_paced' | 'instructor_paced'>
  sortOrder: number
}

export const INITIAL_ACADEMY_CATEGORIES: SeedAcademyCategory[] = [
  {
    slug: 'ai-machine-learning',
    name: 'Artificial Intelligence & Machine Learning',
    description:
      'Applied artificial intelligence, machine learning foundations, custom model engineering, computer vision, and agentic workflows.',
    iconName: 'Cpu',
    sortOrder: 1,
  },
  {
    slug: 'software-engineering',
    name: 'Software Engineering',
    description:
      'Foundational programming, full-stack web applications, backend API design, software architecture, and clean engineering practices.',
    iconName: 'Code2',
    sortOrder: 2,
  },
  {
    slug: 'data-engineering-analytics',
    name: 'Data Engineering & Analytics',
    description:
      'Relational databases, analytical Python workflows, business intelligence, ETL pipelines, and data warehousing systems.',
    iconName: 'Database',
    sortOrder: 3,
  },
  {
    slug: 'cybersecurity',
    name: 'Cybersecurity',
    description:
      'Security-minded engineering, web application security, identity governance, and operational security monitoring.',
    iconName: 'ShieldCheck',
    sortOrder: 4,
  },
  {
    slug: 'cloud-devops-infrastructure',
    name: 'Cloud, DevOps & Infrastructure',
    description:
      'Linux and networking fundamentals, containerisation, Kubernetes orchestration, CI/CD automation, and cloud architecture.',
    iconName: 'CloudCog',
    sortOrder: 5,
  },
  {
    slug: 'product-uiux-design',
    name: 'Product, UI/UX & Design',
    description:
      'Human-centred interface design, prototyping in Figma, product discovery, responsive layouts, and delivery workflows.',
    iconName: 'Palette',
    sortOrder: 6,
  },
  {
    slug: 'business-technology',
    name: 'Business Technology',
    description:
      'Practical digital transformation, enterprise AI adoption, workflow automation, and technology delivery leadership.',
    iconName: 'Briefcase',
    sortOrder: 7,
  },
]

export const INITIAL_ACADEMY_COURSES: SeedAcademyCourse[] = [
  // Artificial Intelligence & Machine Learning
  {
    categorySlug: 'ai-machine-learning',
    slug: 'python-for-ai-and-machine-learning',
    title: 'Python for AI and Machine Learning',
    shortDescription:
      'Core Python programming patterns, numerical computing, and data preparation workflows used in AI and machine learning systems.',
    skillLevel: 'Foundational',
    intendedAudience: 'Students and developers transitioning into AI engineering',
    learningTopics: ['Python data structures', 'NumPy and vectorised operations', 'DataFrames with pandas', 'Reproducible environments'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 1,
  },
  {
    categorySlug: 'ai-machine-learning',
    slug: 'machine-learning-foundations',
    title: 'Machine Learning Foundations',
    shortDescription:
      'Supervised and unsupervised learning principles, feature engineering, model evaluation metrics, and practical baseline modelling.',
    skillLevel: 'Foundational',
    intendedAudience: 'Aspiring ML practitioners and software engineers',
    learningTopics: ['Regression and classification', 'Validation and cross-checking', 'Feature engineering', 'Error analysis'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 2,
  },
  {
    categorySlug: 'ai-machine-learning',
    slug: 'deep-learning-engineering',
    title: 'Deep Learning Engineering',
    shortDescription:
      'Neural network architectures, optimisation techniques, regularisation, and structured training pipelines for modern deep learning.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Engineers with Python and foundational ML experience',
    learningTopics: ['Neural network layers', 'Gradient optimisation', 'Training diagnostics', 'Model regularisation'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 3,
  },
  {
    categorySlug: 'ai-machine-learning',
    slug: 'custom-ai-model-development',
    title: 'Custom AI Model Development',
    shortDescription:
      'Designing, curating datasets for, training, and benchmarking domain-specific AI models tailored to real operational problems.',
    skillLevel: 'Applied',
    intendedAudience: 'Applied AI engineers and technical leads',
    learningTopics: ['Dataset curation and labelling', 'Domain-specific training', 'Baseline vs custom benchmarks', 'Inference packaging'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 4,
  },
  {
    categorySlug: 'ai-machine-learning',
    slug: 'computer-vision',
    title: 'Computer Vision',
    shortDescription:
      'Image classification, object detection, segmentation, and visual inspection pipelines for practical real-world applications.',
    skillLevel: 'Intermediate',
    intendedAudience: 'ML engineers and software builders working with visual data',
    learningTopics: ['Image preprocessing', 'Classification and detection', 'Segmentation concepts', 'Visual evaluation'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 5,
  },
  {
    categorySlug: 'ai-machine-learning',
    slug: 'generative-ai-and-llm-applications',
    title: 'Generative AI and LLM Applications',
    shortDescription:
      'Building reliable applications with large language models, Retrieval-Augmented Generation (RAG), structured outputs, and guardrails.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Software engineers and product builders integrating LLMs',
    learningTopics: ['Prompt and context architecture', 'Retrieval-Augmented Generation', 'Output validation', 'Evaluation harnesses'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 6,
  },
  {
    categorySlug: 'ai-machine-learning',
    slug: 'ai-agents-and-automation',
    title: 'AI Agents and Automation',
    shortDescription:
      'Designing tool-using AI agents, human-in-the-loop checkpoints, and dependable workflow automation for business operations.',
    skillLevel: 'Applied',
    intendedAudience: 'Engineers and automation architects',
    learningTopics: ['Tool-calling patterns', 'Workflow orchestration', 'Safety boundaries', 'Human approval checkpoints'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 7,
  },
  {
    categorySlug: 'ai-machine-learning',
    slug: 'mlops-and-model-deployment',
    title: 'MLOps and Model Deployment',
    shortDescription:
      'Versioning datasets and models, serving predictions reliably, monitoring drift, and maintaining production AI lifecycles.',
    skillLevel: 'Applied',
    intendedAudience: 'ML engineers and DevOps practitioners',
    learningTopics: ['Model versioning', 'Serving APIs', 'Drift and latency monitoring', 'Automated retraining workflows'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 8,
  },

  // Software Engineering
  {
    categorySlug: 'software-engineering',
    slug: 'programming-fundamentals',
    title: 'Programming Fundamentals',
    shortDescription:
      'Core computational thinking, control flow, modular functions, data structures, and problem-solving habits for beginners.',
    skillLevel: 'Foundational',
    intendedAudience: 'Students and career-switchers starting in software development',
    learningTopics: ['Control flow and logic', 'Functions and modularity', 'Core data structures', 'Debugging basics'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 1,
  },
  {
    categorySlug: 'software-engineering',
    slug: 'python-development',
    title: 'Python Development',
    shortDescription:
      'Writing clean, maintainable Python applications covering object-oriented design, packaging, testing, and automation.',
    skillLevel: 'Foundational',
    intendedAudience: 'Beginners and developers building backend or scripting skills',
    learningTopics: ['Clean Python idioms', 'Modules and packaging', 'Error handling', 'Automated unit testing'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 2,
  },
  {
    categorySlug: 'software-engineering',
    slug: 'java-and-spring-boot',
    title: 'Java and Spring Boot',
    shortDescription:
      'Enterprise backend development with modern Java, Spring Boot services, relational persistence, and production configuration.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Backend developers and enterprise engineering students',
    learningTopics: ['Java fundamentals', 'Spring Boot REST services', 'Data persistence', 'Service testing'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 3,
  },
  {
    categorySlug: 'software-engineering',
    slug: 'full-stack-web-development',
    title: 'Full-Stack Web Development',
    shortDescription:
      'End-to-end web engineering combining semantic frontend interfaces, TypeScript state management, APIs, and databases.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Aspiring full-stack developers and frontend builders',
    learningTopics: ['Modern frontend components', 'API integration', 'Authentication flows', 'Deployment fundamentals'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 4,
  },
  {
    categorySlug: 'software-engineering',
    slug: 'backend-and-api-engineering',
    title: 'Backend and API Engineering',
    shortDescription:
      'Designing predictable RESTful APIs, validation contracts, rate limiting, caching, and resilient server-side architectures.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Backend engineers and full-stack developers',
    learningTopics: ['API contract design', 'Input validation', 'Auth and rate limiting', 'Observability'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 5,
  },
  {
    categorySlug: 'software-engineering',
    slug: 'software-architecture',
    title: 'Software Architecture',
    shortDescription:
      'Structuring maintainable systems, defining module boundaries, managing technical trade-offs, and planning scalable evolution.',
    skillLevel: 'Applied',
    intendedAudience: 'Mid-to-senior developers and technical leads',
    learningTopics: ['Modular boundaries', 'Domain modelling', 'Integration patterns', 'Reliability trade-offs'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 6,
  },
  {
    categorySlug: 'software-engineering',
    slug: 'software-testing-and-clean-code',
    title: 'Software Testing and Clean Code',
    shortDescription:
      'Writing readable, refactorable code backed by unit, integration, and end-to-end automated verification suites.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Software engineers focused on code quality and reliability',
    learningTopics: ['Readable code structure', 'Unit and integration testing', 'Mocking boundaries', 'Refactoring safely'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 7,
  },

  // Data Engineering & Analytics
  {
    categorySlug: 'data-engineering-analytics',
    slug: 'sql-and-database-engineering',
    title: 'SQL and Database Engineering',
    shortDescription:
      'Relational schema design, complex analytical SQL queries, indexing strategies, and transactional data integrity.',
    skillLevel: 'Foundational',
    intendedAudience: 'Developers, analysts, and aspiring data engineers',
    learningTopics: ['Schema normalisation', 'Joins and window functions', 'Indexing fundamentals', 'Query performance'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 1,
  },
  {
    categorySlug: 'data-engineering-analytics',
    slug: 'data-analytics-with-python',
    title: 'Data Analytics with Python',
    shortDescription:
      'Cleaning, exploring, and interpreting real-world operational datasets using Python analytical libraries.',
    skillLevel: 'Foundational',
    intendedAudience: 'Analysts and professionals working with business datasets',
    learningTopics: ['Data cleaning', 'Exploratory analysis', 'Aggregation and cohorting', 'Analytical reporting'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 2,
  },
  {
    categorySlug: 'data-engineering-analytics',
    slug: 'business-intelligence',
    title: 'Business Intelligence',
    shortDescription:
      'Translating operational metrics into structured KPI frameworks, semantic data models, and executive reporting.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Business analysts and operations specialists',
    learningTopics: ['KPI definition', 'Semantic modelling', 'Decision-support dashboards', 'Data governance'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 3,
  },
  {
    categorySlug: 'data-engineering-analytics',
    slug: 'data-engineering-and-etl',
    title: 'Data Engineering and ETL',
    shortDescription:
      'Building reliable extract, transform, and load pipelines with schema validation, idempotency, and pipeline monitoring.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Software and data engineers building data pipelines',
    learningTopics: ['Batch and incremental ETL', 'Data quality checks', 'Orchestration patterns', 'Pipeline observability'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 4,
  },
  {
    categorySlug: 'data-engineering-analytics',
    slug: 'data-warehousing',
    title: 'Data Warehousing',
    shortDescription:
      'Dimensional modelling, star schemas, partitioning, and analytical storage design for growing enterprise datasets.',
    skillLevel: 'Applied',
    intendedAudience: 'Data engineers and analytics architects',
    learningTopics: ['Dimensional modelling', 'Slowly changing dimensions', 'Partitioning and clustering', 'Cost-aware queries'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 5,
  },
  {
    categorySlug: 'data-engineering-analytics',
    slug: 'data-visualisation',
    title: 'Data Visualisation',
    shortDescription:
      'Communicating quantitative findings clearly through accurate chart selection, visual hierarchy, and honest storytelling.',
    skillLevel: 'Foundational',
    intendedAudience: 'Analysts, product managers, and technical communicators',
    learningTopics: ['Chart selection', 'Visual hierarchy', 'Avoiding distortion', 'Interactive reporting'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 6,
  },

  // Cybersecurity
  {
    categorySlug: 'cybersecurity',
    slug: 'cybersecurity-foundations',
    title: 'Cybersecurity Foundations',
    shortDescription:
      'Core security principles, threat modelling, network defence concepts, cryptography basics, and risk awareness.',
    skillLevel: 'Foundational',
    intendedAudience: 'Students, IT staff, and developers entering security',
    learningTopics: ['CIA triad and risk', 'Threat modelling', 'Network fundamentals', 'Security hygiene'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 1,
  },
  {
    categorySlug: 'cybersecurity',
    slug: 'secure-software-development',
    title: 'Secure Software Development',
    shortDescription:
      'Embedding security into the software lifecycle through input validation, secret management, dependency hygiene, and code review.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Software developers and engineering teams',
    learningTopics: ['Secure coding practices', 'Secret management', 'Dependency auditing', 'Security code review'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 2,
  },
  {
    categorySlug: 'cybersecurity',
    slug: 'web-application-security',
    title: 'Web Application Security',
    shortDescription:
      'Understanding and defending against OWASP Top 10 risks, injection flaws, broken access control, and CSRF/XSS vulnerabilities.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Web developers and application security learners',
    learningTopics: ['OWASP Top 10', 'Session and cookie hardening', 'XSS and CSRF defence', 'Security headers'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 3,
  },
  {
    categorySlug: 'cybersecurity',
    slug: 'identity-and-access-management',
    title: 'Identity and Access Management',
    shortDescription:
      'Designing authentication, role-based access control (RBAC), least-privilege policies, and auditable session lifecycles.',
    skillLevel: 'Applied',
    intendedAudience: 'Security engineers and backend architects',
    learningTopics: ['Authentication protocols', 'RBAC and least privilege', 'Session lifecycle security', 'Audit logging'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 4,
  },
  {
    categorySlug: 'cybersecurity',
    slug: 'security-monitoring-and-incident-response',
    title: 'Security Monitoring and Incident Response',
    shortDescription:
      'Log analysis, anomaly detection, structured incident triage, containment workflows, and post-incident review.',
    skillLevel: 'Applied',
    intendedAudience: 'Operations engineers and aspiring security analysts',
    learningTopics: ['Telemetry and log triage', 'Alerting fundamentals', 'Containment playbooks', 'Post-incident review'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 5,
  },

  // Cloud, DevOps & Infrastructure
  {
    categorySlug: 'cloud-devops-infrastructure',
    slug: 'linux-and-networking-foundations',
    title: 'Linux and Networking Foundations',
    shortDescription:
      'Essential Linux shell administration, process management, DNS, HTTP/TLS, and troubleshooting for cloud infrastructure.',
    skillLevel: 'Foundational',
    intendedAudience: 'Developers and aspiring DevOps engineers',
    learningTopics: ['Linux filesystem and shell', 'Processes and systemd', 'DNS, TCP/IP, and TLS', 'Network diagnostics'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 1,
  },
  {
    categorySlug: 'cloud-devops-infrastructure',
    slug: 'docker-and-containerisation',
    title: 'Docker and Containerisation',
    shortDescription:
      'Packaging applications cleanly with multi-stage Dockerfiles, container networking, volumes, and local compose environments.',
    skillLevel: 'Foundational',
    intendedAudience: 'Developers and infrastructure engineers',
    learningTopics: ['Container isolation', 'Multi-stage builds', 'Compose workflows', 'Image security basics'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 2,
  },
  {
    categorySlug: 'cloud-devops-infrastructure',
    slug: 'kubernetes',
    title: 'Kubernetes',
    shortDescription:
      'Container orchestration fundamentals covering pods, deployments, services, configuration, and resilient workload scaling.',
    skillLevel: 'Intermediate',
    intendedAudience: 'DevOps engineers and platform builders',
    learningTopics: ['Pods and deployments', 'Services and ingress', 'ConfigMaps and secrets', 'Health probes'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 3,
  },
  {
    categorySlug: 'cloud-devops-infrastructure',
    slug: 'cicd-engineering',
    title: 'CI/CD Engineering',
    shortDescription:
      'Automating build, test, security scanning, and zero-downtime deployment pipelines for reliable software delivery.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Software and DevOps engineers',
    learningTopics: ['Automated test gates', 'Artifact management', 'Deployment strategies', 'Pipeline security'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 4,
  },
  {
    categorySlug: 'cloud-devops-infrastructure',
    slug: 'cloud-architecture',
    title: 'Cloud Architecture',
    shortDescription:
      'Designing reliable, cost-aware, and secure cloud topologies across compute, storage, edge networking, and managed databases.',
    skillLevel: 'Applied',
    intendedAudience: 'Cloud engineers and technical architects',
    learningTopics: ['High availability design', 'Edge and CDN caching', 'Database reliability', 'Cost governance'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 5,
  },
  {
    categorySlug: 'cloud-devops-infrastructure',
    slug: 'infrastructure-monitoring',
    title: 'Infrastructure Monitoring',
    shortDescription:
      'Implementing metrics, structured logging, distributed tracing, and actionable alerting across production systems.',
    skillLevel: 'Intermediate',
    intendedAudience: 'SRE, DevOps, and backend engineering teams',
    learningTopics: ['Metrics and SLIs', 'Structured logging', 'Alert fatigue reduction', 'Incident dashboards'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 6,
  },

  // Product, UI/UX & Design
  {
    categorySlug: 'product-uiux-design',
    slug: 'uiux-design-foundations',
    title: 'UI/UX Design Foundations',
    shortDescription:
      'Core usability principles, information architecture, visual hierarchy, typography, and accessible interface design.',
    skillLevel: 'Foundational',
    intendedAudience: 'Aspiring UI/UX designers and frontend developers',
    learningTopics: ['Information architecture', 'Typography and spacing', 'Accessibility (WCAG)', 'Usability heuristics'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 1,
  },
  {
    categorySlug: 'product-uiux-design',
    slug: 'figma-and-prototyping',
    title: 'Figma and Prototyping',
    shortDescription:
      'Building reusable component libraries, design tokens, auto-layout systems, and interactive prototypes in Figma.',
    skillLevel: 'Foundational',
    intendedAudience: 'Designers and product teams standardising UI systems',
    learningTopics: ['Auto-layout and grids', 'Design tokens and variables', 'Component variants', 'Interactive flows'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 2,
  },
  {
    categorySlug: 'product-uiux-design',
    slug: 'product-discovery',
    title: 'Product Discovery',
    shortDescription:
      'Validating user problems, mapping customer journeys, scoping MVPs, and aligning product decisions with real outcomes.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Product builders, founders, and UX practitioners',
    learningTopics: ['User interviews', 'Problem framing', 'Journey mapping', 'Scope prioritisation'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 3,
  },
  {
    categorySlug: 'product-uiux-design',
    slug: 'responsive-web-design',
    title: 'Responsive Web Design',
    shortDescription:
      'Crafting fluid layouts, mobile-first navigation, touch-accessible controls, and cross-viewport consistency.',
    skillLevel: 'Foundational',
    intendedAudience: 'Web designers and frontend engineers',
    learningTopics: ['Fluid grids and breakpoints', 'Mobile-first ergonomics', 'Touch target sizing', 'Overflow prevention'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 4,
  },
  {
    categorySlug: 'product-uiux-design',
    slug: 'product-development-workflows',
    title: 'Product Development Workflows',
    shortDescription:
      'Bridging design and engineering through structured handoffs, component parity, design QA, and iterative releases.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Designers, developers, and product managers',
    learningTopics: ['Design-to-code handoff', 'Component specifications', 'Design QA reviews', 'Iterative shipping'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 5,
  },

  // Business Technology
  {
    categorySlug: 'business-technology',
    slug: 'digital-transformation',
    title: 'Digital Transformation',
    shortDescription:
      'Practical frameworks for modernising business operations, replacing fragmented spreadsheets, and adopting dependable software.',
    skillLevel: 'Foundational',
    intendedAudience: 'Business leaders, operations managers, and founders',
    learningTopics: ['Operational readiness', 'Legacy modernisation', 'Change management', 'Measuring ROI'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 1,
  },
  {
    categorySlug: 'business-technology',
    slug: 'ai-adoption-for-businesses',
    title: 'AI Adoption for Businesses',
    shortDescription:
      'Evaluating where AI adds measurable value, managing data readiness and privacy, and piloting responsible AI workflows.',
    skillLevel: 'Foundational',
    intendedAudience: 'Decision-makers, managers, and SMEs exploring AI',
    learningTopics: ['Use-case evaluation', 'Data readiness', 'Privacy and governance', 'Pilot-to-production planning'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 2,
  },
  {
    categorySlug: 'business-technology',
    slug: 'business-process-automation',
    title: 'Business Process Automation',
    shortDescription:
      'Mapping repetitive operational workflows, integrating internal tools, and automating approvals without losing oversight.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Operations leads, analysts, and business technologists',
    learningTopics: ['Workflow mapping', 'API and webhook automation', 'Exception handling', 'Auditability'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 3,
  },
  {
    categorySlug: 'business-technology',
    slug: 'technology-project-management',
    title: 'Technology Project Management',
    shortDescription:
      'Planning software and AI deliveries, managing scope and technical risks, and coordinating cross-functional teams.',
    skillLevel: 'Intermediate',
    intendedAudience: 'Project leads, coordinators, and engineering managers',
    learningTopics: ['Milestone scoping', 'Risk management', 'Stakeholder alignment', 'Delivery cadence'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 4,
  },
  {
    categorySlug: 'business-technology',
    slug: 'ai-productivity-and-applications',
    title: 'AI Productivity and Applications',
    shortDescription:
      'Applying modern AI tools thoughtfully across research, documentation, analysis, and day-to-day knowledge work.',
    skillLevel: 'Foundational',
    intendedAudience: 'Professionals, students, and cross-functional teams',
    learningTopics: ['Structured prompting', 'Verification and fact-checking', 'Workflow integration', 'Responsible usage'],
    deliveryModes: ['self_paced', 'instructor_paced'],
    sortOrder: 5,
  },
]
