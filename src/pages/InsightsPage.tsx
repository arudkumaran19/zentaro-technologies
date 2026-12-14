import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Clock, Globe, Search, Tag, X } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import { findAuthorProfileUrl, getAuthorBasePath } from '../config/site'
import { useI18n } from '../i18n/I18nContext'
import { useLocalizedData } from '../i18n/useLocalizedData'
import { cmsApi, type CmsArticle, type CmsCategory, type CmsTag } from '../lib/api'
import { trackEvent } from '../lib/analytics'
import { EASE_EDITORIAL, scrollToTop, setupScrollReveal, SPRING_PILL } from '../lib/motion'
import { buildBreadcrumbJsonLd, buildWebPageJsonLd, useSeoMeta } from '../lib/seo'

export default function InsightsPage() {
  const reducedMotion = Boolean(useReducedMotion())
  const pageRef = useRef<HTMLDivElement>(null)
  const { locale, localizePath } = useI18n()
  const { ui } = useLocalizedData()

  const [searchParams, setSearchParams] = useSearchParams()
  const initialTag = searchParams.get('tag') ?? ''
  const initialCategory = searchParams.get('category') ?? 'all'
  const initialAuthor = searchParams.get('author') ?? ''
  const initialSearch = searchParams.get('search') ?? ''
  const isLatestFilter = searchParams.get('filter') === 'latest'

  const [articles, setArticles] = useState<CmsArticle[]>([])
  const [categories, setCategories] = useState<CmsCategory[]>([])
  const [tags, setTags] = useState<CmsTag[]>([])
  const [selectedCategory, setSelectedCategory] = useState(initialCategory)
  const [selectedTag, setSelectedTag] = useState(initialTag)
  const [selectedAuthor, setSelectedAuthor] = useState(initialAuthor)
  const [searchQuery, setSearchQuery] = useState(initialSearch)
  const [loading, setLoading] = useState(true)
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false)
  const [error, setError] = useState('')

  useSeoMeta({
    title: ui.seo.insightsTitle,
    description: ui.seo.insightsDescription,
    canonicalPath: '/insights',
    jsonLd: [
      {
        ...buildWebPageJsonLd({
          title: ui.seo.insightsTitle,
          description: ui.seo.insightsDescription,
          path: localizePath('/insights'),
          inLanguage: locale,
        }),
        '@type': 'CollectionPage',
        ...(articles.length > 0
          ? {
              mainEntity: {
                '@type': 'ItemList',
                itemListElement: articles.slice(0, 12).map((a, idx) => ({
                  '@type': 'ListItem',
                  position: idx + 1,
                  name: a.title,
                  url: `https://zentarotechs.com/insights/${a.slug}`,
                })),
              },
            }
          : {}),
      },
      buildBreadcrumbJsonLd([
        { name: 'Zentaro Technologies', path: localizePath('/') },
        { name: ui.nav.insights, path: localizePath('/insights') },
      ]),
    ],
  })

  useEffect(() => {
    setSelectedTag(searchParams.get('tag') ?? '')
    setSelectedCategory(searchParams.get('category') ?? 'all')
    setSelectedAuthor(searchParams.get('author') ?? '')
    const urlSearch = searchParams.get('search')
    if (urlSearch !== null) {
      setSearchQuery(urlSearch)
    }
  }, [searchParams])

  useEffect(() => {
    scrollToTop(true)
    Promise.all([cmsApi.getCategories(), cmsApi.getTags()])
      .then(([catRes, tagRes]) => {
        setCategories(Array.isArray(catRes?.categories) ? catRes.categories : [])
        setTags(Array.isArray(tagRes?.tags) ? tagRes.tags : [])
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const delay = searchQuery ? 160 : 0
    const timer = window.setTimeout(() => {
      cmsApi
        .getPublicArticles({
          category: selectedCategory,
          tag: selectedTag || undefined,
          author: selectedAuthor || undefined,
          search: searchQuery.trim() || undefined,
        })
        .then((res) => {
          if (active) {
            setArticles(Array.isArray(res?.articles) ? res.articles : [])
            setLoading(false)
            setHasLoadedOnce(true)
          }
        })
        .catch((err) => {
          if (active) {
            setError(err instanceof Error ? err.message : ui.insightsPage.loading)
            setLoading(false)
            setHasLoadedOnce(true)
          }
        })
    }, delay)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [selectedCategory, selectedTag, selectedAuthor, searchQuery, ui.insightsPage.loading])

  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (trimmed.length < 3) return
    const timer = window.setTimeout(() => {
      trackEvent('search_query', {
        label: trimmed.slice(0, 80),
        searchQuery: trimmed.slice(0, 120),
        locale,
        category: 'insights_search',
        metadata: { resultCount: articles.length },
      })
    }, 650)
    return () => window.clearTimeout(timer)
  }, [articles.length, locale, searchQuery])

  const featuredArticle = useMemo(() => {
    if (selectedCategory !== 'all' || selectedTag || selectedAuthor || searchQuery.trim() || isLatestFilter) return null
    return articles.find((a) => a.featured) ?? articles[0] ?? null
  }, [articles, selectedCategory, selectedTag, selectedAuthor, searchQuery, isLatestFilter])

  const updateTagFilter = (slug: string) => {
    setSelectedTag(slug)
    trackEvent('nav_engagement', {
      label: `tag:${slug || 'all'}`,
      category: 'insights_filter',
    })
    const next = new URLSearchParams(searchParams)
    if (slug) next.set('tag', slug)
    else next.delete('tag')
    setSearchParams(next, { replace: true })
  }

  const updateAuthorFilter = (slug: string) => {
    setSelectedAuthor(slug)
    trackEvent('nav_engagement', {
      label: `author:${slug || 'all'}`,
      category: 'insights_filter',
    })
    const next = new URLSearchParams(searchParams)
    if (slug) next.set('author', slug)
    else next.delete('author')
    setSearchParams(next, { replace: true })
  }

  const updateCategoryFilter = (slug: string) => {
    setSelectedCategory(slug)
    trackEvent('nav_engagement', {
      label: `category:${slug || 'all'}`,
      category: 'insights_filter',
    })
    const next = new URLSearchParams(searchParams)
    if (slug && slug !== 'all') next.set('category', slug)
    else next.delete('category')
    setSearchParams(next, { replace: true })
  }

  const remainingArticles = useMemo(() => {
    if (!featuredArticle) return articles
    return articles.filter((a) => a.id !== featuredArticle.id)
  }, [articles, featuredArticle])

  useEffect(
    () => setupScrollReveal(pageRef.current, reducedMotion),
    [reducedMotion, hasLoadedOnce],
  )

  return (
    <div className="ent-shell" ref={pageRef}>
      <Navbar />

      <main className="insights-hub">
        <section className="insights-hero surface-navy has-atmosphere">
          <SectionAtmosphere variant="navy-grid" />
          <div className="ent-container">
            <div className="gsap-reveal-head">
              <span className="mono-badge">{ui.insightsPage.badge}</span>
              <h1>{ui.insightsPage.heading}</h1>
              <p className="insights-hero-sub">{ui.insightsPage.subheading}</p>
            </div>

            {locale !== 'en' && (
              <div className="insights-lang-notice" role="status">
                <Globe size={15} aria-hidden="true" />
                <span>{ui.insightsPage.englishNotice}</span>
              </div>
            )}

            <div className="insights-controls-bar">
              <div className="insights-cat-pills" role="tablist" aria-label={ui.insightsPage.allTopics}>
                {[
                  { slug: 'all', name: ui.insightsPage.allTopics },
                  ...categories.filter(
                    (cat) => (cat.article_count ?? 1) > 0 || cat.slug === selectedCategory,
                  ),
                ].map((cat) => {
                  const active = selectedCategory === cat.slug
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={active ? 'insights-cat-pill active' : 'insights-cat-pill'}
                      data-tooltip={cat.slug ? `Filter articles by ${cat.name}` : 'Show articles across all topics'}
                      onClick={() => updateCategoryFilter(cat.slug)}
                    >
                      {active && !reducedMotion && (
                        <motion.span
                          layoutId="insights-cat-pill"
                          className="insights-cat-bg"
                          transition={SPRING_PILL}
                        />
                      )}
                      <span>{cat.name}</span>
                    </button>
                  )
                })}
              </div>

              <label className="insights-search-box" aria-label={ui.insightsPage.searchAria}>
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={ui.insightsPage.searchPlaceholder}
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery('')} aria-label={ui.insightsPage.clearSearchAria}>
                    <X size={14} />
                  </button>
                )}
              </label>
            </div>

            {(tags.length > 0 || selectedAuthor) && (
              <div className="insights-tags-strip">
                <span className="mono-text">
                  <Tag size={12} aria-hidden="true" /> {ui.insightsPage.tagsLabel}
                </span>
                {selectedAuthor && (
                  <button type="button" className="insights-tag-chip clear" onClick={() => updateAuthorFilter('')}>
                    {ui.insightsPage.authorFilterPrefix || 'Author:'} {articles[0]?.author_name || selectedAuthor} <X size={12} />
                  </button>
                )}
                {selectedTag && (
                  <button type="button" className="insights-tag-chip clear" onClick={() => updateTagFilter('')}>
                    {ui.insightsPage.clearFilter} <X size={12} />
                  </button>
                )}
                {tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    className={selectedTag === tag.slug ? 'insights-tag-chip active' : 'insights-tag-chip'}
                    onClick={() => updateTagFilter(selectedTag === tag.slug ? '' : tag.slug)}
                  >
                    #{tag.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="insights-body surface-pearl" aria-busy={loading}>
          <div className="ent-container">
            {!hasLoadedOnce && loading && <div className="insights-state-box">{ui.insightsPage.loading}</div>}
            {error && <div className="insights-state-box error">{error}</div>}

            {hasLoadedOnce && !error && (
              <div className={loading ? 'insights-results-shell is-updating' : 'insights-results-shell'}>
                <motion.div
                  key={`${selectedCategory}:${selectedTag}:${selectedAuthor}:${isLatestFilter}`}
                  initial={reducedMotion ? false : { opacity: 0.92 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.16, ease: EASE_EDITORIAL }}
                >
                  {featuredArticle &&
                    (() => {
                      const featuredAuthorUrl = findAuthorProfileUrl(featuredArticle.author_name)
                      return (
                        <article className="featured-article-card gsap-reveal-head">
                          <Link
                            className="featured-article-media gsap-reveal-media"
                            to={localizePath(`/insights/${featuredArticle.slug}`)}
                            aria-label={`${ui.common.readArticle}: ${featuredArticle.title}`}
                          >
                            {featuredArticle.featured_image_url ? (
                              <img
                                src={featuredArticle.featured_image_url}
                                alt={featuredArticle.featured_image_alt || featuredArticle.title}
                                style={{ objectPosition: featuredArticle.featured_image_position || 'center center' }}
                                width="1280"
                                height="720"
                                decoding="async"
                              />
                            ) : (
                              <div className="featured-article-cover">
                                <span className="mono-badge">{ui.insightsPage.featuredBadge}</span>
                                <strong>{featuredArticle.category_name || ui.insightsPage.featuredTitleDefault}</strong>
                              </div>
                            )}
                          </Link>
                          <div className="featured-article-content">
                            <div className="featured-article-meta">
                              <span className="mono-badge">
                                {featuredArticle.category_name || ui.insightsPage.defaultCategory}
                              </span>
                              <span className="mono-text">
                                <Clock size={13} aria-hidden="true" /> {featuredArticle.reading_time_minutes}{' '}
                                {ui.common.minRead}
                              </span>
                            </div>
                            <h2>
                              <Link to={localizePath(`/insights/${featuredArticle.slug}`)} className="ent-cms-title-link">
                                {featuredArticle.title}
                              </Link>
                            </h2>
                            <p>{featuredArticle.excerpt}</p>
                            <div className="featured-article-author">
                              <img
                                src={featuredArticle.author_avatar || '/images/zentaro-mark.webp'}
                                alt={featuredArticle.author_name}
                                width="40"
                                height="40"
                                decoding="async"
                              />
                              <div>
                                {featuredArticle.author?.slug ? (
                                  <Link
                                    to={localizePath(getAuthorBasePath(featuredArticle.author.slug))}
                                    className="author-profile-link"
                                  >
                                    <strong>{featuredArticle.author_name}</strong>
                                  </Link>
                                ) : featuredAuthorUrl ? (
                                  <a
                                    href={featuredAuthorUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="author-profile-link"
                                  >
                                    <strong>{featuredArticle.author_name}</strong>
                                  </a>
                                ) : (
                                  <Link to={`${localizePath('/')}#leadership`} className="author-profile-link">
                                    <strong>{featuredArticle.author_name}</strong>
                                  </Link>
                                )}
                                {featuredArticle.author_role && <small>{featuredArticle.author_role}</small>}
                              </div>
                            </div>
                            <Link className="ent-pill-primary" to={localizePath(`/insights/${featuredArticle.slug}`)}>
                              {ui.insightsPage.readArticle} <ArrowRight size={15} aria-hidden="true" />
                            </Link>
                          </div>
                        </article>
                      )
                    })()}

                  {remainingArticles.length > 0 && (
                    <>
                      {featuredArticle && <h2 className="insights-grid-heading gsap-reveal-head">{ui.insightsPage.morePerspectives}</h2>}
                      <div className="insights-archive-grid gsap-reveal-group">
                        {remainingArticles.map((article) => {
                          const authorUrl = findAuthorProfileUrl(article.author_name)
                          return (
                            <article className="archive-article-card" key={article.id}>
                              {article.featured_image_url && (
                                <Link
                                  className="archive-card-thumb"
                                  to={localizePath(`/insights/${article.slug}`)}
                                  aria-label={`${ui.common.readArticle}: ${article.title}`}
                                >
                                  <img
                                    src={article.featured_image_url}
                                    alt={article.featured_image_alt || article.title}
                                    style={{ objectPosition: article.featured_image_position || 'center center' }}
                                    width="1280"
                                    height="720"
                                    loading="lazy"
                                    decoding="async"
                                  />
                                </Link>
                              )}
                              <div className="archive-card-inner">
                                <div className="archive-card-meta">
                                  <span className="mono-badge">{article.category_name || ui.insightsPage.defaultCategory}</span>
                                  <span className="mono-text">
                                    {article.reading_time_minutes} {ui.common.minRead}
                                  </span>
                                </div>
                                <h3>
                                  <Link to={localizePath(`/insights/${article.slug}`)} className="ent-cms-title-link">
                                    {article.title}
                                  </Link>
                                </h3>
                                <p>{article.excerpt}</p>
                                <div className="archive-card-footer">
                                  <div className="ent-author-chip compact">
                                    <img
                                      src={article.author_avatar || '/images/zentaro-mark.webp'}
                                      alt={article.author_name}
                                      width="24"
                                      height="24"
                                      loading="lazy"
                                      decoding="async"
                                    />
                                    <div className="ent-author-meta">
                                      {article.author?.slug ? (
                                        <Link to={localizePath(getAuthorBasePath(article.author.slug))}>
                                          {article.author_name}
                                        </Link>
                                      ) : authorUrl ? (
                                        <a href={authorUrl} target="_blank" rel="noopener noreferrer">
                                          {article.author_name}
                                        </a>
                                      ) : (
                                        <Link to={`${localizePath('/')}#leadership`}>{article.author_name}</Link>
                                      )}
                                    </div>
                                  </div>
                                  <Link className="archive-read-cta" to={localizePath(`/insights/${article.slug}`)}>
                                    {ui.insightsPage.readArrow} <ArrowRight size={14} aria-hidden="true" />
                                  </Link>
                                </div>
                              </div>
                            </article>
                          )
                        })}
                      </div>
                    </>
                  )}

                  {articles.length === 0 && (
                    <div className="insights-state-box">
                      <h3>{ui.insightsPage.noMatchTitle}</h3>
                      <p>{ui.insightsPage.noMatchDesc}</p>
                      <button
                        type="button"
                        className="ent-pill-outline-dark"
                        onClick={() => {
                          setSearchQuery('')
                          updateAuthorFilter('')
                          updateCategoryFilter('all')
                          updateTagFilter('')
                        }}
                      >
                        {ui.insightsPage.resetFilters}
                      </button>
                    </div>
                  )}
                </motion.div>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
