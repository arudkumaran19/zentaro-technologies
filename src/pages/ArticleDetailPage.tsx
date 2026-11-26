import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { ArrowLeft, Calendar, Check, Clock, Copy, Eye, Share2 } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { cmsApi, type CmsArticle } from '../lib/api'

export default function ArticleDetailPage() {
  const { slug = '' } = useParams()
  const [searchParams] = useSearchParams()
  const isPreview = searchParams.get('preview') === '1'

  const [article, setArticle] = useState<CmsArticle | null>(null)
  const [related, setRelated] = useState<CmsArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    window.scrollTo({ top: 0 })
    setLoading(true)
    setError('')
    cmsApi
      .getPublicArticle(slug, isPreview)
      .then((res) => {
        setArticle(res.article)
        setRelated(res.related)
        document.title = `${res.article.seo_title || res.article.title} — Zentaro Insights`
        setLoading(false)
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Article not found')
        setLoading(false)
      })
  }, [slug, isPreview])

  const cleanHtml = useMemo(() => {
    if (!article) return ''
    return DOMPurify.sanitize(article.content_html, {
      ADD_TAGS: ['iframe'],
      ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'loading', 'target', 'rel'],
    })
  }, [article])

  const copyShareUrl = () => {
    const shareUrl = window.location.href.split('?')[0]
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    })
  }

  return (
    <div className="ent-shell">
      <Navbar />

      <main className="article-page surface-porcelain">
        {loading && (
          <div className="ent-container article-state">
            <p>Loading article...</p>
          </div>
        )}

        {error && (
          <div className="ent-container article-state">
            <h1>Article unavailable</h1>
            <p>{error}</p>
            <Link className="ent-pill-primary" to="/insights">
              <ArrowLeft size={16} /> Back to Insights
            </Link>
          </div>
        )}

        {!loading && article && (
          <>
            {isPreview && (
              <div className="preview-banner">
                <div className="ent-container preview-banner-inner">
                  <span>
                    <Eye size={15} /> Preview mode ({article.status.toUpperCase()}) — visible only to authenticated
                    editors.
                  </span>
                  <Link to="/admin">Return to CMS Studio</Link>
                </div>
              </div>
            )}

            <article className="article-shell">
              <header className="article-header">
                <div className="ent-container article-header-inner">
                  <Link className="article-back-link" to="/insights">
                    <ArrowLeft size={15} /> All Insights
                  </Link>

                  <div className="article-meta-row">
                    <span className="mono-badge">{article.category_name || 'Perspectives'}</span>
                    <span className="mono-text">
                      <Clock size={13} /> {article.reading_time_minutes} min read
                    </span>
                    {article.published_at && (
                      <time className="mono-text" dateTime={article.published_at}>
                        <Calendar size={13} />{' '}
                        {new Date(article.published_at).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </time>
                    )}
                  </div>

                  <h1>{article.title}</h1>
                  <p className="article-excerpt">{article.excerpt}</p>

                  <div className="article-author-bar">
                    <div className="article-author-info">
                      {article.author_avatar && <img src={article.author_avatar} alt={article.author_name} />}
                      <div>
                        <strong>{article.author_name}</strong>
                        <small>{article.author_role}</small>
                      </div>
                    </div>

                    <div className="article-share-actions">
                      <button type="button" onClick={copyShareUrl} aria-label="Copy article link">
                        {copied ? <Check size={15} /> : <Copy size={15} />}
                        <span>{copied ? 'Copied' : 'Copy link'}</span>
                      </button>
                      <a
                        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href.split('?')[0])}`}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Share on LinkedIn"
                      >
                        <Share2 size={15} />
                        <span>Share</span>
                      </a>
                    </div>
                  </div>
                </div>
              </header>

              {article.featured_image_url && (
                <figure className="ent-container article-hero-figure">
                  <img
                    src={article.featured_image_url}
                    alt={article.featured_image_alt || article.title}
                  />
                  {article.featured_image_caption && <figcaption>{article.featured_image_caption}</figcaption>}
                </figure>
              )}

              <div className="ent-container article-body-wrap">
                <div className="article-prose" dangerouslySetInnerHTML={{ __html: cleanHtml }} />

                {article.gallery && article.gallery.length > 0 && (
                  <section className="article-gallery" aria-label="Article image gallery">
                    <h3>Image Gallery</h3>
                    <div className="article-gallery-grid">
                      {article.gallery.map((img, i) => (
                        <figure key={`${img.url}-${i}`}>
                          <img src={img.url} alt={img.alt || article.title} loading="lazy" />
                          {img.caption && <figcaption>{img.caption}</figcaption>}
                        </figure>
                      ))}
                    </div>
                  </section>
                )}

                {article.tags && article.tags.length > 0 && (
                  <div className="article-tags-row">
                    {article.tags.map((t) => (
                      <Link key={t.id} to="/insights" className="article-tag-pill">
                        #{t.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </article>

            {related.length > 0 && (
              <section className="article-related surface-mist">
                <div className="ent-container">
                  <h2>Continue reading</h2>
                  <div className="insights-archive-grid">
                    {related.map((item) => (
                      <Link className="archive-article-card" to={`/insights/${item.slug}`} key={item.id}>
                        <div className="archive-card-inner">
                          <div className="archive-card-meta">
                            <span className="mono-badge">{item.category_name || 'Perspectives'}</span>
                            <span className="mono-text">{item.reading_time_minutes} min read</span>
                          </div>
                          <h3>{item.title}</h3>
                          <p>{item.excerpt}</p>
                        </div>
                      </Link>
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
