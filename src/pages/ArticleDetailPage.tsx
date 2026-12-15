import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Linkedin,
  ListTree,
  Share2,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { findAuthorProfileUrl, getAuthorBasePath } from '../config/site'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { cmsApi, type CmsArticle } from '../lib/api'
import { registerArticleContext, trackEvent } from '../lib/analytics'
import { scrollToElement, scrollToTop, setupScrollReveal } from '../lib/motion'
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildWebPageJsonLd,
  slugifyAuthorName,
  useSeoMeta,
} from '../lib/seo'

interface TocHeading {
  id: string
  text: string
  level: 2 | 3
}

function buildArticleOutlineAndHtml(sanitizedHtml: string): { html: string; headings: TocHeading[] } {
  if (typeof window === 'undefined' || !sanitizedHtml) {
    return { html: sanitizedHtml, headings: [] }
  }
  const parser = new DOMParser()
  const doc = parser.parseFromString(sanitizedHtml, 'text/html')
  const allowedEmbedHosts = new Set([
    'www.youtube.com',
    'youtube.com',
    'www.youtube-nocookie.com',
    'player.vimeo.com',
  ])
  doc.body.querySelectorAll('iframe').forEach((frame) => {
    try {
      const parsed = new URL(frame.getAttribute('src') || '')
      if (!allowedEmbedHosts.has(parsed.hostname)) {
        frame.remove()
      }
    } catch {
      frame.remove()
    }
  })
  const usedIds = new Map<string, number>()
  const headings: TocHeading[] = []

  doc.body.querySelectorAll('h2, h3').forEach((node) => {
    const text = (node.textContent || '').trim()
    if (!text) return
    const base =
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 64) || 'section'
    const count = usedIds.get(base) ?? 0
    usedIds.set(base, count + 1)
    const id = count === 0 ? base : `${base}-${count + 1}`
    node.setAttribute('id', id)
    headings.push({
      id,
      text,
      level: node.tagName.toLowerCase() === 'h3' ? 3 : 2,
    })
  })

  return {
    html: doc.body.innerHTML,
    headings,
  }
}

export default function ArticleDetailPage() {
  const { slug = '' } = useParams()
  const [searchParams] = useSearchParams()
  const isPreview = searchParams.get('preview') === '1'
  const reducedMotion = Boolean(useReducedMotion())
  const { locale, localizePath } = useI18n()
  const { ui } = useLocalizedData()

  const pageRef = useRef<HTMLDivElement>(null)
  const articleShellRef = useRef<HTMLElement>(null)
  const [article, setArticle] = useState<CmsArticle | null>(null)
  const [related, setRelated] = useState<CmsArticle[]>([])
  const [moreByAuthor, setMoreByAuthor] = useState<CmsArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [readProgress, setReadProgress] = useState(0)
  const [activeHeadingId, setActiveHeadingId] = useState('')

  const articleKeywords = Array.from(
    new Set(
      [
        article?.focus_keyword ?? '',
        ...(article?.secondary_keywords ? article.secondary_keywords.split(',') : []),
        ...(article?.tags?.map((t) => t.name) ?? []),
      ]
        .map((k) => k.trim())
        .filter(Boolean),
    ),
  )

  useSeoMeta({
    title: article ? `${article.seo_title || article.title} | Zentaro Insights` : ui.seo.insightsTitle,
    description: article?.seo_description || article?.excerpt || ui.seo.insightsDescription,
    ogTitle: article?.og_title || undefined,
    ogDescription: article?.og_description || undefined,
    canonicalPath: `/insights/${slug}`,
    canonicalUrl: article?.canonical_url || undefined,
    ogType: article ? 'article' : 'website',
    ogImage: article?.featured_image_url || undefined,
    noindex: isPreview || Boolean(error),
    publishedTime: article?.published_at,
    modifiedTime: article?.updated_at,
    author: article?.author_name,
    articleTags: article?.tags?.map((t) => t.name) ?? [],
    jsonLd:
      article && !isPreview && !error
        ? [
            buildWebPageJsonLd({
              title: `${article.seo_title || article.title} | Zentaro Insights`,
              description: article.seo_description || article.excerpt,
              path: localizePath(`/insights/${article.slug}`),
              inLanguage: locale,
            }),
            buildArticleJsonLd({
              headline: article.seo_title || article.title,
              description: article.seo_description || article.excerpt,
              path: localizePath(`/insights/${article.slug}`),
              image: article.featured_image_url,
              datePublished: article.published_at,
              dateModified: article.updated_at,
              authorName: article.author_name,
              authorSlug: article.author?.slug || slugifyAuthorName(article.author_name),
              authorRole: article.author_role,
              authorUrl: article.author?.linkedin_url || findAuthorProfileUrl(article.author_name),
              articleSection: article.category_name,
              keywords: articleKeywords,
              wordCount: article.word_count,
            }),
            buildBreadcrumbJsonLd([
              { name: 'Zentaro Technologies', path: localizePath('/') },
              { name: ui.nav.insights, path: localizePath('/insights') },
              { name: article.title, path: localizePath(`/insights/${article.slug}`) },
            ]),
          ]
        : undefined,
  })

  useEffect(() => {
    scrollToTop(true)
    setLoading(true)
    setError('')
    setReadProgress(0)
    setActiveHeadingId('')
    cmsApi
      .getPublicArticle(slug, isPreview)
      .then((res) => {
        setArticle(res.article)
        setRelated(res.related)
        setMoreByAuthor(res.moreByAuthor ?? [])
        setLoading(false)
        if (!isPreview) {
          registerArticleContext(res.article.slug, res.article.word_count)
          trackEvent('article_view', {
            path: `/insights/${res.article.slug}`,
            label: res.article.slug,
            category: res.article.category_slug || 'insights',
          })
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : ui.articlePage.unavailableTitle)
        setLoading(false)
      })
  }, [slug, isPreview, ui.articlePage.unavailableTitle])

  const { processedHtml, headings } = useMemo(() => {
    if (!article) return { processedHtml: '', headings: [] as TocHeading[] }
    const clean = DOMPurify.sanitize(article.content_html, {
      ADD_TAGS: ['iframe', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption'],
      ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'loading', 'target', 'rel', 'id', 'colspan', 'rowspan', 'scope'],
    })
    const outlined = buildArticleOutlineAndHtml(clean)
    return { processedHtml: outlined.html, headings: outlined.headings }
  }, [article])

  useEffect(() => {
    if (!article || headings.length === 0) return
    setActiveHeadingId(headings[0].id)
  }, [article, headings])

  useEffect(() => {
    if (!article) return
    const handleScroll = () => {
      const shell = articleShellRef.current
      if (shell) {
        const rect = shell.getBoundingClientRect()
        const scrollable = Math.max(1, shell.offsetHeight - window.innerHeight * 0.65)
        const scrolled = Math.min(scrollable, Math.max(0, -rect.top))
        setReadProgress(Math.round((scrolled / scrollable) * 100))
      }

      if (headings.length > 0) {
        let current = headings[0].id
        for (const h of headings) {
          const el = document.getElementById(h.id)
          if (el && el.getBoundingClientRect().top <= 130) {
            current = h.id
          }
        }
        setActiveHeadingId(current)
      }
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [article, headings])

  useEffect(() => {
    if (!article) return
    return setupScrollReveal(pageRef.current, reducedMotion)
  }, [article, reducedMotion])

  const jumpToHeading = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    scrollToElement(el, 24, reducedMotion)
    setActiveHeadingId(id)
  }

  const copyShareUrl = () => {
    const shareUrl = window.location.href.split('?')[0]
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    })
  }

  const authorProfile = article?.author
  const authorLinkedIn = authorProfile?.linkedin_url || (article ? findAuthorProfileUrl(article.author_name) : null)
  const authorWebsite = authorProfile?.website_url || ''
  const authorProfileHref = authorProfile?.slug
    ? localizePath(getAuthorBasePath(authorProfile.slug))
    : localizePath(getAuthorBasePath(article?.author_name || ''))
  const authorFilterHref = authorProfile?.slug
    ? `${localizePath('/insights')}?author=${encodeURIComponent(authorProfile.slug)}`
    : localizePath('/insights')
  const showUpdatedDate = Boolean(
    article?.updated_at &&
      article?.published_at &&
      new Date(article.updated_at).toISOString().slice(0, 10) !==
        new Date(article.published_at).toISOString().slice(0, 10),
  )
  const authorExpertiseList = authorProfile?.expertise
    ? authorProfile.expertise
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : []
  const hasLongToc = headings.length >= 2

  return (
    <div className="ent-shell" ref={pageRef}>
      <Navbar />

      {!loading && article && (
        <div
          className="article-progress-track"
          role="progressbar"
          aria-valuenow={readProgress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Reading progress"
        >
          <div className="article-progress-fill" style={{ transform: `scaleX(${readProgress / 100})` }} />
        </div>
      )}

      <main className="article-page surface-porcelain">
        {loading && (
          <div className="ent-container article-state">
            <p>{ui.articlePage.loading}</p>
          </div>
        )}

        {error && (
          <div className="ent-container article-state">
            <h1>{ui.articlePage.unavailableTitle}</h1>
            <p>{error}</p>
            <Link className="ent-pill-primary" to={localizePath('/insights')}>
              <ArrowLeft size={16} aria-hidden="true" /> {ui.articlePage.backToInsights}
            </Link>
          </div>
        )}

        {!loading && article && (
          <>
            {isPreview && (
              <div className="preview-banner">
                <div className="ent-container preview-banner-inner">
                  <span>
                    <Eye size={15} aria-hidden="true" /> {ui.articlePage.previewBannerPrefix}
                    {article.status.toUpperCase()}
                    {ui.articlePage.previewBannerMiddle}
                  </span>
                  <Link to="/admin">{ui.articlePage.returnToStudio}</Link>
                </div>
              </div>
            )}

            <article className="article-shell" ref={articleShellRef}>
              <header className="article-header">
                <div className="ent-container article-header-inner gsap-reveal-head">
                  <Link className="article-back-link" to={localizePath('/insights')}>
                    <ArrowLeft size={15} aria-hidden="true" /> {ui.articlePage.allInsights}
                  </Link>

                  {locale !== 'en' && (
                    <div className="article-lang-notice" role="status">
                      <Globe size={15} aria-hidden="true" />
                      <span>{ui.articlePage.languageNotice}</span>
                    </div>
                  )}

                  <div className="article-meta-row">
                    <span className="mono-badge">{article.category_name || ui.insightsPage.defaultCategory}</span>
                    <span className="mono-text">
                      <Clock size={13} aria-hidden="true" /> {article.reading_time_minutes} {ui.common.minRead}
                    </span>
                    {article.word_count > 0 && (
                      <span className="mono-text">
                        <BookOpen size={13} aria-hidden="true" /> {article.word_count.toLocaleString()}{' '}
                        {ui.articlePage.wordsLabel || 'words'}
                      </span>
                    )}
                    {article.published_at && (
                      <time className="mono-text" dateTime={article.published_at}>
                        <Calendar size={13} aria-hidden="true" />{' '}
                        {new Date(article.published_at).toLocaleDateString(locale, {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </time>
                    )}
                    {showUpdatedDate && article.updated_at && (
                      <time className="mono-text" dateTime={article.updated_at}>
                        Updated{' '}
                        {new Date(article.updated_at).toLocaleDateString(locale, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </time>
                    )}
                    <span className="mono-text article-editorial-type">Technical Guide</span>
                  </div>

                  <h1>{article.title}</h1>
                  <p className="article-excerpt">{article.excerpt}</p>

                  <div className="article-author-bar">
                    <div className="article-author-info">
                      <img
                        src={article.author_avatar || '/images/zentaro-mark.webp'}
                        alt={article.author_name}
                        width="48"
                        height="48"
                        decoding="async"
                      />
                      <div>
                        <Link to={authorProfileHref} className="author-profile-link">
                          <strong>{article.author_name}</strong>
                        </Link>
                        {article.author_role && <small>{article.author_role}</small>}
                      </div>
                    </div>

                    <div className="article-share-actions">
                      <button type="button" onClick={copyShareUrl} aria-label={ui.articlePage.copyAria}>
                        {copied ? <Check size={15} /> : <Copy size={15} />}
                        <span>{copied ? ui.articlePage.copied : ui.articlePage.copyLink}</span>
                      </button>
                      <a
                        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href.split('?')[0])}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={ui.articlePage.shareAria}
                      >
                        <Share2 size={15} />
                        <span>{ui.articlePage.share}</span>
                      </a>
                    </div>
                  </div>
                </div>
              </header>

              {article.featured_image_url && (
                <figure className="ent-container article-hero-figure">
                  <div className="article-hero-media-frame gsap-reveal-media">
                    <img
                      src={article.featured_image_url}
                      alt={article.featured_image_alt || article.title}
                      width={1280}
                      height={720}
                      loading="eager"
                      fetchPriority="high"
                      decoding="async"
                    />
                  </div>
                  {article.featured_image_caption && <figcaption>{article.featured_image_caption}</figcaption>}
                </figure>
              )}

              <div className={hasLongToc ? 'ent-container article-reading-layout' : 'ent-container article-body-wrap'}>
                {hasLongToc && (
                  <aside className="article-toc-aside" aria-label={ui.articlePage.tocTitle || 'Table of contents'}>
                    <div className="article-toc-card">
                      <div className="article-toc-head mono-text">
                        <ListTree size={14} aria-hidden="true" /> {ui.articlePage.tocTitle || 'On this page'}
                      </div>
                      <nav className="article-toc-nav">
                        <ul>
                          {headings.map((h) => (
                            <li key={h.id} className={h.level === 3 ? 'is-sub' : ''}>
                              <button
                                type="button"
                                className={activeHeadingId === h.id ? 'active' : ''}
                                onClick={() => jumpToHeading(h.id)}
                              >
                                {h.text}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </nav>
                    </div>
                  </aside>
                )}

                <div className="article-main-column">
                  {hasLongToc && (
                    <details className="article-mobile-toc">
                      <summary>
                        <ListTree size={15} aria-hidden="true" /> {ui.articlePage.tocTitle || 'On this page'} (
                        {headings.length})
                      </summary>
                      <ul>
                        {headings.map((h) => (
                          <li key={h.id} className={h.level === 3 ? 'is-sub' : ''}>
                            <button type="button" onClick={() => jumpToHeading(h.id)}>
                              {h.text}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  <div className="article-prose" dangerouslySetInnerHTML={{ __html: processedHtml }} />

                  {article.gallery && article.gallery.length > 0 && (
                    <section className="article-gallery" aria-label={ui.articlePage.galleryTitle}>
                      <h2>{ui.articlePage.galleryTitle}</h2>
                      <div className="article-gallery-grid">
                        {article.gallery.map((img, i) => (
                          <figure key={`${img.url}-${i}`}>
                            <img src={img.url} alt={img.alt || article.title} loading="lazy" decoding="async" />
                            {img.caption && <figcaption>{img.caption}</figcaption>}
                          </figure>
                        ))}
                      </div>
                    </section>
                  )}

                  {article.tags && article.tags.length > 0 && (
                    <div className="article-tags-row">
                      {article.tags.map((t) => (
                        <Link
                          key={t.id}
                          to={`${localizePath('/insights')}?tag=${encodeURIComponent(t.slug)}`}
                          className="article-tag-pill"
                        >
                          #{t.name}
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* DEDICATED END-OF-ARTICLE AUTHOR BIOGRAPHY & ATTRIBUTION */}
                  <section
                    className="article-author-profile gsap-reveal-head"
                    aria-label={ui.articlePage.aboutAuthorTitle || 'About the author'}
                  >
                    <div className="article-author-profile-top">
                      <img
                        src={article.author_avatar || '/images/zentaro-mark.webp'}
                        alt={article.author_name}
                        width="76"
                        height="76"
                        loading="lazy"
                        decoding="async"
                      />
                      <div className="article-author-profile-head">
                        <span className="mono-text article-author-kicker">
                          {ui.articlePage.aboutAuthorTitle || 'About the author'}
                        </span>
                        <h2>{article.author_name}</h2>
                        {article.author_role && <p className="article-author-role">{article.author_role}</p>}
                      </div>
                      <div className="article-author-links">
                        {authorLinkedIn && (
                          <a href={authorLinkedIn} target="_blank" rel="noopener noreferrer">
                            <Linkedin size={15} aria-hidden="true" />
                            <span>{ui.articlePage.linkedinLabel || 'LinkedIn'}</span>
                          </a>
                        )}
                        {authorWebsite && (
                          <a href={authorWebsite} target="_blank" rel="noopener noreferrer">
                            <ExternalLink size={15} aria-hidden="true" />
                            <span>{ui.articlePage.websiteLabel || 'Website'}</span>
                          </a>
                        )}
                      </div>
                    </div>

                    {authorProfile?.biography && <p className="article-author-bio">{authorProfile.biography}</p>}
                    {authorProfile?.background && (
                      <div className="article-author-background">
                        <span className="mono-text">{ui.articlePage.backgroundLabel || 'ENGINEERING BACKGROUND'}</span>
                        <p>{authorProfile.background}</p>
                      </div>
                    )}
                    {authorExpertiseList.length > 0 && (
                      <div className="article-author-expertise">
                        <span className="mono-text">{ui.articlePage.expertiseLabel || 'AREAS OF EXPERTISE'}</span>
                        <div className="article-author-expertise-pills">
                          {authorExpertiseList.map((skill) => (
                            <span key={skill} className="mono-badge">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="article-author-footer">
                      <Link className="article-author-all-link" to={authorProfileHref}>
                        View full contributor profile <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                      <Link className="article-author-all-link" to={authorFilterHref}>
                        {ui.articlePage.allByAuthor || 'Explore all articles by this author'}{' '}
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                    <p className="article-editorial-disclaimer">
                      Editorial note: Educational engineering guidance by Zentaro Technologies contributors; illustrative
                      architectures are separated from confidential or client-specific project outcomes.
                    </p>

                    {moreByAuthor.length > 0 && (
                      <div className="article-more-by-author">
                        <span className="mono-text">
                          {ui.articlePage.moreFromPrefix || 'More from'} {article.author_name}
                        </span>
                        <ul>
                          {moreByAuthor.map((item) => (
                            <li key={item.id}>
                              <Link
                                to={localizePath(`/insights/${item.slug}`)}
                                onClick={() =>
                                  trackEvent('article_related_click', {
                                    label: item.slug,
                                    category: item.category_slug || 'insights',
                                    metadata: { fromSlug: article.slug, source: 'more_by_author' },
                                  })
                                }
                              >
                                <strong>{item.title}</strong>
                                <span className="mono-text">
                                  {item.reading_time_minutes} {ui.common.minRead}
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </article>

            {related.length > 0 && (
              <section className="article-related surface-mist">
                <div className="ent-container">
                  <h2 className="gsap-reveal-head">{ui.articlePage.continueReading}</h2>
                  <div className="insights-archive-grid gsap-reveal-group">
                    {related.map((item) => (
                      <article className="archive-article-card" key={item.id}>
                        {item.featured_image_url && (
                          <Link
                            className="archive-card-thumb"
                            to={localizePath(`/insights/${item.slug}`)}
                            aria-label={`${ui.common.readArticle}: ${item.title}`}
                          >
                            <img
                              src={item.featured_image_url}
                              alt={item.featured_image_alt || item.title}
                              style={{ objectPosition: item.featured_image_position || 'center center' }}
                              width="1280"
                              height="720"
                              loading="lazy"
                              decoding="async"
                            />
                          </Link>
                        )}
                        <div className="archive-card-inner">
                          <div className="archive-card-meta">
                            <span className="mono-badge">{item.category_name || ui.insightsPage.defaultCategory}</span>
                            <span className="mono-text">
                              {item.reading_time_minutes} {ui.common.minRead}
                            </span>
                          </div>
                          <h3>
                            <Link
                              to={localizePath(`/insights/${item.slug}`)}
                              className="ent-cms-title-link"
                              onClick={() =>
                                trackEvent('article_related_click', {
                                  label: item.slug,
                                  category: item.category_slug || 'insights',
                                  metadata: { fromSlug: article.slug, source: 'continue_reading' },
                                })
                              }
                            >
                              {item.title}
                            </Link>
                          </h3>
                          <p>{item.excerpt}</p>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  )
}
