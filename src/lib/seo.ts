import { useEffect } from 'react'
import { siteConfig } from '../config/site'
import { buildLocalizedPath, extractLocaleFromPath, getLocaleMeta, SUPPORTED_LOCALES } from '../i18n/config'
import { useI18n } from '../i18n/I18nContext'

export interface SeoMetaOptions {
  title: string
  description: string
  canonicalPath?: string
  canonicalUrl?: string
  ogType?: 'website' | 'article'
  ogImage?: string
  noindex?: boolean
  publishedTime?: string | null
  modifiedTime?: string | null
  author?: string | null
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
    (typeof window !== 'undefined' && isLocal ? window.location.origin : 'https://zentarotechnologies.com')
  const normalizedPath = clean.startsWith('/') ? clean : `/${clean}`
  return base ? `${base}${normalizedPath}` : normalizedPath
}

export function useSeoMeta(options: SeoMetaOptions) {
  const { locale } = useI18n()
  const localeMeta = getLocaleMeta(locale)
  const {
    title,
    description,
    canonicalPath,
    canonicalUrl,
    ogType = 'website',
    ogImage = '/images/capabilities/ai-systems.webp',
    noindex = false,
    publishedTime,
    modifiedTime,
    author,
    jsonLd,
  } = options
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : ''

  useEffect(() => {
    const rawPath = canonicalPath ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
    const { basePath } = extractLocaleFromPath(rawPath)
    const localizedCanonicalPath = noindex ? rawPath : buildLocalizedPath(basePath, locale)

    const resolvedCanonical = canonicalUrl?.trim()
      ? resolveAbsoluteUrl(canonicalUrl)
      : resolveAbsoluteUrl(localizedCanonicalPath)

    const resolvedImage = resolveAbsoluteUrl(ogImage || '/images/capabilities/ai-systems.webp')
    const directives = noindex ? 'noindex, nofollow' : 'index, follow'

    document.title = title
    document.documentElement.lang = locale
    setMetaTag('name', 'description', description)
    setMetaTag('name', 'robots', directives)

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

    setMetaTag('property', 'og:site_name', 'Zentaro Technologies')
    setMetaTag('property', 'og:locale', localeMeta.ogLocale)
    setMetaTag('property', 'og:title', title)
    setMetaTag('property', 'og:description', description)
    setMetaTag('property', 'og:type', ogType)
    setMetaTag('property', 'og:url', resolvedCanonical)
    setMetaTag('property', 'og:image', resolvedImage)

    setMetaTag('name', 'twitter:card', 'summary_large_image')
    setMetaTag('name', 'twitter:title', title)
    setMetaTag('name', 'twitter:description', description)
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
    ogImage,
    ogType,
    publishedTime,
    serializedJsonLd,
    title,
  ])
}

export function buildOrganizationJsonLd(options: {
  description: string
  email?: string
  sameAs?: string[]
}) {
  const url = resolveAbsoluteUrl('/')
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Zentaro Technologies',
    url,
    logo: resolveAbsoluteUrl('/images/zentaro-mark.webp'),
    description: options.description,
    ...(options.email ? { email: options.email } : {}),
    ...(options.sameAs && options.sameAs.length > 0 ? { sameAs: options.sameAs } : {}),
  }
}

export function buildWebsiteJsonLd(options: { description: string; inLanguage: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Zentaro Technologies',
    url: resolveAbsoluteUrl('/'),
    inLanguage: options.inLanguage,
    description: options.description,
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
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: options.name,
    description: options.description,
    url: resolveAbsoluteUrl(options.path),
    image: resolveAbsoluteUrl(options.image),
    provider: {
      '@type': 'Organization',
      name: 'Zentaro Technologies',
      url: resolveAbsoluteUrl('/'),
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
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: options.headline,
    description: options.description,
    mainEntityOfPage: resolveAbsoluteUrl(options.path),
    ...(options.image ? { image: [resolveAbsoluteUrl(options.image)] } : {}),
    ...(options.datePublished ? { datePublished: options.datePublished } : {}),
    ...(options.dateModified ? { dateModified: options.dateModified } : {}),
    author: {
      '@type': 'Person',
      name: options.authorName,
    },
    publisher: {
      '@type': 'Organization',
      name: 'Zentaro Technologies',
      logo: {
        '@type': 'ImageObject',
        url: resolveAbsoluteUrl('/images/zentaro-mark.webp'),
      },
    },
  }
}
