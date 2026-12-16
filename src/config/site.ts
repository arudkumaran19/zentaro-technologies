export const siteConfig = {
  companyName: 'Zentaro Technologies',
  shortName: 'Zentaro',
  brandName: 'ZENTARO',
  domain: 'zentarotechs.com',
  canonicalOrigin: 'https://zentarotechs.com',
  alternateNames: ['Zentaro', 'ZENTARO Technologies'],
  locationLabel: 'Global Digital Engineering · Worldwide Remote Consulting',
  primaryTagline: "Engineering Intelligence. Building What's Next.",
  supportingTagline: 'Everything Digital. One Technology Partner.',
  valueProposition: 'One technology partner connecting strategy, engineering, intelligence and digital execution.',
  siteUrl: (import.meta.env.VITE_SITE_URL ?? '').replace(/\/+$/, ''),
  contactEndpoint: import.meta.env.VITE_CONTACT_ENDPOINT ?? '/api/enquiries',
  analytics: {
    plausibleDomain: import.meta.env.VITE_PLAUSIBLE_DOMAIN ?? '',
    gaMeasurementId: import.meta.env.VITE_GA_MEASUREMENT_ID ?? '',
    gtmContainerId: import.meta.env.VITE_GTM_ID ?? '',
  },
  // Verified public contact channels (keep unverified channels empty until supplied)
  contactEmail: 'arudkumaranv@gmail.com',
  whatsappNumber: '',
  whatsappDisplay: '',
  social: {
    linkedin: '',
    github: '',
    instagram: '',
    facebook: '',
    x: '',
  },
}

export const leadership = [
  {
    name: 'Arudkumaran Vengadeswaran',
    role: 'Founder & CEO',
    portrait: '/images/arudkumaran-vengadeswaran.webp',
    portraitWidth: 720,
    portraitHeight: 720,
    initials: 'AV',
    focus: 'Business strategy, company vision, leadership, partnerships and business development.',
    intro: 'Guiding Zentaro’s direction and connecting business goals with thoughtful technology decisions.',
    linkedin: 'https://www.linkedin.com/in/arudkumaran-vengadeswaran/',
  },
  {
    name: 'Ravichandran Harini',
    role: 'Co-Founder & CTO',
    portrait: '/images/ravichandran-harini.webp',
    portraitWidth: 460,
    portraitHeight: 325,
    initials: 'RH',
    focus: 'Technology strategy, AI engineering, software architecture, intelligent applications and technical innovation.',
    intro: 'Shaping the technical vision and engineering intelligent products with thoughtful architecture and applied AI.',
    linkedin: 'https://www.linkedin.com/in/ravichandran-harini-601858354/',
  },
  {
    name: 'Shehani Lakshika Chandrakumar',
    role: 'Co-Founder & CISO',
    portrait: '/images/shehani-lakshika.webp',
    portraitWidth: 585,
    portraitHeight: 420,
    initials: 'SC',
    focus: 'Information security, cybersecurity strategy, data protection, risk management and secure technology development.',
    intro: 'Championing security-minded engineering, data protection and responsible technology practices.',
    linkedin: 'https://www.linkedin.com/in/shehani-lakshika-chandrakumar-a614a0341/',
  },
]

export function findAuthorProfileUrl(authorName: string): string | null {
  const normalized = authorName.trim().toLowerCase()
  const founder = leadership.find((p) => p.name.toLowerCase() === normalized)
  return founder?.linkedin || null
}

const LEADERSHIP_SLUGS = new Set([
  'arudkumaran-vengadeswaran',
  'ravichandran-harini',
  'shehani-lakshika-chandrakumar',
])

export function isLeadershipSlugOrName(slugOrName: string): boolean {
  const normalized = slugOrName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  return LEADERSHIP_SLUGS.has(normalized)
}

export function getAuthorBasePath(slugOrName: string, isLeadershipFlag?: number | boolean): string {
  const cleanSlug = slugOrName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  const isLeader = Boolean(isLeadershipFlag) || LEADERSHIP_SLUGS.has(cleanSlug)
  return isLeader ? `/leadership/${cleanSlug}` : `/authors/${cleanSlug}`
}
