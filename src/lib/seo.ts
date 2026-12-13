import { useEffect } from 'react'
import { getAuthorBasePath, isLeadershipSlugOrName, siteConfig } from '../config/site'
import { buildLocalizedPath, extractLocaleFromPath, getLocaleMeta, SUPPORTED_LOCALES } from '../i18n/config'
import { useI18n } from '../i18n/I18nContext'

export interface SeoMetaOptions {
  title: string
  description: string
  ogTitle?: string
  ogDescription?: string
  canonicalPath?: string
  canonicalUrl?: string
  ogType?: 'website' | 'article'
  ogImage?: string
  noindex?: boolean
  publishedTime?: string | null
  modifiedTime?: string | null
  author?: string | null
  articleTags?: string[]
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function removeMetaTag(attr: 'name' | 'property', key: string) {
  document.head.querySelector(`meta[${attr}="${key}"]`)?.remove()
}

export function resolveAbsoluteUrl(pathOrUrl: string): string {
  const clean = pathOrUrl.trim()
  if (/^https?:\/\//i.test(clean)) return clean
  const isLocal =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  const base =
    siteConfig.siteUrl ||
    (typeof window !== 'undefined' && isLocal ? window.location.origin : siteConfig.canonicalOrigin)
  const normalizedPath = clean.startsWith('/') ? clean : `/${clean}`
  return base ? `${base}${normalizedPath}` : normalizedPath
}

export function slugifyAuthorName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function useSeoMeta(options: SeoMetaOptions) {
  const { locale } = useI18n()
  const localeMeta = getLocaleMeta(locale)
  const {
    title,
    description,
    ogTitle,
    ogDescription,
    canonicalPath,
    canonicalUrl,
    ogType = 'website',
    ogImage = '/images/capabilities/ai-systems.webp',
    noindex = false,
    publishedTime,
    modifiedTime,
    author,
    articleTags,
    jsonLd,
  } = options
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : ''
  const serializedArticleTags = (articleTags ?? []).join('|')

  useEffect(() => {
    const rawPath = canonicalPath ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
    const { basePath } = extractLocaleFromPath(rawPath)
    const localizedCanonicalPath = noindex ? rawPath : buildLocalizedPath(basePath, locale)

    const resolvedCanonical = canonicalUrl?.trim()
      ? resolveAbsoluteUrl(canonicalUrl)
      : resolveAbsoluteUrl(localizedCanonicalPath)

    const resolvedImage = resolveAbsoluteUrl(ogImage || '/images/capabilities/ai-systems.webp')
    const directives = noindex
      ? 'noindex, nofollow'
      : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1'

    document.title = title
    document.documentElement.lang = locale
    setMetaTag('name', 'description', description)
    setMetaTag('name', 'robots', directives)
    if (author) {
      setMetaTag('name', 'author', author)
    } else {
      removeMetaTag('name', 'author')
    }

    let canonicalEl = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonicalEl) {
      canonicalEl = document.createElement('link')
      canonicalEl.setAttribute('rel', 'canonical')
      document.head.appendChild(canonicalEl)
    }
    canonicalEl.setAttribute('href', resolvedCanonical)

    // Refresh hreflang alternate links for translated public routes
    document.head.querySelectorAll('link[rel="alternate"][data-zentaro-hreflang="1"]').forEach((n) => n.remove())
    if (!noindex) {
      for (const altLocale of SUPPORTED_LOCALES) {
        const altHref = resolveAbsoluteUrl(buildLocalizedPath(basePath, altLocale.code))
        const link = document.createElement('link')
        link.setAttribute('rel', 'alternate')
        link.setAttribute('hreflang', altLocale.hreflang)
        link.setAttribute('href', altHref)
        link.setAttribute('data-zentaro-hreflang', '1')
        document.head.appendChild(link)
      }
      const xDefault = document.createElement('link')
      xDefault.setAttribute('rel', 'alternate')
      xDefault.setAttribute('hreflang', 'x-default')
      xDefault.setAttribute('href', resolveAbsoluteUrl(buildLocalizedPath(basePath, 'en')))
      xDefault.setAttribute('data-zentaro-hreflang', '1')
      document.head.appendChild(xDefault)
    }

    const resolvedOgTitle = ogTitle?.trim() || title
    const resolvedOgDescription = ogDescription?.trim() || description

    setMetaTag('property', 'og:site_name', 'Zentaro Technologies')
    setMetaTag('property', 'og:locale', localeMeta.ogLocale)
    setMetaTag('property', 'og:title', resolvedOgTitle)
    setMetaTag('property', 'og:description', resolvedOgDescription)
    setMetaTag('property', 'og:type', ogType)
    setMetaTag('property', 'og:url', resolvedCanonical)
    setMetaTag('property', 'og:image', resolvedImage)

    setMetaTag('name', 'twitter:card', 'summary_large_image')
    setMetaTag('name', 'twitter:title', resolvedOgTitle)
    setMetaTag('name', 'twitter:description', resolvedOgDescription)
    setMetaTag('name', 'twitter:image', resolvedImage)

    if (ogType === 'article' && publishedTime) {
      setMetaTag('property', 'article:published_time', publishedTime)
    } else {
      removeMetaTag('property', 'article:published_time')
    }
    if (ogType === 'article' && modifiedTime) {
      setMetaTag('property', 'article:modified_time', modifiedTime)
    } else {
      removeMetaTag('property', 'article:modified_time')
    }
    if (ogType === 'article' && author) {
      setMetaTag('property', 'article:author', author)
    } else {
      removeMetaTag('property', 'article:author')
    }
    document.head.querySelectorAll('meta[property="article:tag"]').forEach((n) => n.remove())
    if (ogType === 'article' && serializedArticleTags) {
      for (const tag of serializedArticleTags.split('|').filter(Boolean)) {
        const tagMeta = document.createElement('meta')
        tagMeta.setAttribute('property', 'article:tag')
        tagMeta.setAttribute('content', tag)
        document.head.appendChild(tagMeta)
      }
    }

    document.head.querySelectorAll('script[data-zentaro-ldjson="1"]').forEach((n) => n.remove())
    if (!noindex && serializedJsonLd) {
      const ldScript = document.createElement('script')
      ldScript.type = 'application/ld+json'
      ldScript.setAttribute('data-zentaro-ldjson', '1')
      ldScript.textContent = serializedJsonLd
      document.head.appendChild(ldScript)
    }
  }, [
    author,
    canonicalPath,
    canonicalUrl,
    description,
    locale,
    localeMeta.ogLocale,
    modifiedTime,
    noindex,
    ogDescription,
    ogImage,
    ogTitle,
    ogType,
    publishedTime,
    serializedArticleTags,
    serializedJsonLd,
    title,
  ])
}

export function buildOrganizationJsonLd(options: {
  description: string
  email?: string
  sameAs?: string[]
  founders?: Array<{ name: string; role: string; linkedin?: string; focus?: string }>
}) {
  const url = resolveAbsoluteUrl('/')
  const orgId = `${url.replace(/\/+$/, '')}/#organization`
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': orgId,
    name: siteConfig.companyName,
    alternateName: siteConfig.alternateNames,
    url,
    logo: {
      '@type': 'ImageObject',
      url: resolveAbsoluteUrl('/images/zentaro-mark.webp'),
    },
    description: options.description,
    foundingLocation: {
      '@type': 'Place',
      name: 'Sri Lanka',
    },
    areaServed: 'Worldwide',
    knowsAbout: [
      'Artificial Intelligence',
      'Machine Learning',
      'Deep Learning',
      'Computer Vision',
      'Generative AI',
      'Retrieval-Augmented Generation',
      'AI Agents',
      'Custom Software Engineering',
      'Data Engineering and Analytics',
      'Cybersecurity',
      'Cloud and DevOps',
      'Technical SEO and Digital Growth',
      'Technology Consulting',
    ],
    ...(options.email
      ? {
          email: options.email,
          contactPoint: [
            {
              '@type': 'ContactPoint',
              contactType: 'technical consultation',
              email: options.email,
              url: resolveAbsoluteUrl('/#contact'),
              availableLanguage: ['English', 'Sinhala', 'Tamil'],
            },
          ],
        }
      : {}),
    ...(options.sameAs && options.sameAs.length > 0 ? { sameAs: options.sameAs } : {}),
    ...(options.founders && options.founders.length > 0
      ? {
          founder: options.founders.map((f) => {
            const leaderSlug = slugifyAuthorName(f.name)
            const leaderPath = `/leadership/${leaderSlug}`
            return {
              '@type': 'Person',
              '@id': resolveAbsoluteUrl(`${leaderPath}#person`),
              name: f.name,
              jobTitle: f.role,
              ...(f.focus ? { knowsAbout: f.focus } : {}),
              ...(f.linkedin ? { sameAs: [f.linkedin] } : {}),
              url: resolveAbsoluteUrl(leaderPath),
              worksFor: { '@id': orgId },
            }
          }),
        }
      : {}),
  }
}

export function buildWebsiteJsonLd(options: { description: string; inLanguage: string }) {
  const url = resolveAbsoluteUrl('/')
  const root = url.replace(/\/+$/, '')
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${root}/#website`,
    name: siteConfig.companyName,
    alternateName: siteConfig.shortName,
    url,
    inLanguage: options.inLanguage,
    description: options.description,
    publisher: { '@id': `${root}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: `${root}/insights?search={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  }
}

export function buildWebPageJsonLd(options: {
  title: string
  description: string
  path: string
  inLanguage?: string
}) {
  const pageUrl = resolveAbsoluteUrl(options.path)
  const root = resolveAbsoluteUrl('/').replace(/\/+$/, '')
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name: options.title,
    description: options.description,
    isPartOf: { '@id': `${root}/#website` },
    about: { '@id': `${root}/#organization` },
    ...(options.inLanguage ? { inLanguage: options.inLanguage } : {}),
  }
}

export function buildFaqJsonLd(faqs: Array<{ question: string; answer: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  }
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: resolveAbsoluteUrl(item.path),
    })),
  }
}

export function buildServiceJsonLd(options: {
  name: string
  description: string
  path: string
  image: string
  serviceType?: string
  offerings?: string[]
}) {
  const root = resolveAbsoluteUrl('/').replace(/\/+$/, '')
  const serviceUrl = resolveAbsoluteUrl(options.path)
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': `${serviceUrl}#service`,
    name: options.name,
    serviceType: options.serviceType || options.name,
    description: options.description,
    url: serviceUrl,
    image: resolveAbsoluteUrl(options.image),
    areaServed: 'Worldwide',
    provider: {
      '@type': 'Organization',
      '@id': `${root}/#organization`,
      name: siteConfig.companyName,
      url: resolveAbsoluteUrl('/'),
    },
    ...(options.offerings && options.offerings.length > 0
      ? {
          hasOfferCatalog: {
            '@type': 'OfferCatalog',
            name: `${options.name} Capabilities`,
            itemListElement: options.offerings.slice(0, 10).map((item) => ({
              '@type': 'Offer',
              itemOffered: {
                '@type': 'Service',
                name: item,
              },
            })),
          },
        }
      : {}),
  }
}

export function buildPersonJsonLd(options: {
  name: string
  slug: string
  designation?: string
  description?: string
  image?: string
  expertise?: string[]
  sameAs?: string[]
  isLeadership?: boolean
}) {
  const root = resolveAbsoluteUrl('/').replace(/\/+$/, '')
  const isLeader = options.isLeadership ?? isLeadershipSlugOrName(options.slug)
  const profileUrl = resolveAbsoluteUrl(getAuthorBasePath(options.slug, isLeader))
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    '@id': `${profileUrl}#webpage`,
    url: profileUrl,
    isPartOf: { '@id': `${root}/#website` },
    mainEntity: {
      '@type': 'Person',
      '@id': `${profileUrl}#person`,
      name: options.name,
      ...(options.designation ? { jobTitle: options.designation } : {}),
      ...(options.description ? { description: options.description } : {}),
      ...(options.image ? { image: resolveAbsoluteUrl(options.image) } : {}),
      ...(options.expertise && options.expertise.length > 0 ? { knowsAbout: options.expertise } : {}),
      ...(options.sameAs && options.sameAs.length > 0 ? { sameAs: options.sameAs } : {}),
      url: profileUrl,
      worksFor: { '@id': `${root}/#organization` },
    },
  }
}

export function buildArticleJsonLd(options: {
  headline: string
  description: string
  path: string
  image?: string | null
  datePublished?: string | null
  dateModified?: string | null
  authorName: string
  authorSlug?: string | null
  authorRole?: string | null
  authorUrl?: string | null
  articleSection?: string | null
  keywords?: string[]
  wordCount?: number
}) {
  const root = resolveAbsoluteUrl('/').replace(/\/+$/, '')
  const articleUrl = resolveAbsoluteUrl(options.path)
  const resolvedAuthorSlug = options.authorSlug || slugifyAuthorName(options.authorName)
  const authorProfileUrl = resolveAbsoluteUrl(getAuthorBasePath(resolvedAuthorSlug))
  return {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    '@id': `${articleUrl}#article`,
    headline: options.headline,
    description: options.description,
    mainEntityOfPage: articleUrl,
    isPartOf: { '@id': `${root}/#website` },
    ...(options.image ? { image: [resolveAbsoluteUrl(options.image)] } : {}),
    ...(options.datePublished ? { datePublished: options.datePublished } : {}),
    ...(options.dateModified ? { dateModified: options.dateModified } : {}),
    ...(options.articleSection ? { articleSection: options.articleSection } : {}),
    ...(options.keywords && options.keywords.length > 0 ? { keywords: options.keywords.join(', ') } : {}),
    ...(options.wordCount && options.wordCount > 0 ? { wordCount: options.wordCount } : {}),
    author: {
      '@type': 'Person',
      '@id': `${authorProfileUrl}#person`,
      name: options.authorName,
      ...(options.authorRole ? { jobTitle: options.authorRole } : {}),
      url: authorProfileUrl,
      ...(options.authorUrl ? { sameAs: [options.authorUrl] } : {}),
      worksFor: { '@id': `${root}/#organization` },
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${root}/#organization`,
      name: siteConfig.companyName,
      logo: {
        '@type': 'ImageObject',
        url: resolveAbsoluteUrl('/images/zentaro-mark.webp'),
      },
    },
  }
}
