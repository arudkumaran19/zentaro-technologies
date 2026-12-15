import { leadership, siteConfig } from '../config/site'
import { CONSENT_VERSION, POLICY_VERSION } from '../lib/consent'

export interface LegalSection {
  id: string
  heading: string
  paragraphs: string[]
  bullets?: string[]
  ctaTarget?: 'preferences' | 'privacy-form' | 'cookies-page'
}

export interface CookieInventoryRow {
  name: string
  provider: string
  purpose: string
  category: 'Strictly Necessary' | 'Functional' | 'Analytics & Performance' | 'Advertising & Targeting'
  storageType: string
  duration: string
  domain: string
  consentRequirement: string
}

export interface ThirdPartyAuditRow {
  service: string
  provider: string
  statusInBuild: string
  purpose: string
  dataShared: string
  consentControl: string
}

export interface JurisdictionAssessment {
  framework: string
  region: string
  applicability: string
  implementedControls: string
  legalReviewRequired: string
}

export const LEGAL_LAST_UPDATED = POLICY_VERSION
export const LEGAL_SCHEMA_VERSION = CONSENT_VERSION

export const COOKIE_INVENTORY: CookieInventoryRow[] = [
  {
    name: 'zentaro_consent_v1',
    provider: 'Zentaro Technologies (First-Party)',
    purpose:
      'Stores your cookie and tracking consent choices, non-identifying random consent ID, schema version, policy version, and timestamp so preferences are honoured across visits.',
    category: 'Strictly Necessary',
    storageType: 'Browser localStorage',
    duration: 'Persistent until cleared or superseded by a policy update',
    domain: 'First-party site origin',
    consentRequirement: 'Not required (strictly necessary to record consent status)',
  },
  {
    name: 'zentaro_session',
    provider: 'Zentaro Technologies (First-Party)',
    purpose:
      'HttpOnly, SameSite=Lax authentication cookie issued strictly when an authorised editor signs in to the /admin CMS Studio. Never set for ordinary public visitors.',
    category: 'Strictly Necessary',
    storageType: 'HTTP Cookie (HttpOnly, SameSite=Lax, Secure over HTTPS)',
    duration:
      '30-minute idle inactivity auto-logout; 24-hour standard session or 7-day Remember Me expiry (or until explicit logout)',
    domain: 'First-party API origin',
    consentRequirement: 'Not required (strictly necessary for authenticated admin sessions)',
  },
  {
    name: 'zentaro_locale_v1',
    provider: 'Zentaro Technologies (First-Party)',
    purpose:
      'Remembers your chosen interface language across visits across all 12 supported locales (EN, SI, TA, JA, ZH, KO, ES, NO, IT, DE, NL, HI) when browsing non-prefixed URLs. Cleared automatically if Functional storage is rejected or withdrawn.',
    category: 'Functional',
    storageType: 'Browser localStorage',
    duration: 'Persistent while Functional consent remains active',
    domain: 'First-party site origin',
    consentRequirement: 'Prior opt-in consent required under Functional category',
  },
  {
    name: 'First-Party Event Telemetry (/api/analytics, /api/analytics/batch)',
    provider: 'Zentaro Technologies (First-Party)',
    purpose:
      'Records aggregate counts of page paths, capability selection, CTA clicks, heatmaps, and non-PII article views into backend SQLite storage. Strips query strings and never logs raw visitor IPs, form text, passwords, keystrokes, or cross-site IDs.',
    category: 'Analytics & Performance',
    storageType: 'Stateless API POST telemetry (no analytics HTTP cookie set)',
    duration: 'Default 90 days in backend database (configurable 7 to 730 days by admin)',
    domain: 'First-party API origin',
    consentRequirement: 'Prior opt-in consent required under Analytics & Performance category',
  },
  {
    name: '_ga, _ga_<container-id> (Conditional: Google Analytics 4)',
    provider: 'Google LLC (Third-Party, optional)',
    purpose:
      'Measures aggregate page engagement and traffic sources only if VITE_GA_MEASUREMENT_ID is configured for a deployment. Integrated with Google Consent Mode v2 (denied by default) and disabled dynamically upon consent withdrawal.',
    category: 'Analytics & Performance',
    storageType: 'First-party HTTP Cookies set by gtag.js when active',
    duration: 'Unverified in code (governed by Google Analytics 4 property retention settings when enabled; expired on withdrawal)',
    domain: 'Site domain (first-party context via gtag.js)',
    consentRequirement: 'Prior opt-in consent required; unconfigured by default in current production build',
  },
  {
    name: 'Plausible Script (Conditional: plausible.io/js/script.js)',
    provider: 'Plausible Insights OU (Third-Party, optional)',
    purpose:
      'Loads cookieless aggregate traffic measurement only if VITE_PLAUSIBLE_DOMAIN is configured and Analytics consent is granted.',
    category: 'Analytics & Performance',
    storageType: 'External script request (no cookies stored by Plausible)',
    duration: 'Sessionless per-request telemetry when enabled',
    domain: 'plausible.io',
    consentRequirement: 'Prior opt-in consent required; unconfigured by default in current production build',
  },
  {
    name: 'zentaro_vid_v1, zentaro_sid_v1, zentaro_sstart_v1',
    provider: 'Zentaro Technologies (First-Party)',
    purpose:
      'Random pseudonymous browser identifiers and session start timestamp used solely when Analytics consent is enabled to distinguish new vs returning sessions, compute active dwell time, and group structured privacy-masked replay timelines.',
    category: 'Analytics & Performance',
    storageType: 'First-party localStorage (zentaro_vid_v1) & sessionStorage (zentaro_sid_v1, zentaro_sstart_v1)',
    duration: 'Session duration / persistent until cleared, 180-day consent renewal, or Analytics consent withdrawal (deleted immediately upon opt-out)',
    domain: 'First-party application origin',
    consentRequirement: 'Prior opt-in consent required under Analytics & Performance category',
  },
  {
    name: '_clck, _clsk (Conditional: Microsoft Clarity)',
    provider: 'Microsoft Corporation (clarity.ms, optional)',
    purpose:
      'Optional third-party heatmaps and session replay only if VITE_CLARITY_PROJECT_ID is configured and Analytics consent is granted. Contact forms are masked via data-clarity-mask.',
    category: 'Analytics & Performance',
    storageType: 'First-party HTTP Cookies set by clarity.ms when enabled',
    duration: '1 day to 1 year when enabled; expired dynamically upon consent withdrawal',
    domain: 'Site domain (first-party context via clarity.ms)',
    consentRequirement: 'Prior opt-in consent required; unconfigured by default in current production build',
  },
]

export const THIRD_PARTY_AUDIT: ThirdPartyAuditRow[] = [
  {
    service: 'Resend Transactional Email Delivery',
    provider: 'Resend Inc. (api.resend.com)',
    statusInBuild: 'Server-side only (gated by RESEND_API_KEY environment variable)',
    purpose:
      'Delivers project enquiries, career applications, collaboration proposals, Academy launch-interest notices, and Impact interest notifications to Zentaro leadership and sends submitter acknowledgement emails.',
    dataShared:
      'Submitted form fields (name, email, message/context) transmitted securely over HTTPS from backend only; no frontend SDK or tracking pixels.',
    consentControl:
      'Triggered strictly upon explicit user form submission with server-side validation, spam protection, and rate limiting.',
  },
  {
    service: 'Google Fonts CSS & Webfonts',
    provider: 'Google LLC (fonts.googleapis.com, fonts.gstatic.com)',
    statusInBuild: 'Active on all pages (loaded in index.html)',
    purpose: 'Loads Manrope, IBM Plex Mono, and Noto Sans multi-script typography.',
    dataShared: 'Visitor IP address, browser User-Agent, and requested font stylesheet URL sent via standard HTTPS request.',
    consentControl:
      'Documented external stylesheet dependency (sets no tracking cookies). Self-hosting fonts may be considered if strict zero-third-party-request compliance is required under EU interpretations.',
  },
  {
    service: 'First-Party Engagement Analytics (/api/analytics)',
    provider: 'Zentaro Technologies Backend',
    statusInBuild: 'Conditional (active only where Express/SQLite API is deployed and Analytics consent is granted)',
    purpose: 'Aggregate usage counts for public pages and capabilities without user profiling.',
    dataShared: 'Event type, sanitised route path without query string, and optional capability label.',
    consentControl: 'Strictly blocked prior to explicit Analytics consent and disabled immediately on withdrawal.',
  },
  {
    service: 'Google Analytics 4 + Consent Mode v2',
    provider: 'Google LLC (googletagmanager.com)',
    statusInBuild: 'Dormant / Unconfigured by default (VITE_GA_MEASUREMENT_ID is empty)',
    purpose: 'Optional traffic and engagement analytics if enabled in deployment environment variables.',
    dataShared: 'Only activated if VITE_GA_MEASUREMENT_ID is populated and visitor enables Analytics.',
    consentControl: 'Default-denied Consent Mode v2 signals, delayed script load, and dynamic ga-disable + cookie expiry on withdrawal.',
  },
  {
    service: 'Plausible Analytics',
    provider: 'Plausible Insights OU (plausible.io)',
    statusInBuild: 'Dormant / Unconfigured by default (VITE_PLAUSIBLE_DOMAIN is empty)',
    purpose: 'Optional privacy-focused analytics if configured for a deployment.',
    dataShared: 'Only activated if VITE_PLAUSIBLE_DOMAIN is populated and visitor enables Analytics.',
    consentControl: 'Strictly gated behind Analytics consent.',
  },
  {
    service: 'Microsoft Clarity',
    provider: 'Microsoft Corporation (clarity.ms)',
    statusInBuild: 'Dormant / Unconfigured by default (VITE_CLARITY_PROJECT_ID is empty)',
    purpose: 'Optional third-party visual heatmaps and session playback if configured in deployment variables.',
    dataShared: 'Only activated if VITE_CLARITY_PROJECT_ID is populated and visitor grants Analytics consent; sensitive inputs are masked.',
    consentControl: 'Consent-gated initialisation, consent(false) revocation, and _clck/_clsk cookie expiration on withdrawal.',
  },
  {
    service: 'Outbound LinkedIn Links & Share Intents',
    provider: 'LinkedIn Corporation (linkedin.com)',
    statusInBuild: 'User-clicked links only (no embedded LinkedIn Insight Tag)',
    purpose: 'Allows visitors to open leadership LinkedIn profiles or share Insights articles.',
    dataShared: 'Zero data transmitted until visitor clicks the outbound link and leaves this site.',
    consentControl: 'User-initiated navigation; governed by LinkedIn Privacy Policy after navigation.',
  },
  {
    service: 'Editorial Video Embeds (YouTube No-Cookie / Vimeo)',
    provider: 'Google / Vimeo (optional CMS article blocks)',
    statusInBuild: 'Allowlisted in backend sanitizer/CSP only; no public embeds active on home or service pages',
    purpose: 'Supports optional privacy-enhanced video embeds inside editorial Insights articles.',
    dataShared: 'Only applies if an administrator embeds an approved video URL inside a published article.',
    consentControl: 'Requires article-level inspection or click-to-load gate before enabling marketing videos on public articles.',
  },
  {
    service: 'Advertising, Remarketing, Meta Pixel, Chat, CRM, Maps',
    provider: 'None',
    statusInBuild: 'Not installed anywhere in codebase',
    purpose: 'No ad networks, Meta Pixel, Google Tag Manager containers, live-chat widgets, or embedded Google Maps exist in this project.',
    dataShared: 'None.',
    consentControl: 'Advertising & Targeting category remains disabled by default and loads zero scripts.',
  },
]

export const REGULATORY_FRAMEWORKS: JurisdictionAssessment[] = [
  {
    framework: 'Sri Lanka PDPA No. 9 of 2022 & Amendment Act No. 22 of 2025',
    region: 'Sri Lanka (Operational Base: LK, Asia/Colombo)',
    applicability:
      'Governs personal data processing by Sri Lanka-based controllers/processors once provisions are brought into operation. Checked 2026-12-10 against dpa.gov.lk & Gazettes: Part V (DPA, Gazette 2341/59, July 17, 2023) and Parts VI/VIII/IX/X (Gazette 2366/08, Dec 1, 2023) are operational; Amendment Act No. 22 of 2025 (certified Oct 30, 2025) repealed prior fixed timelines; Gazette Extraordinary No. 2498/16 (July 22, 2026) appoints January 1, 2027 for Sections 2 & 3, Part I, and Part III; Parts II (Data Subject Rights), IV, and VII (Penalties) await separate Gazette commencement dates.',
    implementedControls:
      'Transparent controller notice, explicit form purpose limits, technical security controls (HMAC IP hashing, sanitization, headers, RBAC), voluntary data subject request intake, and consent audit logging aligned ahead of Jan 1, 2027 Part I/III readiness.',
    legalReviewRequired:
      'Obtain legal counsel sign-off prior to January 1, 2027 regarding DPA registration, formal Data Protection Officer designation criteria, cross-border adequacy under Section 26 as amended, and registered corporate street address.',
  },
  {
    framework: 'EU GDPR & ePrivacy Directive (2002/58/EC)',
    region: 'European Economic Area (EEA)',
    applicability:
      'Applies conditionally when Zentaro targets or offers engineering services to individuals in the EEA or monitors their online behaviour; ePrivacy national laws require prior opt-in consent before storing or reading non-essential cookies/localStorage.',
    implementedControls:
      'Equal Accept All / Reject Non-Essential prominence alongside Customize Preferences, zero pre-checked toggles, strict pre-consent blocking of analytics & locale persistence, instant withdrawal, Google Consent Mode v2 default-denied, and Art. 13 disclosures.',
    legalReviewRequired:
      'Confirm whether EEA commercial outreach triggers Art. 27 EU Representative review, execute Data Processing Agreements with hosting/CDN providers, and assess self-hosting Google Fonts if zero-third-party-IP transfer is required.',
  },
  {
    framework: 'UK GDPR, Data Protection Act 2018 & PECR',
    region: 'United Kingdom',
    applicability:
      'Applies conditionally when engaging UK clients or visitors; PECR requires opt-in consent before non-essential storage/access (updated alongside UK Data (Use and Access) Act fine-tier increases aligned with UK GDPR thresholds).',
    implementedControls:
      'Default blocking of functional locale storage and all first/third-party analytics scripts until explicit opt-in consent, granular inspection of declared items, and one-click withdrawal.',
    legalReviewRequired:
      'Confirm UK International Data Transfer Agreement / UK-adequacy mechanisms for UK-originating project enquiries and evaluate UK representative thresholds with legal counsel.',
  },
  {
    framework: 'International Privacy Frameworks (General Service Coverage)',
    region: 'Global Remote Clients',
    applicability:
      'Depending on prospective client location (such as Singapore PDPA or other national laws), additional contractual or statutory transfer notices may apply upon active client onboarding.',
    implementedControls:
      'Data minimisation across forms, explicit optional fields, no third-party advertising trackers, and accessible deletion/access/correction request channels.',
    legalReviewRequired:
      'Confirm jurisdiction-specific addenda (such as DPAs or comparable protection clauses) inside individual Master Services Agreements.',
  },
]

export const PRIVACY_POLICY_SECTIONS: LegalSection[] = [
  {
    id: 'introduction',
    heading: '1. Introduction',
    paragraphs: [
      `This Privacy Policy explains how ${siteConfig.companyName} ("Zentaro", "we", "our") collects, uses, stores, protects, and shares personal data when you visit our website, explore our engineering capabilities or Insights articles, submit a project enquiry, or exercise privacy rights.`,
      'We design and document our privacy controls to reflect the actual technical behaviour of this website rather than generic boilerplate. Because Zentaro Technologies operates across digital product engineering and consulting, certain corporate registration particulars and region-specific appointments remain subject to formal legal confirmation as noted throughout this policy.',
    ],
  },
  {
    id: 'data-controller',
    heading: '2. Identity of the Data Controller',
    paragraphs: [
      `For personal data submitted directly through this website's public interfaces, the acting operational entity is ${siteConfig.companyName}, operating under founder-led engineering leadership (${leadership.map((f) => `${f.name}, ${f.role}`).join('; ')}) on Asia/Colombo time (Sri Lanka).`,
      `Verified privacy and administrative contact channel: ${siteConfig.contactEmail}. Formal corporate entity registration number, registered physical postal address, and appointed Data Protection Officer (DPO) credentials are not yet published on this website and are pending corporate/legal verification.`,
    ],
  },
  {
    id: 'scope',
    heading: '3. Scope of the Privacy Policy',
    paragraphs: [
      'This Privacy Policy applies to all public pages of the Zentaro Technologies website (including Home, Capability detail views, Insights articles, Leadership profiles, Careers & Collaborations, Zentaro Academy Coming Soon, Zentaro Impact Coming Soon, and Legal pages), its API endpoints (/api/enquiries, /api/careers/apply, /api/collaborations, /api/academy/interest, /api/impact/interest, /api/privacy-requests, /api/analytics, /api/consent-audit), and authorised editorial access to /admin.',
      'Separate signed Master Services Agreements, Statements of Work, or Data Processing Agreements govern confidential client delivery engagements and supersede this website policy where inconsistent.',
    ],
  },
  {
    id: 'categories-of-data',
    heading: '4. Categories of Personal Data Collected',
    paragraphs: ['We collect only the minimum personal data strictly required for the interaction you choose:'],
    bullets: [
      'Project Enquiry Data: Full name, business email address, company/organisation name, optional contact phone number, optional company URL, optional industry sector, selected capability of interest, optional budget/timeline/preferred contact method, and free-text project overview.',
      'Careers & Collaboration Data: Full name, email address, phone number, position or area of interest, experience level, LinkedIn or portfolio URL, uploaded CV/resume file (PDF/DOC/DOCX), cover letter, or organisation name, collaboration category, website, and partnership proposal.',
      'Zentaro Academy Launch-Interest Data: Full name, email address, area of interest, learner category (Student, Professional, or Organisation), and explicit consent to receive pre-launch updates.',
      'Zentaro Impact Stay-Connected Data: Name, email address, area of interest, optional organisation name, and optional message regarding planned community and social-impact initiatives.',
      'Privacy & Rights Request Data: Request category, requester name, email address, optional organisation name, optional country/jurisdiction, request explanation, and server-side SHA-256 deduplication digest.',
      'Authorised CMS & Editorial Data: Account email, display name, role, and salted password hash solely for internal CMS editors signing in to /admin, plus published author profile details (name, role, biography, portrait, optional LinkedIn/website URL).',
      'Consent Preference & Audit Metadata: Non-identifying random consent identifier (UUID), selected cookie categories (Functional, Analytics, Advertising), consent schema/policy version, expiry timestamp, action type, and ISO timestamp. No IP address, browser fingerprint, or email is logged to the consent audit table.',
      'Technical & Consent-Gated Usage Metadata: Standard HTTP headers transmitted during page/font delivery by infrastructure providers; when Analytics consent is explicitly granted, first-party telemetry (/api/analytics and /api/analytics/batch) records sanitised route paths (without query strings), active dwell time, scroll milestones, capability/article engagement, aggregated interaction heatmap buckets (25x50 grid), friction indicators (dead/rage clicks), coarse device/browser attributes, approximate country/city inferred from reverse-proxy headers or browser timezone, and structured privacy-masked replay timelines. IP addresses are processed solely via keyed HMAC-SHA256 in memory; raw visitor IPs, keystrokes, passwords, clipboard contents, and form values are never stored or exposed.',
    ],
  },
  {
    id: 'sources-of-data',
    heading: '5. Sources of Personal Data',
    paragraphs: ['Personal data processed via this website originates from:'],
    bullets: [
      'Directly from you when completing the project consultation form, submitting a privacy rights form, or emailing our team.',
      'From your browser when storing consent choices or, with explicit Functional consent, persisting your preferred website language.',
      'From internal editorial records when authorised administrators publish Insights articles and author profiles.',
    ],
  },
  {
    id: 'purposes-of-processing',
    heading: '6. Purposes of Processing',
    paragraphs: ['We process personal data strictly for defined, transparent purposes:'],
    bullets: [
      'Reviewing project consultation enquiries, assessing engineering scope, and replying to your organisation.',
      'Receiving, verifying, fulfilling, and logging formal privacy rights and consent withdrawal requests.',
      'Protecting website infrastructure against automated spam, brute-force logins, and injection abuse via rate limiting, honeypots, and security headers.',
      'Managing authorised CMS logins through strictly necessary HTTP-only session cookies.',
      'Measuring aggregate, non-identifying site engagement solely when you opt in to Analytics & Performance preferences.',
    ],
  },
  {
    id: 'lawful-bases',
    heading: '7. Lawful Bases for Processing, Where Applicable',
    paragraphs: [
      'Where data protection laws require an explicit legal ground (such as GDPR, UK GDPR, or Sri Lanka PDPA), Zentaro Technologies relies on the following bases depending on context:',
    ],
    bullets: [
      'Steps Prior to Entering a Contract & Legitimate Interests: Reviewing and responding to voluntary business project enquiries.',
      'Consent: Remembering optional language preferences across visits (Functional storage) and collecting engagement analytics (Analytics & Performance) or future third-party marketing tools. Consent is never assumed from scrolling or continued browsing.',
      'Legal Obligation: Verifying and responding to statutory data subject requests and maintaining minimal consent audit evidence.',
      'Legitimate Security Interests: Authenticating CMS editors, enforcing server rate limits, and preventing abuse.',
    ],
  },
  {
    id: 'website-forms',
    heading: '8. Website Forms and Enquiries',
    paragraphs: [
      'When you submit any public form (/api/enquiries, /api/careers/apply, /api/collaborations, /api/academy/interest, or /api/impact/interest), inputs are schema-validated on the server, trimmed of unsafe markup characters, checked for spam/honeypot/rate limits, deduplicated where applicable, and stored in our protected backend database accessible only to authenticated Zentaro staff.',
      'Where transactional email delivery is configured (Resend), submissions also trigger an internal notification email to Zentaro and a confirmation acknowledgement to the address you provided. Submitting an enquiry, career application, collaboration proposal, or pre-launch interest form does not establish a client contract, employment offer, or confidentiality agreement on its own. Please refrain from uploading sensitive personal data, regulated health/payment records, or proprietary secrets.',
    ],
  },
  {
    id: 'client-communications',
    heading: '9. Client and Business Communications',
    paragraphs: [
      `When you contact ${siteConfig.contactEmail} directly or engage in discovery calls, correspondence and scoping notes are used exclusively to evaluate collaboration, deliver requested engineering proposals, and manage business relationships.`,
    ],
  },
  {
    id: 'recruitment',
    heading: '10. Recruitment, Careers & Collaboration Submissions',
    paragraphs: [
      'Our /careers page provides dedicated pathways for employment applications (including PDF/DOC/DOCX CV uploads validated by file signature and size) and external collaboration proposals. Submitted applicant profiles, uploaded resumes, and partnership notes are stored privately inside our protected CMS accessible strictly to authorised Zentaro personnel and are never exposed publicly.',
    ],
  },
  {
    id: 'cookies-tracking',
    heading: '11. Cookies and Similar Tracking Technologies',
    paragraphs: [
      'We separate strictly necessary session and consent-storage mechanisms from optional functional preferences and optional engagement analytics. No tracking scripts, cookies, or functional language persistence execute before valid opt-in consent.',
      'For full technical details, first-party vs third-party distinctions, and our verified codebase inventory table, see our dedicated Cookie Policy or open Cookie Preferences at any time.',
    ],
    ctaTarget: 'cookies-page',
  },
  {
    id: 'analytics-monitoring',
    heading: '12. Analytics and Website Performance Monitoring',
    paragraphs: [
      'When Analytics & Performance consent is disabled (the default state on first visit), this website blocks first-party event batching (/api/analytics, /api/analytics/batch), heatmap bucketing, structured replay recording, and optional third-party analytics providers.',
      'Structured session timelines record only navigation changes, scroll depth, viewport bounds, form stage transitions (started, validation_error, abandoned, submitted), and relative click coordinates so operators can diagnose usability friction without ever capturing keystrokes, passwords, form field text, or personal information. Administrators can also disable session replay or heatmaps globally inside the protected CMS governance settings.',
      'If optional Google Analytics 4, Plausible Analytics, or Microsoft Clarity are configured via environment variables, Google Consent Mode v2 defaults all advertising and analytics signals to "denied" until affirmative consent is recorded. All third-party analytics remain dormant when unconfigured.',
    ],
  },
  {
    id: 'third-parties',
    heading: '13. Third-Party Services and Data Processors',
    paragraphs: [
      'A full audit of the codebase confirms that Zentaro does NOT include Meta Pixel, Google Tag Manager containers, live-chat trackers, embedded CRM tracking forms, remarketing scripts, or embedded maps.',
      'Static webfonts (Manrope, IBM Plex Mono, and Noto Sans) are loaded from Google Fonts (fonts.googleapis.com / fonts.gstatic.com) to render typography across supported languages, which causes your browser to share its IP address and User-Agent with Google CDN servers. Outbound links (such as founder LinkedIn profiles) transmit no data unless you actively click them.',
    ],
  },
  {
    id: 'data-sharing',
    heading: '14. Data Sharing and Disclosure',
    paragraphs: [
      'We do not sell, rent, or lease personal data to third parties or data brokers. Data is disclosed only to infrastructure providers strictly necessary to host the application (for example, static CDN / edge hosting or managed servers where deployed), or where required by binding legal authority or court order.',
    ],
  },
  {
    id: 'international-transfers',
    heading: '15. International Data Transfers',
    paragraphs: [
      'Our leadership operates from Sri Lanka (Asia/Colombo, UTC+5:30), while website frontend assets and cloud infrastructure may be served from global edge nodes (such as Vercel CDN and Google Fonts CDN). Depending on your location, submitting data or loading hosted assets involves cross-border transmission.',
      'Formal transfer impact assessments, Standard Contractual Clauses (EU SCCs), and UK International Data Transfer Addenda remain part of ongoing legal review before enterprise data ingestion.',
    ],
  },
  {
    id: 'data-retention',
    heading: '16. Data Retention',
    paragraphs: [
      'Retention periods reflect implemented database behaviour and operational need:',
    ],
    bullets: [
      'CMS Editor Sessions (zentaro_session): Automatically expire after 30 minutes of idle inactivity, or after 24 hours (7 days when Remember Me is selected), or immediately upon logout.',
      'Consent Preference Storage (zentaro_consent_v1): Stored locally in your browser with a 180-day renewal window until cleared, overwritten, or superseded by a policy version update.',
      'Consent Audit Logs & First-Party Analytics: Contain no raw IP addresses, names, emails, or form message contents. First-party session telemetry, heatmaps, and masked replay timelines follow the configurable administrator retention policy (default 90 days, configurable 7 to 730 days inside /admin) with automated startup pruning and manual purge controls.',
      'Project Enquiries & Privacy Requests: Retained only as long as required to evaluate, respond, or satisfy accountability obligations; authorised administrators can delete completed/expired records directly inside /admin.',
    ],
  },
  {
    id: 'data-security',
    heading: '17. Data Security Measures',
    paragraphs: [
      'We implement defensive engineering controls across client and server layers, including Zod input schema validation, HTML sanitization of rich editorial fields, scrypt password hashing, HMAC-SHA256 session tokens stored in HttpOnly SameSite=Lax cookies, per-route rate limiting, Content-Security-Policy headers, X-Frame-Options, and upload magic-byte inspection.',
      'However, no internet transmission or storage system guarantees absolute security; avoid sending sensitive credentials or regulated records over public contact forms.',
    ],
  },
  {
    id: 'data-subject-rights',
    heading: '18. Data Subject Rights',
    paragraphs: [
      'Depending on your country of residence and the legal conditions established under applicable data protection statutes (such as Sri Lanka PDPA, EU GDPR, UK GDPR, or Singapore PDPA), you may be eligible to exercise the following rights:',
    ],
    bullets: [
      'Right of Access: Request confirmation of whether we process your personal data and obtain a copy of relevant records.',
      'Right to Rectification (Correction): Request correction of inaccurate or incomplete personal details.',
      'Right to Erasure (Deletion): Request deletion where data is no longer needed, consent is withdrawn, or statutory grounds apply (subject to legal retention exceptions).',
      'Right to Restrict Processing: Request temporary suspension of active processing in contested circumstances.',
      'Right to Data Portability: Request structured machine-readable export of qualifying personal data provided directly under consent or contract, where applicable under EEA/UK law.',
      'Right to Object: Object to processing grounded in legitimate interests, subject to compelling legitimate grounds.',
      'Rights Relating to Automated Decision-Making: Zentaro Technologies does NOT perform automated profiling or solely automated legal/similarly significant decisions on website visitors or enquiry submitters.',
      'Right to Withdraw Consent & Lodge Complaints: Withdraw optional consent at any time and, where eligible, raise concerns with a competent supervisory authority.',
    ],
  },
  {
    id: 'consent-withdrawal',
    heading: '19. Consent Withdrawal',
    paragraphs: [
      'You can withdraw consent for Functional or Analytics categories at any moment without affecting the lawfulness of prior processing. Use the Footer -> Cookie Preferences control, click the preference button on this page, or select "Consent Withdrawal" in the Privacy Request form below.',
      'Withdrawing consent immediately halts analytics calls, deletes local language preference storage, expires client-accessible analytics cookies, and updates Google Consent Mode signals without requiring you to clear browser history manually.',
    ],
    ctaTarget: 'preferences',
  },
  {
    id: 'childrens-privacy',
    heading: "20. Children's Privacy",
    paragraphs: [
      'This website and its public enquiry flow are offered without an email marketing newsletter. If optional promotional newsletters are added later, separate un-checked opt-in marketing consent and one-click unsubscribe mechanisms will be enforced separately from consultation enquiries.',
    ],
  },
  {
    id: 'third-party-websites',
    heading: '21. Third-Party Websites',
    paragraphs: [
      'Our website contains outbound links to leadership LinkedIn profiles, optional share links, and external resources referenced in editorial Insights articles. Clicking external links moves you onto platforms governed by their own privacy notices and security practices.',
    ],
  },
  {
    id: 'policy-updates',
    heading: '22. Policy Updates',
    paragraphs: [
      `This Privacy Policy is published at Policy Version ${LEGAL_LAST_UPDATED} (Consent Schema v${LEGAL_SCHEMA_VERSION}). Whenever we introduce new tracking categories, new third-party processors, or material changes to consent requirements, we increment our policy/schema version so the Cookie Consent Banner re-appears automatically for fresh confirmation.`,
    ],
  },
  {
    id: 'contact-privacy',
    heading: '23. Contact Information and Privacy Enquiries',
    paragraphs: [
      `You may submit privacy questions or formal data rights requests via the dedicated form below or by emailing ${siteConfig.contactEmail}. Formal postal notice details and regulatory registration numbers will be added once corporate legal review is finalised.`,
    ],
    ctaTarget: 'privacy-form',
  },
]

export const COOKIE_POLICY_SECTIONS: LegalSection[] = [
  {
    id: 'what-are-cookies',
    heading: '1. What Cookies and Browser Storage Technologies Are',
    paragraphs: [
      'Cookies are small text files placed on your browser by a website server or script to retain session authentication, security tokens, or preferences. Modern web applications also use browser localStorage, which stores key-value records locally on your device without transmitting them in every HTTP header.',
      'This Cookie Policy covers both HTTP cookies and client-side localStorage mechanisms observed across the Zentaro Technologies website.',
    ],
  },
  {
    id: 'why-we-use-cookies',
    heading: '2. Why Zentaro Technologies Uses Them',
    paragraphs: [
      'We use minimal storage strictly aligned with site operation, security, and opt-in functionality:',
    ],
    bullets: [
      'Strictly Necessary: Storing your consent choice and authenticating authorised editors inside /admin.',
      'Functional (Opt-In): Remembering your preferred website interface language across future visits on non-prefixed paths.',
      'Analytics & Performance (Opt-In): Understanding which service capabilities and Insights essays visitors read, strictly in aggregate without profiling.',
      'Advertising & Targeting: Not used on this website. We include this category transparently in our Preference Centre with zero pre-selection and zero loaded ad tags.',
    ],
  },
  {
    id: 'first-vs-third-party',
    heading: '3. First-Party vs Third-Party & Session vs Persistent Storage',
    paragraphs: [
      'First-party storage is controlled directly by Zentaro Technologies on our site domain (such as zentaro_consent_v1, zentaro_session, zentaro_locale_v1, and, only after Analytics opt-in, zentaro_vid_v1, zentaro_sid_v1, and zentaro_sstart_v1). Third-party services involve external domains requested by your browser.',
      'Session storage keys or short-lived cookies expire automatically when your tab closes or after their fixed Max-Age/idle limit (30 minutes idle inactivity, 24-hour standard session or 7-day Remember Me expiry for CMS admin logins), while persistent localStorage keys remain until you withdraw consent, clear browser data, or reach the 180-day renewal window / policy update.',
    ],
  },
  {
    id: 'categories-explained',
    heading: '4. Cookie & Consent Categories Explained',
    paragraphs: [
      'Our Cookie Preference Centre divides technologies into four explicit groups:',
    ],
    bullets: [
      'A. Strictly Necessary Cookies: Always active. Cannot be disabled because they are essential to persist your consent decision cleanly and protect /admin CMS authentication.',
      'B. Functional Cookies: Disabled by default. Enabling this category saves your chosen language key (zentaro_locale_v1) across visits. Even when disabled, language routing via URLs (/en/, /si/, /ta/, etc.) and in-tab switching continue working normally.',
      'C. Analytics and Performance Cookies: Disabled by default. Enabling this category permits consent-gated telemetry to /api/analytics and /api/analytics/batch (including first-party zentaro_vid_v1 and zentaro_sid_v1 session identifiers, aggregated heatmap buckets, and structured privacy-masked replay timelines) and, if configured in deployment settings, Consent-Mode-governed GA4, cookieless Plausible, or consent-gated Microsoft Clarity.',
      'D. Advertising and Targeting Cookies: Disabled by default. Currently no advertising, remarketing, or social pixel scripts exist anywhere in this website codebase.',
    ],
  },
  {
    id: 'managing-and-withdrawing',
    heading: '5. How to Manage Preferences, Withdraw Consent & Browser Controls',
    paragraphs: [
      'You can accept all categories, reject non-essential storage, or customise individual toggles on first visit or anytime later via the Cookie Preferences link in the footer or the button at the top of this page.',
      'When you disable or withdraw Analytics or Functional consent, the application immediately stops sending analytics requests, clears zentaro_locale_v1, zentaro_vid_v1, zentaro_sid_v1, and zentaro_sstart_v1, activates Google Analytics opt-out flags, revokes Clarity consent where active, removes dynamically injected analytics scripts, expires client-accessible _ga and _clck/_clsk cookies where present, and updates Google Consent Mode v2 without needing manual browser resets.',
      'You can also block or delete cookies and site data at browser level via privacy settings in Chrome, Edge, Firefox, or Safari. Blocking strictly necessary storage prevents your consent decision from persisting between page reloads, causing the consent notice to reappear.',
    ],
    ctaTarget: 'preferences',
  },
  {
    id: 'policy-changes',
    heading: '6. Policy Updates & Versioning',
    paragraphs: [
      `This Cookie Policy corresponds to Policy Version ${LEGAL_LAST_UPDATED} (Consent Schema v${LEGAL_SCHEMA_VERSION}). Material additions to cookie categories or third-party analytics providers automatically increment the consent schema version and re-display the consent prompt so you can review and update your choices.`,
    ],
  },
]

export const TERMS_POLICY_SECTIONS: LegalSection[] = [
  {
    id: 'introduction',
    heading: '1. Introduction and Acceptance',
    paragraphs: [
      `These Website Terms of Use ("Terms") govern your access to and use of the public website operated by ${siteConfig.companyName} ("Zentaro", "we", "our") at ${siteConfig.canonicalOrigin}. By accessing or browsing public pages or submitting exploratory enquiries through this platform, you agree to comply with these Terms and applicable laws.`,
    ],
  },
  {
    id: 'access-permitted-use',
    heading: '2. Website Access and Permitted Use',
    paragraphs: [
      'You may view public capability specifications, Insights engineering guides, author profiles, and legal notices for legitimate informational and prospective evaluation purposes. We reserve the right to restrict abusive traffic, rate-limit API requests, or suspend access where automated scraping or malicious activity is detected.',
    ],
  },
  {
    id: 'intellectual-property',
    heading: '3. Intellectual Property',
    paragraphs: [
      'All website source architecture, layout designs, original architectural illustrations, 3D visual elements, editorial articles, and compiled reference materials on this site are owned by or licensed to Zentaro Technologies and protected by applicable intellectual property laws.',
    ],
  },
  {
    id: 'trademarks-content',
    heading: '4. Website Content and Brand Marks',
    paragraphs: [
      'The ZENTARO name, brand marks, and tagline ("Everything Digital. One Technology Partner.") may not be copied, impersonated, framed, or reused for commercial endorsements without prior written authorisation from Zentaro Technologies.',
    ],
  },
  {
    id: 'user-submitted-info',
    heading: '5. User-Submitted Information',
    paragraphs: [
      'When submitting details through our Project Enquiry, Careers Application, Collaboration, Zentaro Academy Launch-Interest, Zentaro Impact Stay-Connected, or Privacy Request forms, you represent that the information provided is accurate and submitted in good faith. Do not upload confidential source code, regulated health/payment card data, credentials, or personal data of third parties without lawful authority.',
    ],
  },
  {
    id: 'enquiries-not-contract',
    heading: '6. Enquiries, Applications & Pre-Launch Registrations Do Not Form a Contract',
    paragraphs: [
      'Submitting an enquiry form, career application, collaboration proposal, Academy launch-interest registration, or Impact Stay-Connected submission does NOT create a binding client relationship, employment offer, partnership, course enrolment, volunteer placement, non-disclosure agreement (NDA), or commercial services contract. Commercial software, AI, cloud, and consulting engagements require a separately executed Master Services Agreement (MSA), Statement of Work (SOW), or NDA.',
    ],
  },
  {
    id: 'accuracy-of-information',
    heading: '7. Accuracy of Website Information, Pre-Launch Initiatives & Illustrative Concepts',
    paragraphs: [
      'Technical architectures, industry applications, and Insights essays reflect our engineering approach and methodology. Zentaro Academy is currently in pre-launch status (all listed courses are Coming Soon with no active enrolment, pricing, or certificate issuance), and Zentaro Impact is in planning status (all initiatives are Coming Soon with no active charitable programmes, donations, or completed impact metrics).',
    ],
  },
  {
    id: 'third-party-websites',
    heading: '8. Third-Party Websites and Services',
    paragraphs: [
      'This site includes outbound links to third-party services such as verified leadership LinkedIn profiles or external technical references. Zentaro Technologies does not control, endorse, or assume responsibility for the availability, content, or privacy practices of external websites.',
    ],
  },
  {
    id: 'availability-maintenance',
    heading: '9. Website Availability and Maintenance',
    paragraphs: [
      'We strive to keep public pages and APIs dependable, but do not guarantee uninterrupted, error-free availability. Pages, endpoints, or editorial articles may be updated, paused, or modified at any time for maintenance or security improvements.',
    ],
  },
  {
    id: 'security-prohibited',
    heading: '10. Security and Prohibited Activities',
    paragraphs: ['Strict technical safeguards protect the platform and internal CMS (/admin). Users must not:'],
    bullets: [
      'Attempt unauthorised access, credential stuffing, session hijacking, or privilege escalation against /admin or private API routes.',
      'Circumvent rate limiting, honeypot spam controls, CSP security policies, or upload magic-byte verification.',
      'Submit XSS/HTML/SQL injection payloads, automated bulk spam enquiries, or abusive dataset harvesting requests violating /robots.txt.',
    ],
  },
  {
    id: 'disclaimers-liability',
    heading: '11. Disclaimers and Limitation of Liability',
    paragraphs: [
      'The website and informational content are provided strictly on an "as-is" and "as-available" basis without express or implied warranties of merchantability, fitness for a particular purpose, or uninterrupted accuracy. To the maximum extent permitted by applicable law, Zentaro Technologies excludes liability for indirect, incidental, special, or consequential damages arising from website usage.',
    ],
  },
  {
    id: 'changes-to-terms',
    heading: '12. Changes to Website Terms',
    paragraphs: [
      `These Website Terms of Use are tracked at Policy Version ${LEGAL_LAST_UPDATED}. Material updates update the published effective date and revision record inside the CMS; continued use after updates take effect constitutes acceptance of revised Website Terms.`,
    ],
  },
  {
    id: 'governing-law',
    heading: '13. Governing Law and Jurisdiction (Subject to Legal Review)',
    paragraphs: [
      'Operational leadership functions on Asia/Colombo time (Sri Lanka). Formal corporate entity registration details, physical notice address, and mandatory governing law jurisdiction clauses remain subject to qualified legal counsel review and any superseding executed written services agreement.',
    ],
  },
  {
    id: 'contact-terms',
    heading: '14. Contact Information',
    paragraphs: [
      `Questions regarding these Website Terms of Use may be directed to ${siteConfig.contactEmail} or via our consultation pathway at ${siteConfig.canonicalOrigin}/#contact.`,
    ],
  },
]
