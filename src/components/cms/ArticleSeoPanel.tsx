import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Code2, Eye, Globe, Info, Search } from 'lucide-react'
import type { ArticlePayload, CmsArticle } from '../../lib/api'
import { buildArticleJsonLd, resolveAbsoluteUrl, slugifyAuthorName } from '../../lib/seo'

interface ArticleSeoPanelProps {
  form: ArticlePayload
  onChange: (next: ArticlePayload) => void
  allArticles: CmsArticle[]
  editingId: number | 'new' | null
  categoryName?: string | null
  wordCount: number
  readMinutes: number
  tags: string[]
}

interface CheckItem {
  id: string
  status: 'pass' | 'warn' | 'fail'
  label: string
  detail: string
}

const KNOWN_INTERNAL_PREFIXES = [
  '/',
  '/services',
  '/insights',
  '/authors',
  '/careers',
  '/privacy',
  '/cookies',
  '/terms',
]

function analyzeArticleContent(html: string) {
  if (typeof window === 'undefined' || !html) {
    return {
      plainText: '',
      embeddedH1Count: 0,
      h2Count: 0,
      h3Count: 0,
      skippedHeadingJump: false,
      imagesMissingAlt: 0,
      totalInlineImages: 0,
      internalLinksCount: 0,
      brokenInternalLinks: [] as string[],
      avgSentenceLength: 0,
    }
  }

  const doc = new DOMParser().parseFromString(html, 'text/html')
  const plainText = (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim()
  const embeddedH1Count = doc.querySelectorAll('h1').length
  const headingEls = Array.from(doc.querySelectorAll('h2, h3, h4, h5'))
  const h2Count = headingEls.filter((el) => el.tagName === 'H2').length
  const h3Count = headingEls.filter((el) => el.tagName === 'H3').length

  let skippedHeadingJump = false
  let prevLevel = 1
  for (const el of headingEls) {
    const level = Number(el.tagName.slice(1))
    if (level - prevLevel > 1) {
      skippedHeadingJump = true
      break
    }
    prevLevel = level
  }

  const inlineImages = Array.from(doc.querySelectorAll('img'))
  const imagesMissingAlt = inlineImages.filter((img) => !(img.getAttribute('alt') ?? '').trim()).length

  const anchors = Array.from(doc.querySelectorAll('a'))
  let internalLinksCount = 0
  const brokenInternalLinks: string[] = []
  for (const anchor of anchors) {
    const href = (anchor.getAttribute('href') ?? '').trim()
    if (!href || href === '#' || href.toLowerCase().startsWith('javascript:')) {
      brokenInternalLinks.push(href || '(empty href)')
      continue
    }
    if (href.startsWith('/') && !href.startsWith('//')) {
      const cleanPath = href.split(/[?#]/)[0] || '/'
      const validRoot =
        cleanPath === '/' ||
        KNOWN_INTERNAL_PREFIXES.some((prefix) => prefix !== '/' && cleanPath.startsWith(prefix))
      if (!validRoot) {
        brokenInternalLinks.push(href)
      } else {
        internalLinksCount += 1
      }
    }
  }

  const sentences = plainText
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
  const totalSentenceWords = sentences.reduce((acc, s) => acc + s.split(/\s+/).length, 0)
  const avgSentenceLength = sentences.length > 0 ? Math.round(totalSentenceWords / sentences.length) : 0

  return {
    plainText,
    embeddedH1Count,
    h2Count,
    h3Count,
    skippedHeadingJump,
    imagesMissingAlt,
    totalInlineImages: inlineImages.length,
    internalLinksCount,
    brokenInternalLinks,
    avgSentenceLength,
  }
}

export default function ArticleSeoPanel({
  form,
  onChange,
  allArticles,
  editingId,
  categoryName,
  wordCount,
  readMinutes,
  tags,
}: ArticleSeoPanelProps) {
  const [showSchemaPreview, setShowSchemaPreview] = useState(false)

  const effectiveTitle = (form.seo_title || form.title || '').trim()
  const effectiveDescription = (form.seo_description || form.excerpt || '').trim()
  const effectiveSlug = (form.slug || slugifyAuthorName(form.title) || 'article-slug').trim()
  const effectiveOgTitle = (form.og_title || effectiveTitle || 'Article headline').trim()
  const effectiveOgDesc = (form.og_description || effectiveDescription || 'Article summary preview').trim()
  const displayCanonical = form.canonical_url.trim()
    ? resolveAbsoluteUrl(form.canonical_url.trim())
    : `https://zentarotechs.com/insights/${effectiveSlug}`

  const analysis = useMemo(() => analyzeArticleContent(form.content_html), [form.content_html])

  const duplicateConflict = useMemo(() => {
    const normTitle = form.title.trim().toLowerCase()
    const normSeoTitle = (form.seo_title || '').trim().toLowerCase()
    const normSlug = effectiveSlug.toLowerCase()
    return allArticles.find((a) => {
      if (typeof editingId === 'number' && a.id === editingId) return false
      const aTitle = a.title.trim().toLowerCase()
      const aSeo = (a.seo_title || '').trim().toLowerCase()
      return (
        (normTitle && aTitle === normTitle) ||
        (normSeoTitle && (aSeo === normSeoTitle || aTitle === normSeoTitle)) ||
        (normSlug && a.slug.toLowerCase() === normSlug)
      )
    })
  }, [allArticles, editingId, effectiveSlug, form.seo_title, form.title])

  const checks = useMemo<CheckItem[]>(() => {
    const list: CheckItem[] = []
    const focusKw = (form.focus_keyword ?? '').trim().toLowerCase()

    // 1. SEO Title length
    if (!effectiveTitle) {
      list.push({ id: 'title', status: 'fail', label: 'SEO title missing', detail: 'Add a clear headline or custom SEO title.' })
    } else if (effectiveTitle.length < 30 || effectiveTitle.length > 65) {
      list.push({
        id: 'title',
        status: 'warn',
        label: `SEO title (${effectiveTitle.length} chars)`,
        detail: 'Target 30 to 65 characters so search snippets display without truncation.',
      })
    } else {
      list.push({
        id: 'title',
        status: 'pass',
        label: `SEO title (${effectiveTitle.length} chars)`,
        detail: 'Optimal headline length for SERP display.',
      })
    }

    // 2. Duplicate title or slug
    if (duplicateConflict) {
      list.push({
        id: 'dup',
        status: 'fail',
        label: 'Duplicate title or slug detected',
        detail: `Matches existing article "${duplicateConflict.title}" (/insights/${duplicateConflict.slug}).`,
      })
    } else {
      list.push({
        id: 'dup',
        status: 'pass',
        label: 'Unique title & URL slug',
        detail: 'No conflicting titles or slugs across CMS articles.',
      })
    }

    // 3. Meta Description
    if (!effectiveDescription) {
      list.push({
        id: 'desc',
        status: 'fail',
        label: 'Meta description missing',
        detail: 'Provide an excerpt or dedicated meta description (120 to 160 chars).',
      })
    } else if (effectiveDescription.length < 100 || effectiveDescription.length > 165) {
      list.push({
        id: 'desc',
        status: 'warn',
        label: `Meta description (${effectiveDescription.length} chars)`,
        detail: 'Aim for 120 to 160 characters for complete search snippets.',
      })
    } else {
      list.push({
        id: 'desc',
        status: 'pass',
        label: `Meta description (${effectiveDescription.length} chars)`,
        detail: 'Strong descriptive summary length.',
      })
    }

    // 4. Focus keyword alignment
    if (!focusKw) {
      list.push({
        id: 'kw',
        status: 'warn',
        label: 'Focus keyword not set',
        detail: 'Set a primary topic phrase to verify title, description, and body alignment.',
      })
    } else {
      const inTitle = effectiveTitle.toLowerCase().includes(focusKw)
      const inDesc = effectiveDescription.toLowerCase().includes(focusKw)
      const inBody = analysis.plainText.toLowerCase().includes(focusKw)
      if (inTitle && inDesc && inBody) {
        list.push({
          id: 'kw',
          status: 'pass',
          label: `Focus keyword "${(form.focus_keyword ?? '').trim()}" covered`,
          detail: 'Present in title, meta description, and article body.',
        })
      } else {
        const missing = [!inTitle && 'title', !inDesc && 'description', !inBody && 'body text'].filter(Boolean).join(', ')
        list.push({
          id: 'kw',
          status: 'warn',
          label: 'Partial focus keyword placement',
          detail: `Missing natural mention in: ${missing}.`,
        })
      }
    }

    // 5. Image alt text
    if (!form.featured_image_url.trim()) {
      list.push({
        id: 'img',
        status: 'warn',
        label: 'Featured social image missing',
        detail: 'Add a 16:9 WebP/PNG image for social previews and Google Discover eligibility.',
      })
    } else if (!form.featured_image_alt.trim()) {
      list.push({
        id: 'img',
        status: 'fail',
        label: 'Featured image alt text empty',
        detail: 'Add descriptive alt text explaining the diagram or visual subject.',
      })
    } else if (analysis.imagesMissingAlt > 0) {
      list.push({
        id: 'img',
        status: 'warn',
        label: `${analysis.imagesMissingAlt} inline image(s) missing alt`,
        detail: 'Update alt attributes on embedded article images.',
      })
    } else {
      list.push({
        id: 'img',
        status: 'pass',
        label: 'Images & alt attributes valid',
        detail: 'Featured visual and embedded images include descriptive alt text.',
      })
    }

    // 6. Heading structure
    if (analysis.embeddedH1Count > 0) {
      list.push({
        id: 'headings',
        status: 'fail',
        label: `${analysis.embeddedH1Count} H1 tag inside body`,
        detail: 'Use H2 and H3 inside rich text. The article headline renders the sole page H1.',
      })
    } else if (analysis.skippedHeadingJump) {
      list.push({
        id: 'headings',
        status: 'warn',
        label: 'Skipped heading hierarchy level',
        detail: 'Avoid jumping directly from H2 to H4; nest subsections sequentially (H2 -> H3).',
      })
    } else if (analysis.h2Count < 2) {
      list.push({
        id: 'headings',
        status: 'warn',
        label: `${analysis.h2Count} H2 section heading(s)`,
        detail: 'Structure technical guides with at least 2 descriptive H2 headings for answer extraction.',
      })
    } else {
      list.push({
        id: 'headings',
        status: 'pass',
        label: `Clean heading hierarchy (${analysis.h2Count} H2, ${analysis.h3Count} H3)`,
        detail: 'Single page H1 with structured H2/H3 subsections.',
      })
    }

    // 7. Internal links
    if (analysis.brokenInternalLinks.length > 0) {
      list.push({
        id: 'links',
        status: 'fail',
        label: `${analysis.brokenInternalLinks.length} malformed internal link(s)`,
        detail: `Check link target(s): ${analysis.brokenInternalLinks.slice(0, 3).join(', ')}`,
      })
    } else if (analysis.internalLinksCount === 0) {
      list.push({
        id: 'links',
        status: 'warn',
        label: 'No internal cross-links',
        detail: 'Link naturally to related /services/... or /insights/... pages.',
      })
    } else {
      list.push({
        id: 'links',
        status: 'pass',
        label: `${analysis.internalLinksCount} valid internal link(s)`,
        detail: 'Connects topical authority between services and guides.',
      })
    }

    // 8. Readability & depth
    if (wordCount < 600) {
      list.push({
        id: 'depth',
        status: 'warn',
        label: `Short draft depth (${wordCount} words)`,
        detail: `~${readMinutes} min read. Technical authority articles typically need 900+ words.`,
      })
    } else if (analysis.avgSentenceLength > 28) {
      list.push({
        id: 'depth',
        status: 'warn',
        label: `Dense sentences (avg ${analysis.avgSentenceLength} words)`,
        detail: 'Break long technical sentences under 25 words where practical for scannability.',
      })
    } else {
      list.push({
        id: 'depth',
        status: 'pass',
        label: `Readable depth (${wordCount.toLocaleString()} words, avg ${analysis.avgSentenceLength || '-'}w/sentence)`,
        detail: `Estimated ${readMinutes} min read with clear technical pacing.`,
      })
    }

    return list
  }, [
    analysis,
    duplicateConflict,
    effectiveDescription,
    effectiveTitle,
    form.featured_image_alt,
    form.featured_image_url,
    form.focus_keyword,
    readMinutes,
    wordCount,
  ])

  const schemaObject = useMemo(() => {
    const keywords = Array.from(
      new Set(
        [
          form.focus_keyword ?? '',
          ...(form.secondary_keywords ? form.secondary_keywords.split(',') : []),
          ...tags,
        ]
          .map((k) => k.trim())
          .filter(Boolean),
      ),
    )
    return buildArticleJsonLd({
      headline: effectiveTitle || form.title || 'Untitled Article',
      description: effectiveDescription || form.excerpt || '',
      path: `/insights/${effectiveSlug}`,
      image: form.featured_image_url || '/images/capabilities/ai-systems.webp',
      datePublished: form.published_at || new Date().toISOString(),
      dateModified: new Date().toISOString(),
      authorName: form.author_name || 'Zentaro Engineering Team',
      authorRole: form.author_role,
      articleSection: categoryName || 'Engineering Insights',
      keywords,
      wordCount,
    })
  }, [categoryName, effectiveDescription, effectiveSlug, effectiveTitle, form, tags, wordCount])

  const passCount = checks.filter((c) => c.status === 'pass').length
  const failCount = checks.filter((c) => c.status === 'fail').length

  return (
    <div className="admin-side-box admin-seo-workbench">
      <div className="admin-seo-head">
        <h3>SEO, GEO &amp; Publication Readiness</h3>
        <span className={`admin-seo-score mono-text ${failCount > 0 ? 'has-fail' : passCount === checks.length ? 'all-good' : 'has-warn'}`}>
          {passCount}/{checks.length} checks passed
        </span>
      </div>

      <label>
        Focus Keyword / Topic Phrase
        <input
          type="text"
          value={form.focus_keyword ?? ''}
          onChange={(e) => onChange({ ...form, focus_keyword: e.target.value })}
          placeholder="e.g. custom computer vision models"
        />
      </label>

      <label>
        Secondary Keywords (comma separated)
        <input
          type="text"
          value={form.secondary_keywords ?? ''}
          onChange={(e) => onChange({ ...form, secondary_keywords: e.target.value })}
          placeholder="deep learning, dataset curation, MLOps"
        />
      </label>

      <label>
        SEO Title <small className="mono-text">({effectiveTitle.length}/65 chars)</small>
        <input
          type="text"
          value={form.seo_title}
          onChange={(e) => onChange({ ...form, seo_title: e.target.value })}
          placeholder="Defaults to article title"
        />
      </label>

      <label>
        Meta Description <small className="mono-text">({effectiveDescription.length}/160 chars)</small>
        <textarea
          rows={2}
          value={form.seo_description}
          onChange={(e) => onChange({ ...form, seo_description: e.target.value })}
          placeholder="Defaults to executive excerpt"
        />
      </label>

      <label>
        Canonical URL (optional override)
        <input
          type="text"
          value={form.canonical_url}
          onChange={(e) => onChange({ ...form, canonical_url: e.target.value })}
          placeholder={`https://zentarotechs.com/insights/${effectiveSlug}`}
        />
      </label>

      <label>
        Social / Open Graph Title
        <input
          type="text"
          value={form.og_title ?? ''}
          onChange={(e) => onChange({ ...form, og_title: e.target.value })}
          placeholder="Optional LinkedIn / social headline override"
        />
      </label>

      <label>
        Social / Open Graph Description
        <textarea
          rows={2}
          value={form.og_description ?? ''}
          onChange={(e) => onChange({ ...form, og_description: e.target.value })}
          placeholder="Optional social share summary"
        />
      </label>

      <div className="admin-serp-preview" aria-label="Search engine result snippet preview">
        <div className="admin-serp-label mono-text">
          <Search size={12} aria-hidden="true" /> Search Snippet Preview (SERP)
        </div>
        <div className="admin-serp-card">
          <div className="admin-serp-breadcrumb">
            <Globe size={12} aria-hidden="true" />
            <span>{displayCanonical}</span>
          </div>
          <div className="admin-serp-title">
            {effectiveTitle ? `${effectiveTitle} | Zentaro Insights` : 'Article Title | Zentaro Insights'}
          </div>
          <p className="admin-serp-desc">
            {effectiveDescription || 'Add an executive summary or meta description to preview how search engines describe this page.'}
          </p>
        </div>
      </div>

      <div className="admin-social-preview" aria-label="Social share card preview">
        <div className="admin-serp-label mono-text">
          <Eye size={12} aria-hidden="true" /> Social Share Preview
        </div>
        <div className="admin-social-card">
          <div className="admin-social-thumb">
            <img
              src={form.featured_image_url || '/images/capabilities/ai-systems.webp'}
              alt={form.featured_image_alt || effectiveOgTitle}
            />
          </div>
          <div className="admin-social-body">
            <span className="mono-text">ZENTAROTECHS.COM</span>
            <strong>{effectiveOgTitle}</strong>
            <p>{effectiveOgDesc}</p>
          </div>
        </div>
      </div>

      <div className="admin-seo-checklist" aria-label="Automated editorial SEO diagnostics">
        <span className="admin-serp-label mono-text">Editorial Guidance &amp; Schema Checks</span>
        <ul>
          {checks.map((item) => (
            <li key={item.id} className={`seo-check-${item.status}`}>
              <span className="seo-check-icon" aria-hidden="true">
                {item.status === 'pass' ? (
                  <CheckCircle2 size={14} />
                ) : item.status === 'fail' ? (
                  <AlertTriangle size={14} />
                ) : (
                  <Info size={14} />
                )}
              </span>
              <div>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="admin-schema-toggle">
        <button
          type="button"
          className="admin-back-btn"
          onClick={() => setShowSchemaPreview((prev) => !prev)}
          aria-expanded={showSchemaPreview}
        >
          <Code2 size={14} aria-hidden="true" /> {showSchemaPreview ? 'Hide TechArticle JSON-LD' : 'Inspect TechArticle JSON-LD'}
        </button>
        {showSchemaPreview && (
          <pre className="admin-schema-code">{JSON.stringify(schemaObject, null, 2)}</pre>
        )}
      </div>
    </div>
  )
}
