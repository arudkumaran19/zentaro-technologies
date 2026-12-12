export interface KnowledgeServiceDiscipline {
  title: string
  summary: string
  items: string[]
}

export interface KnowledgeService {
  slug: string
  title: string
  tagline: string
  summary: string
  capabilities: string[]
  applications: string[]
  value: string
  disciplines: KnowledgeServiceDiscipline[]
}

export const COMPANY_KNOWLEDGE = {
  name: 'Zentaro Technologies',
  shortName: 'Zentaro',
  primaryTagline: "Engineering Intelligence. Building What's Next.",
  supportingTagline: 'Everything Digital. One Technology Partner.',
  valueProposition:
    'One technology partner connecting strategy, engineering, intelligence and digital execution.',
  location: 'Sri Lanka (Asia/Colombo, UTC+5:30), serving clients globally through remote digital engineering engagements.',
  contactEmail: 'arudkumaranv@gmail.com',
  whoWeServe: [
    'Startups & entrepreneurs',
    'Small & medium-sized enterprises',
    'Growing businesses',
    'Established organisations',
    'Enterprise teams',
    'Digital transformation initiatives',
    'External technology partners',
  ],
  objectives: [
    'Make advanced technology more accessible to businesses.',
    'Build reliable and scalable digital products.',
    'Help organisations improve operational efficiency.',
    'Apply AI to meaningful real-world challenges.',
    'Encourage responsible and practical technology adoption.',
    'Build long-term relationships with clients.',
    'Continuously improve the quality of our solutions.',
  ],
  philosophies: [
    {
      number: '01',
      name: 'KAIZEN',
      title: 'Continuous Improvement',
      summary:
        'Progress comes from consistently improving how we think, work and build, valuing learning and refinement over standing still.',
    },
    {
      number: '02',
      name: 'KODAWARI',
      title: 'Dedication to Excellence',
      summary:
        'Quality is found in the details; we approach every challenge with precision and a commitment to building dependable solutions.',
    },
    {
      number: '03',
      name: 'KIZUNA',
      title: 'Connection and Trust',
      summary:
        'Strong outcomes are built through strong relationships grounded in transparency, collaboration and accountability.',
    },
    {
      number: '04',
      name: 'GAMAN',
      title: 'Resilience and Perseverance',
      summary:
        'Meaningful engineering requires discipline, adaptability and steady determination through complex technical challenges.',
    },
  ],
  approachSteps: [
    {
      n: '01',
      title: 'Discover',
      desc: 'Understand the client business, objectives, existing systems, challenges and requirements.',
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
  ],
  industries: [
    {
      id: 'banking',
      title: 'Banking & Financial Services',
      summary: 'Financial platforms, anomaly pattern detection, secure integrations, and workflow automation.',
      applications: [
        'Fraud & anomaly pattern detection',
        'Document & KYC extraction',
        'Financial platforms & integrations',
        'Automated operational reporting',
      ],
    },
    {
      id: 'healthcare',
      title: 'Healthcare & Life Sciences',
      summary: 'Healthcare applications, non-diagnostic imaging/triage support, and structured data management.',
      applications: [
        'Medical workflow & intake triage support',
        'Structured imaging & document indexing',
        'Appointment platforms',
        'Privacy-conscious record portals',
      ],
    },
    {
      id: 'education',
      title: 'Education & EdTech',
      summary: 'Learning platforms, adaptive ML insights, student management, and RAG study assistants.',
      applications: [
        'Learning & student management platforms',
        'Curriculum-grounded AI study assistants (RAG)',
        'Predictive learner engagement signals',
      ],
    },
    {
      id: 'retail',
      title: 'Retail & E-commerce',
      summary: 'POS systems, inventory forecasting, visual catalogue tagging, and unified e-commerce.',
      applications: [
        'POS & omnichannel e-commerce platforms',
        'Visual product tagging & catalogue search (CV)',
        'Demand & stock forecasting models (ML)',
        'Customer behaviour analytics',
      ],
    },
    {
      id: 'manufacturing',
      title: 'Manufacturing',
      summary: 'Automated visual inspection, predictive maintenance signals, and production monitoring.',
      applications: [
        'Automated visual defect inspection (CV)',
        'Predictive maintenance anomaly scoring (ML)',
        'Production throughput monitoring',
        'Operational workflow automation',
      ],
    },
    {
      id: 'agriculture',
      title: 'Agriculture & Food Technology',
      summary: 'Agricultural data systems, visual grading support, yield forecasting, and supply traceability.',
      applications: [
        'Crop & produce visual quality screening (CV)',
        'Yield & harvest demand forecasting (ML)',
        'Supply-chain & batch traceability platforms',
        'Agricultural production management',
      ],
    },
    {
      id: 'professional-services',
      title: 'Professional Services',
      summary: 'Client portals, citation-grounded knowledge search, and intelligent document workflows.',
      applications: [
        'Client portals & workflow automation',
        'Document classification & OCR extraction',
        'Citation-backed RAG knowledge search',
      ],
    },
    {
      id: 'startups',
      title: 'Startups & SMEs',
      summary: 'MVP development, custom AI/ML product features, SaaS platforms, and automation.',
      applications: [
        'Custom AI & ML product capabilities',
        'MVP & SaaS platform engineering',
        'Business process automation',
        'Digital transformation foundations',
      ],
    },
  ],
  services: [
    {
      slug: 'ai-systems',
      title: 'AI & ML Intelligent Systems',
      tagline: 'Applied AI engineering across custom machine learning, deep learning, computer vision, LLMs, and agents.',
      summary:
        'Custom machine learning and deep learning models, computer vision, Generative AI, business-specific AI assistants, agents, predictive analytics, and MLOps workflows.',
      capabilities: [
        'Custom AI model development',
        'Dataset preparation, curation & training',
        'Supervised & unsupervised learning',
        'Deep learning (CNNs, RNNs & transfer learning)',
        'Computer vision, image classification, object detection & segmentation',
        'Automated visual inspection & quality control',
        'Generative AI & fine-tuned LLM applications',
        'Retrieval-Augmented Generation (RAG)',
        'Business-specific AI assistants & multi-agent workflows',
        'Predictive analytics & model evaluation / MLOps',
      ],
      applications: [
        'Internal employee knowledge assistants',
        'Document-aware RAG information retrieval',
        'Automated visual inspection & quality control',
        'Demand, churn & predictive modelling',
        'Fraud & anomaly pattern detection',
      ],
      value:
        'Deliver practical, reliable AI systems built around relevant business data, measurable evaluation and appropriate human oversight.',
      disciplines: [
        {
          title: 'Custom AI & Machine Learning',
          summary: 'Custom statistical and machine learning models trained on domain data with clear validation criteria.',
          items: [
            'Custom AI model development',
            'Dataset preparation, cleaning, curation & validation',
            'Supervised & unsupervised learning',
            'Classification, regression & clustering',
            'Predictive analytics, forecasting & feature engineering',
          ],
        },
        {
          title: 'Deep Learning Engineering',
          summary: 'Neural network architectures selected and adapted for complex visual, temporal, and structured inputs.',
          items: [
            'Custom neural network design',
            'Convolutional Neural Networks (CNNs) & sequence models (RNNs)',
            'Transfer learning & domain adaptation',
            'Cross-validation & latency optimisation',
          ],
        },
        {
          title: 'Computer Vision Systems',
          summary: 'Automated image and video understanding tailored for inspection, recognition, and operational safety.',
          items: [
            'Image classification & object detection',
            'Semantic & instance segmentation',
            'Multi-object tracking',
            'Automated visual inspection & optical extraction',
          ],
        },
        {
          title: 'Generative AI & LLM Engineering',
          summary:
            'Business-specific AI assistants, document-aware RAG systems, and domain-adapted models with grounded evaluation.',
          items: [
            'Generative AI & LLM application engineering',
            'Fine-tuning & model adaptation',
            'Retrieval-Augmented Generation (RAG)',
            'Business-specific employee & customer assistants',
          ],
        },
        {
          title: 'AI Agents & Workflow Automation',
          summary: 'Assistants and structured multi-step agents integrated with existing business APIs and human oversight.',
          items: [
            'Intelligent agents integrated with ERPs, CRMs & APIs',
            'Multi-step tool-calling & workflow coordination',
            'Guardrails, audit trails & human-in-the-loop sign-off',
          ],
        },
        {
          title: 'Data, Model Engineering & MLOps',
          summary: 'Reproducible pipelines taking models from curated training runs to monitored production APIs.',
          items: [
            'Reproducible training & evaluation pipelines',
            'Dataset versioning & experiment tracking',
            'Model serving & drift monitoring',
          ],
        },
      ],
    },
    {
      slug: 'software-engineering',
      title: 'Software Engineering',
      tagline: 'Custom web, mobile, and backend application engineering with clean API architecture.',
      summary:
        'Custom web, mobile, and backend application engineering with clean API contracts, automated testing, and maintainable modular architecture.',
      capabilities: [
        'Software & API architecture',
        'Frontend & client engineering (web, mobile, POS, portals)',
        'Backend & business workflow systems',
        'SaaS platforms & enterprise portals',
        'Database architecture & persistence',
        'Legacy modernisation & quality assurance',
      ],
      applications: [
        'Custom B2B web & mobile platforms',
        'REST & API integration layers',
        'Internal workflow & operations portals',
      ],
      value: 'Deliver resilient, well-structured software systems designed for clarity, performance, and long-term maintainability.',
      disciplines: [],
    },
    {
      slug: 'data-analytics',
      title: 'Data & Analytics',
      tagline: 'Data pipelines, warehousing, BI reporting, and ML-ready governance.',
      summary:
        'Data preparation, ETL pipelines, analytical modelling, business intelligence reporting, and decision-support analytics built for operational clarity.',
      capabilities: [
        'Data engineering & ETL pipelines',
        'Data warehousing & analytical modelling',
        'Business intelligence & decision dashboards',
        'Data governance & ML dataset readiness',
      ],
      applications: [
        'Executive operational dashboards',
        'Automated pipeline consolidation',
        'Curated datasets for predictive and ML models',
      ],
      value: 'Turn fragmented operational data into consistent, trustworthy metrics and clean analytical datasets.',
      disciplines: [],
    },
    {
      slug: 'cybersecurity',
      title: 'Cybersecurity',
      tagline: 'Security-minded engineering, identity governance, and risk reviews.',
      summary:
        'Security-minded application and API architecture, identity and access foundations, data protection, and pre-production risk reviews.',
      capabilities: [
        'Security architecture & risk reviews',
        'Application & API security controls',
        'Identity & access governance (IAM & RBAC)',
        'Data protection & security monitoring',
      ],
      applications: [
        'Pre-release application security assessments',
        'Role-based access control architecture',
        'Privacy-aware data handling',
      ],
      value: 'Embed defence-in-depth engineering and access governance early in the delivery lifecycle.',
      disciplines: [],
    },
    {
      slug: 'cloud-devops',
      title: 'Cloud & DevOps',
      tagline: 'Cloud architecture, CI/CD release workflows, and production reliability.',
      summary:
        'Cloud-ready infrastructure design, containerisation, automated CI/CD release workflows, and operational observability.',
      capabilities: [
        'Cloud architecture & migration',
        'Containerisation & workload orchestration',
        'CI/CD & automated release pipelines',
        'Observability, backups & reliability engineering',
      ],
      applications: [
        'Automated build and deployment pipelines',
        'Resilient application & model hosting',
        'Zero-downtime release verification',
      ],
      value: 'Maintain predictable, observable production environments supporting software and AI workloads.',
      disciplines: [],
    },
    {
      slug: 'digital-growth',
      title: 'Digital Growth',
      tagline: 'Technical SEO, AI search readiness, and conversion-focused web engineering.',
      summary:
        'Search visibility, technical SEO/AEO/GEO foundations, digital channel structure, and conversion-focused user journeys.',
      capabilities: [
        'Technical SEO, AEO & GEO architecture',
        'Digital strategy & brand positioning',
        'Conversion UX & website performance optimisation',
        'Consent-aware digital performance analytics',
      ],
      applications: [
        'Structured Schema.org and crawler architecture',
        'Core Web Vitals optimisation',
        'Privacy-first analytics instrumentation',
      ],
      value: 'Improve organic and AI-powered discoverability with technically accurate architecture rather than gimmicks.',
      disciplines: [],
    },
    {
      slug: 'design-consulting',
      title: 'Design & Consulting',
      tagline: 'Product discovery, UX/UI architecture, and digital transformation strategy.',
      summary:
        'Product discovery, UX/UI architecture, requirements clarity, and pragmatic technology transformation roadmaps.',
      capabilities: [
        'Product discovery & requirements engineering',
        'UX/UI architecture & design systems',
        'Technology strategy & feasibility consulting',
        'Digital transformation roadmaps',
      ],
      applications: [
        'Executive technical feasibility assessments',
        'Accessible cross-device UI architectures',
        'Phased digital modernisation planning',
      ],
      value: 'Align business goals, user experience, and engineering trade-offs before implementation begins.',
      disciplines: [],
    },
  ] satisfies KnowledgeService[],
}
