import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Clock, Search, Tag, X } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import { cmsApi, type CmsArticle, type CmsCategory, type CmsTag } from '../lib/api'
import { SPRING_PILL } from '../lib/motion'

export default function InsightsPage() {
  const reducedMotion = Boolean(useReducedMotion())
  const [articles, setArticles] = useState<CmsArticle[]>([])
  const [categories, setCategories] = useState<CmsCategory[]>([])
  const [tags, setTags] = useState<CmsTag[]>([])
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [selectedTag, setSelectedTag] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    window.scrollTo({ top: 0 })
    Promise.all([cmsApi.getCategories(), cmsApi.getTags()])
      .then(([catRes, tagRes]) => {
        setCategories(catRes.categories)
        setTags(tagRes.tags)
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
          search: searchQuery.trim() || undefined,
        })
        .then((res) => {
          if (active) {
            setArticles(res.articles)
            setLoading(false)
          }
        })
        .catch((err) => {
          if (active) {
            setError(err instanceof Error ? err.message : 'Unable to load articles')
            setLoading(false)
          }
        })
    }, delay)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [selectedCategory, selectedTag, searchQuery])

  const featuredArticle = useMemo(() => {
    if (selectedCategory !== 'all' || selectedTag || searchQuery.trim()) return null
    return articles.find((a) => a.featured) ?? articles[0] ?? null
  }, [articles, selectedCategory, selectedTag, searchQuery])

  const remainingArticles = useMemo(() => {
    if (!featuredArticle) return articles
    return articles.filter((a) => a.id !== featuredArticle.id)
  }, [articles, featuredArticle])

  return (
    <div className="ent-shell">
      <Navbar />

      <main className="insights-hub">
        <section className="insights-hero surface-obsidian has-atmosphere">
          <SectionAtmosphere variant="obsidian-grid" />
          <div className="ent-container">
            <span className="mono-badge">ZENTARO EDITORIAL</span>
            <h1>Insights &amp; Engineering Perspectives</h1>
            <p className="insights-hero-sub">
              Grounded essays and technical guides on applied AI, software architecture, cybersecurity, and operational
              data systems.
            </p>

            <div className="insights-controls-bar">
              <div className="insights-cat-pills" role="tablist" aria-label="Filter articles by category">
                {[{ slug: 'all', name: 'All Topics' }, ...categories].map((cat) => {
                  const active = selectedCategory === cat.slug
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={active ? 'insights-cat-pill active' : 'insights-cat-pill'}
                      onClick={() => setSelectedCategory(cat.slug)}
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

              <label className="insights-search-box" aria-label="Search articles">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search articles, topics, authors..."
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear article search">
                    <X size={14} />
                  </button>
                )}
              </label>
            </div>

            {tags.length > 0 && (
              <div className="insights-tags-strip">
                <span className="mono-text">
                  <Tag size={12} /> TAGS:
                </span>
                {selectedTag && (
                  <button type="button" className="insights-tag-chip clear" onClick={() => setSelectedTag('')}>
                    Clear filter <X size={12} />
                  </button>
                )}
                {tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    className={selectedTag === tag.slug ? 'insights-tag-chip active' : 'insights-tag-chip'}
                    onClick={() => setSelectedTag((prev) => (prev === tag.slug ? '' : tag.slug))}
                  >
                    #{tag.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="insights-body surface-porcelain">
          <div className="ent-container">
            {loading && <div className="insights-state-box">Loading editorial articles...</div>}
            {error && <div className="insights-state-box error">{error}</div>}

            {!loading && !error && featuredArticle && (
              <Link className="featured-article-card" to={`/insights/${featuredArticle.slug}`}>
                <div className="featured-article-media">
                  {featuredArticle.featured_image_url ? (
                    <img
                      src={featuredArticle.featured_image_url}
                      alt={featuredArticle.featured_image_alt || featuredArticle.title}
                    />
                  ) : (
                    <div className="featured-article-cover">
                      <span className="mono-badge">FEATURED PERSPECTIVE</span>
                      <strong>{featuredArticle.category_name || 'Zentaro Engineering'}</strong>
                    </div>
                  )}
                </div>
                <div className="featured-article-content">
                  <div className="featured-article-meta">
                    <span className="mono-badge">{featuredArticle.category_name || 'Perspective'}</span>
                    <span className="mono-text">
                      <Clock size={13} /> {featuredArticle.reading_time_minutes} min read
                    </span>
                  </div>
                  <h2>{featuredArticle.title}</h2>
                  <p>{featuredArticle.excerpt}</p>
                  <div className="featured-article-author">
                    {featuredArticle.author_avatar && (
                      <img src={featuredArticle.author_avatar} alt={featuredArticle.author_name} />
                    )}
                    <div>
                      <strong>{featuredArticle.author_name}</strong>
                      <small>{featuredArticle.author_role}</small>
                    </div>
                    <span className="featured-read-cta">
                      Read article <ArrowRight size={15} />
                    </span>
                  </div>
                </div>
              </Link>
            )}

            {!loading && !error && articles.length === 0 && (
              <div className="insights-state-box">
                No published articles matched your filter. Try clearing the search or category filter.
              </div>
            )}

            {!loading && !error && remainingArticles.length > 0 && (
              <div className="insights-archive-grid">
                {remainingArticles.map((article) => (
                  <Link className="archive-article-card" to={`/insights/${article.slug}`} key={article.id}>
                    {article.featured_image_url && (
                      <div className="archive-card-img">
                        <img
                          src={article.featured_image_url}
                          alt={article.featured_image_alt || article.title}
                          loading="lazy"
                        />
                      </div>
                    )}
                    <div className="archive-card-inner">
                      <div className="archive-card-meta">
                        <span className="mono-badge">{article.category_name || 'Perspectives'}</span>
                        <span className="mono-text">{article.reading_time_minutes} min read</span>
                      </div>
                      <h3>{article.title}</h3>
                      <p>{article.excerpt}</p>
                      <div className="archive-card-foot">
                        <span>{article.author_name}</span>
                        <time className="mono-text">
                          {article.published_at
                            ? new Date(article.published_at).toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })
                            : 'Draft'}
                        </time>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
