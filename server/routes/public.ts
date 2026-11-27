import crypto from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.ts'
import { createRateLimiter, isPrivilegedCmsRole, resolveSessionUser } from '../middleware.ts'

const router = Router()
const enquiryLimiter = createRateLimiter(8, 15 * 60 * 1000)
const analyticsLimiter = createRateLimiter(120, 60 * 1000)

function sanitizePlainField(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export interface AuthorRecord {
  id: number
  name: string
  slug: string
  designation: string
  avatar_url: string
  biography: string
  expertise: string
  background: string
  linkedin_url: string
  website_url: string
}

export interface ArticleRow {
  id: number
  title: string
  slug: string
  excerpt: string
  content_html: string
  status: string
  featured: number
  featured_image_url: string
  featured_image_alt: string
  featured_image_caption: string
  featured_image_position: string
  gallery_json: string
  category_id: number | null
  category_name: string | null
  category_slug: string | null
  author_id: number | null
  author_name: string
  author_role: string
  author_avatar: string
  au_id?: number | null
  au_slug?: string | null
  au_designation?: string | null
  au_avatar_url?: string | null
  au_biography?: string | null
  au_expertise?: string | null
  au_background?: string | null
  au_linkedin_url?: string | null
  au_website_url?: string | null
  word_count: number
  reading_time_minutes: number
  seo_title: string
  seo_description: string
  canonical_url: string
  published_at: string | null
  scheduled_for: string | null
  created_at: string
  updated_at: string
}

export const ARTICLE_SELECT_SQL = `
  SELECT a.*,
         c.name as category_name,
         c.slug as category_slug,
         au.id as au_id,
         au.slug as au_slug,
         au.designation as au_designation,
         au.avatar_url as au_avatar_url,
         au.biography as au_biography,
         au.expertise as au_expertise,
         au.background as au_background,
         au.linkedin_url as au_linkedin_url,
         au.website_url as au_website_url
  FROM articles a
  LEFT JOIN categories c ON c.id = a.category_id
  LEFT JOIN authors au ON au.id = a.author_id
`

export function attachTags(articles: ArticleRow[]) {
  if (articles.length === 0) return []
  const ids = articles.map((a) => a.id)
  const placeholders = ids.map(() => '?').join(',')
  const tagRows = db
    .prepare(
      `SELECT at.article_id, t.id, t.name, t.slug
       FROM article_tags at
       JOIN tags t ON t.id = at.tag_id
       WHERE at.article_id IN (${placeholders})`,
    )
    .all(...ids) as Array<{ article_id: number; id: number; name: string; slug: string }>

  const tagsByArticle = new Map<number, Array<{ id: number; name: string; slug: string }>>()
  for (const row of tagRows) {
    const list = tagsByArticle.get(row.article_id) ?? []
    list.push({ id: row.id, name: row.name, slug: row.slug })
    tagsByArticle.set(row.article_id, list)
  }

  return articles.map((article) => {
    const authorProfile: AuthorRecord | null = article.au_id
      ? {
          id: article.au_id,
          name: article.author_name,
          slug: article.au_slug || '',
          designation: article.au_designation || article.author_role || '',
          avatar_url: article.au_avatar_url || article.author_avatar || '',
          biography: article.au_biography || '',
          expertise: article.au_expertise || '',
          background: article.au_background || '',
          linkedin_url: article.au_linkedin_url || '',
          website_url: article.au_website_url || '',
        }
      : null

    const {
      au_id: _auId,
      au_slug: _auSlug,
      au_designation: _auDesignation,
      au_avatar_url: _auAvatar,
      au_biography: _auBio,
      au_expertise: _auExp,
      au_background: _auBg,
      au_linkedin_url: _auLi,
      au_website_url: _auWeb,
      ...rest
    } = article

    return {
      ...rest,
      featured: Boolean(article.featured),
      featured_image_position: article.featured_image_position || 'center center',
      author_role: authorProfile?.designation || article.author_role,
      author_avatar: authorProfile?.avatar_url || article.author_avatar,
      author: authorProfile,
      gallery: safeParseGallery(article.gallery_json),
      tags: tagsByArticle.get(article.id) ?? [],
    }
  })
}

function safeParseGallery(raw: string): Array<{ url: string; alt: string; caption: string }> {
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

router.get('/articles', (req, res) => {
  const search = String(req.query.search ?? '').trim()
  const category = String(req.query.category ?? '').trim()
  const tag = String(req.query.tag ?? '').trim()
  const author = String(req.query.author ?? '').trim()
  const featuredOnly = req.query.featured === '1' || req.query.featured === 'true'
  const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 24)))
  const nowIso = new Date().toISOString()

  const conditions = [
    `(a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_for IS NOT NULL AND a.scheduled_for <= ?))`,
  ]
  const params: Array<string | number> = [nowIso]

  if (search) {
    conditions.push(`(a.title LIKE ? OR a.excerpt LIKE ? OR a.content_html LIKE ?)`)
    const like = `%${search}%`
    params.push(like, like, like)
  }

  if (category && category !== 'all') {
    conditions.push(`c.slug = ?`)
    params.push(category)
  }

  if (tag) {
    conditions.push(
      `EXISTS (SELECT 1 FROM article_tags at2 JOIN tags t2 ON t2.id = at2.tag_id WHERE at2.article_id = a.id AND t2.slug = ?)`,
    )
    params.push(tag)
  }

  if (author) {
    conditions.push(`(au.slug = ? OR LOWER(a.author_name) = LOWER(?))`)
    params.push(author, author)
  }

  if (featuredOnly) {
    conditions.push(`a.featured = 1`)
  }

  const sql = `
    ${ARTICLE_SELECT_SQL}
    WHERE ${conditions.join(' AND ')}
    ORDER BY a.featured DESC, COALESCE(a.published_at, a.created_at) DESC
    LIMIT ?
  `
  params.push(limit)

  const rows = db.prepare(sql).all(...params) as unknown as ArticleRow[]
  res.json({ articles: attachTags(rows) })
})

router.get('/articles/:slug', (req, res) => {
  const slug = String(req.params.slug ?? '').trim()
  const preview = req.query.preview === '1' || req.query.preview === 'true'
  const sessionUser = preview ? resolveSessionUser(req) : null
  const adminUser = sessionUser && isPrivilegedCmsRole(sessionUser.role) ? sessionUser : null
  const nowIso = new Date().toISOString()

  const whereClause = adminUser
    ? `a.slug = ?`
    : `a.slug = ? AND (a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_for IS NOT NULL AND a.scheduled_for <= ?))`

  const params = adminUser ? [slug] : [slug, nowIso]
  const row = db
    .prepare(
      `${ARTICLE_SELECT_SQL}
       WHERE ${whereClause}`,
    )
    .get(...params) as unknown as ArticleRow | undefined

  if (!row) {
    res.status(404).json({ error: 'Article not found' })
    return
  }

  const relatedRows = db
    .prepare(
      `${ARTICLE_SELECT_SQL}
       WHERE a.id != ?
         AND (a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_for IS NOT NULL AND a.scheduled_for <= ?))
       ORDER BY (a.category_id = ?) DESC, COALESCE(a.published_at, a.created_at) DESC
       LIMIT 3`,
    )
    .all(row.id, nowIso, row.category_id ?? -1) as unknown as ArticleRow[]

  const moreByAuthorRows = db
    .prepare(
      `${ARTICLE_SELECT_SQL}
       WHERE a.id != ?
         AND (a.author_id = ? OR LOWER(a.author_name) = LOWER(?))
         AND (a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_for IS NOT NULL AND a.scheduled_for <= ?))
       ORDER BY COALESCE(a.published_at, a.created_at) DESC
       LIMIT 3`,
    )
    .all(row.id, row.author_id ?? -1, row.author_name, nowIso) as unknown as ArticleRow[]

  res.json({
    article: attachTags([row])[0],
    related: attachTags(relatedRows),
    moreByAuthor: attachTags(moreByAuthorRows),
  })
})

router.get('/authors', (_req, res) => {
  const authors = db
    .prepare(
      `SELECT au.*, COUNT(CASE WHEN a.status = 'published' THEN 1 END) as article_count
       FROM authors au
       LEFT JOIN articles a ON a.author_id = au.id
       GROUP BY au.id
       ORDER BY au.id ASC`,
    )
    .all()
  res.json({ authors })
})

router.get('/authors/:slug', (req, res) => {
  const slug = String(req.params.slug ?? '').trim()
  const author = db.prepare('SELECT * FROM authors WHERE slug = ?').get(slug) as AuthorRecord | undefined
  if (!author) {
    res.status(404).json({ error: 'Author not found' })
    return
  }
  const nowIso = new Date().toISOString()
  const rows = db
    .prepare(
      `${ARTICLE_SELECT_SQL}
       WHERE (a.author_id = ? OR LOWER(a.author_name) = LOWER(?))
         AND (a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_for IS NOT NULL AND a.scheduled_for <= ?))
       ORDER BY COALESCE(a.published_at, a.created_at) DESC`,
    )
    .all(author.id, author.name, nowIso) as unknown as ArticleRow[]

  res.json({ author, articles: attachTags(rows) })
})

router.get('/categories', (_req, res) => {
  const categories = db
    .prepare(
      `SELECT c.id, c.name, c.slug, c.description,
              COUNT(CASE WHEN a.status = 'published' THEN 1 END) as article_count
       FROM categories c
       LEFT JOIN articles a ON a.category_id = c.id
       GROUP BY c.id
       ORDER BY c.name ASC`,
    )
    .all()
  res.json({ categories })
})

router.get('/tags', (_req, res) => {
  const tags = db
    .prepare(
      `SELECT t.id, t.name, t.slug
       FROM tags t
       ORDER BY t.name ASC`,
    )
    .all()
  res.json({ tags })
})

const enquirySchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name (at least 2 characters).').max(120),
  email: z.string().trim().email('Enter a valid business email address.').max(160),
  company: z.string().trim().min(2, 'Enter your company or organisation name.').max(160),
  companyWebsite: z.string().trim().max(240).optional().default(''),
  industry: z.string().trim().max(120).optional().default(''),
  service: z.string().trim().min(1, 'Select a capability of interest.').max(120),
  budget: z.string().trim().max(120).optional().default(''),
  timeline: z.string().trim().max(120).optional().default(''),
  preferredContact: z.string().trim().max(80).optional().default(''),
  description: z
    .string()
    .trim()
    .min(15, 'Please describe your project in at least 15 characters.')
    .max(4000),
  hp_company_ref: z.string().max(200).optional().default(''),
  website: z.string().max(200).optional().default(''),
  submittedAfterMs: z.number().nonnegative().optional(),
})

router.post('/enquiries', enquiryLimiter, (req, res) => {
  const honeypotA = typeof req.body?.hp_company_ref === 'string' ? req.body.hp_company_ref.trim() : ''
  const honeypotB = typeof req.body?.website === 'string' ? req.body.website.trim() : ''
  if (honeypotA.length > 0 || honeypotB.length > 0) {
    res.status(400).json({ error: 'Submission rejected by spam protection.' })
    return
  }

  const parsed = enquirySchema.safeParse(req.body)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '')
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message
      }
    }
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please complete all required project enquiry fields.',
      fieldErrors,
    })
    return
  }

  const d = parsed.data
  if (typeof d.submittedAfterMs === 'number' && d.submittedAfterMs < 1200) {
    res.status(400).json({ error: 'Please take a moment to review your details before submitting.' })
    return
  }

  const cleanName = sanitizePlainField(d.name)
  const cleanEmail = d.email.trim().toLowerCase()
  const cleanCompany = sanitizePlainField(d.company)
  const cleanCompanyWebsite = sanitizePlainField(d.companyWebsite)
  const cleanIndustry = sanitizePlainField(d.industry)
  const cleanService = sanitizePlainField(d.service)
  const cleanBudget = sanitizePlainField(d.budget)
  const cleanTimeline = sanitizePlainField(d.timeline)
  const cleanPreferredContact = sanitizePlainField(d.preferredContact)
  const cleanDescription = d.description
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()

  const submissionHash = crypto
    .createHash('sha256')
    .update(`${cleanEmail}::${cleanService}::${cleanDescription}`)
    .digest('hex')

  const recentDuplicate = db
    .prepare(
      `SELECT id FROM enquiries
       WHERE submission_hash = ? AND created_at >= datetime('now', '-10 minutes')
       LIMIT 1`,
    )
    .get(submissionHash) as { id: number } | undefined

  if (recentDuplicate) {
    res.status(409).json({
      error: 'A matching enquiry was already received recently. Please allow time for our team to review it.',
    })
    return
  }

  const result = db
    .prepare(
      `INSERT INTO enquiries (name, email, company, company_website, industry, service, budget, timeline, preferred_contact, description, submission_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      cleanName,
      cleanEmail,
      cleanCompany,
      cleanCompanyWebsite,
      cleanIndustry,
      cleanService,
      cleanBudget,
      cleanTimeline,
      cleanPreferredContact,
      cleanDescription,
      submissionHash,
    )

  res.status(201).json({
    id: Number(result.lastInsertRowid),
    message: 'Your enquiry has been received by Zentaro Technologies.',
  })
})

const analyticsEventSchema = z.object({
  event: z.enum([
    'page_view',
    'service_explore',
    'cta_click',
    'enquiry_submit',
    'contact_interaction',
    'article_view',
    'nav_engagement',
  ]),
  path: z.string().trim().min(1).max(180),
  label: z.string().trim().max(100).optional().default(''),
  category: z.string().trim().max(60).optional().default(''),
})

router.post('/analytics', analyticsLimiter, (req, res) => {
  const parsed = analyticsEventSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid analytics event' })
    return
  }
  const cleanPath = parsed.data.path.split('?')[0].slice(0, 180) || '/'
  db.prepare(`INSERT INTO analytics_events (event, path, label, category) VALUES (?, ?, ?, ?)`).run(
    parsed.data.event,
    cleanPath,
    sanitizePlainField(parsed.data.label),
    sanitizePlainField(parsed.data.category),
  )
  res.status(202).json({ ok: true })
})

const privacyRequestSchema = z.object({
  requestType: z.enum([
    'access',
    'correction',
    'deletion',
    'consent_withdrawal',
    'complaint',
    'general_enquiry',
  ]),
  name: z.string().trim().min(2, 'Enter your full name (at least 2 characters).').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  company: z.string().trim().max(160).optional().default(''),
  jurisdiction: z.string().trim().max(120).optional().default(''),
  details: z
    .string()
    .trim()
    .min(15, 'Please provide enough detail for our team to verify and act on your request (minimum 15 characters).')
    .max(4000),
  hp_reference: z.string().max(200).optional().default(''),
  website: z.string().max(200).optional().default(''),
  submittedAfterMs: z.number().nonnegative().optional(),
})

router.post('/privacy-requests', enquiryLimiter, (req, res) => {
  const honeypotA = typeof req.body?.hp_reference === 'string' ? req.body.hp_reference.trim() : ''
  const honeypotB = typeof req.body?.website === 'string' ? req.body.website.trim() : ''
  if (honeypotA.length > 0 || honeypotB.length > 0) {
    res.status(400).json({ error: 'Submission rejected by spam protection.' })
    return
  }

  const parsed = privacyRequestSchema.safeParse(req.body)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '')
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message
      }
    }
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please complete all required privacy request fields.',
      fieldErrors,
    })
    return
  }

  const d = parsed.data
  if (typeof d.submittedAfterMs === 'number' && d.submittedAfterMs < 1000) {
    res.status(400).json({ error: 'Please take a moment to review your request before submitting.' })
    return
  }

  const cleanName = sanitizePlainField(d.name)
  const cleanEmail = d.email.trim().toLowerCase()
  const cleanCompany = sanitizePlainField(d.company)
  const cleanJurisdiction = sanitizePlainField(d.jurisdiction)
  const cleanDetails = d.details
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()

  const submissionHash = crypto
    .createHash('sha256')
    .update(`${d.requestType}::${cleanEmail}::${cleanDetails}`)
    .digest('hex')

  const recentDuplicate = db
    .prepare(
      `SELECT id FROM privacy_requests
       WHERE submission_hash = ? AND created_at >= datetime('now', '-10 minutes')
       LIMIT 1`,
    )
    .get(submissionHash) as { id: number } | undefined

  if (recentDuplicate) {
    res.status(409).json({
      error: 'A matching privacy request was already logged recently. Please allow time for review.',
    })
    return
  }

  const result = db
    .prepare(
      `INSERT INTO privacy_requests (request_type, name, email, company, jurisdiction, details, submission_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(d.requestType, cleanName, cleanEmail, cleanCompany, cleanJurisdiction, cleanDetails, submissionHash)

  res.status(201).json({
    id: Number(result.lastInsertRowid),
    reference: `ZPR-${String(result.lastInsertRowid).padStart(5, '0')}`,
    message: 'Your privacy request has been securely recorded for review by Zentaro Technologies.',
  })
})

const consentAuditSchema = z.object({
  consentId: z
    .string()
    .trim()
    .min(8)
    .max(80)
    .regex(/^[a-zA-Z0-9-]+$/),
  policyVersion: z.string().trim().min(1).max(40),
  functional: z.boolean(),
  analytics: z.boolean(),
  advertising: z.boolean(),
  action: z.enum(['accept_all', 'reject_non_essential', 'save_custom', 'withdraw']),
})

router.post('/consent-audit', analyticsLimiter, (req, res) => {
  const parsed = consentAuditSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid consent audit payload' })
    return
  }
  const d = parsed.data
  db.prepare(
    `INSERT INTO consent_audits (consent_id, policy_version, functional, analytics, advertising, action)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    d.consentId,
    sanitizePlainField(d.policyVersion),
    d.functional ? 1 : 0,
    d.analytics ? 1 : 0,
    d.advertising ? 1 : 0,
    d.action,
  )
  res.status(202).json({ ok: true })
})

export default router
