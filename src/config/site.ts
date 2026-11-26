export const siteConfig = {
  companyName: 'Zentaro Technologies',
  brandName: 'ZENTARO',
  contactEndpoint: import.meta.env.VITE_CONTACT_ENDPOINT ?? '/api/enquiries',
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
    role: 'Co-Founder & Chief Executive Officer · CEO',
    portrait: '/images/arudkumaran-vengadeswaran.jpg',
    initials: 'AV',
    focus: 'Business strategy, company vision, leadership, partnerships and business development.',
    intro: 'Guiding Zentaro’s direction and connecting business goals with thoughtful technology decisions.',
    linkedin: 'https://www.linkedin.com/in/arudkumaran-vengadeswaran/',
  },
  {
    name: 'Ravichandran Harini',
    role: 'Co-Founder & Chief Technology Officer · CTO',
    portrait: '/images/ravichandran-harini.png',
    initials: 'RH',
    focus: 'Technology strategy, AI engineering, software architecture, intelligent applications and technical innovation.',
    intro: 'Shaping the technical vision and engineering intelligent products with thoughtful architecture and applied AI.',
    linkedin: 'https://www.linkedin.com/in/ravichandran-harini-601858354/',
  },
  {
    name: 'Shehani Lakshika Chandrakumar',
    role: 'Co-Founder & Chief Information Security Officer · CISO',
    portrait: '/images/shehani-lakshika.png',
    initials: 'SC',
    focus: 'Information security, cybersecurity strategy, data protection, risk management and secure technology development.',
    intro: 'Championing security-minded engineering, data protection and responsible technology practices.',
    linkedin: 'https://www.linkedin.com/in/shehani-lakshika-chandrakumar-a614a0341/',
  },
]
