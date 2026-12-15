import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { serverConfig } from '../config.ts'
import { db, getAnalyticsSettings } from '../db.ts'
import {
  sendAcademyLaunchInterestEmails,
  sendCareerApplicationEmails,
  sendCollaborationEmails,
  sendImpactInterestEmails,
  sendProjectEnquiryEmails,
} from '../mailer.ts'
import {
  detectArticleSlugFromPath,
  detectCapabilitySlugFromPath,
  hashVisitorIp,
  normalizePagePath,
  parseUserAgent,
  resolveChannel,
  resolveCoarseGeo,
  sanitizeText,
} from '../intelligence.ts'
import { createRateLimiter, isPrivilegedCmsRole, resolveSessionUser } from '../middleware.ts'

const router = Router()
const enquiryLimiter = createRateLimiter(12, 15 * 60 * 1000)
const academyInterestLimiter = createRateLimiter(12, 15 * 60 * 1000)
const impactInterestLimiter = createRateLimiter(12, 15 * 60 * 1000)
const privacyRequestLimiter = createRateLimiter(12, 15 * 60 * 1000)
const analyticsLimiter = createRateLimiter(240, 60 * 1000)

function sanitizePlainField(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function sanitizeOptionalHttpUrl(input: string): string {
  const clean = sanitizePlainField(input)
  if (!clean) return ''
  const candidate = /^https?:\/\//i.test(clean)
    ? clean
    : /^[a-z][a-z0-9+.-]*:/i.test(clean)
      ? ''
      : `https://${clean}`
  if (!candidate) return ''
  try {
    const parsed = new URL(candidate)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : ''
  } catch {
    return ''
  }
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
  focus_keyword?: string
  secondary_keywords?: string
  og_title?: string
  og_description?: string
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

const GENERIC_BRAND_SEARCH_TOKENS = new Set([
  'zentaro',
  'technologies',
  'zentarotechs',
  'tech',
  'article',
  'articles',
  'insight',
  'insights',
  'post',
  'posts',
  'blog',
  'blogs',
  'guide',
  'guides',
])

function buildArticleSearchTokens(rawSearch: string): { tokens: string[]; brandOrGenericOnly: boolean } {
  const normalized = rawSearch
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s/+-]/gu, ' ')
    .trim()
  const rawTokens = Array.from(new Set(normalized.split(/\s+/).filter(Boolean)))
  if (rawTokens.length === 0) return { tokens: [], brandOrGenericOnly: false }
  const meaningfulTokens = rawTokens.filter((t) => !GENERIC_BRAND_SEARCH_TOKENS.has(t))
  if (meaningfulTokens.length === 0) {
    return { tokens: [], brandOrGenericOnly: true }
  }
  return { tokens: meaningfulTokens.slice(0, 8), brandOrGenericOnly: false }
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
  let orderClause = `ORDER BY a.featured DESC, COALESCE(a.published_at, a.created_at) DESC`

  if (search) {
    const { tokens, brandOrGenericOnly } = buildArticleSearchTokens(search)
    if (!brandOrGenericOnly && tokens.length > 0) {
      for (const token of tokens) {
        const like = `%${token}%`
        conditions.push(
          `(
            LOWER(a.title) LIKE ?
            OR LOWER(a.excerpt) LIKE ?
            OR LOWER(a.content_html) LIKE ?
            OR LOWER(a.seo_title) LIKE ?
            OR LOWER(a.seo_description) LIKE ?
            OR LOWER(COALESCE(a.focus_keyword, '')) LIKE ?
            OR LOWER(COALESCE(a.secondary_keywords, '')) LIKE ?
            OR LOWER(a.author_name) LIKE ?
            OR LOWER(a.author_role) LIKE ?
            OR LOWER(COALESCE(au.designation, '')) LIKE ?
            OR LOWER(COALESCE(au.expertise, '')) LIKE ?
            OR LOWER(COALESCE(au.slug, '')) LIKE ?
            OR LOWER(COALESCE(c.name, '')) LIKE ?
            OR LOWER(COALESCE(c.slug, '')) LIKE ?
            OR EXISTS (
              SELECT 1 FROM article_tags at2
              JOIN tags t2 ON t2.id = at2.tag_id
              WHERE at2.article_id = a.id
                AND (LOWER(t2.name) LIKE ? OR LOWER(t2.slug) LIKE ?)
            )
          )`,
        )
        params.push(
          like,
          like,
          like,
          like,
          like,
          like,
          like,
          like,
          like,
          like,
          like,
          like,
          like,
          like,
          like,
          like,
        )
      }
      const primaryLike = `%${tokens[0]}%`
      orderClause = `
        ORDER BY
          CASE
            WHEN LOWER(a.title) LIKE ? OR LOWER(COALESCE(a.focus_keyword, '')) LIKE ? OR LOWER(a.author_name) LIKE ? THEN 0
            WHEN LOWER(COALESCE(c.name, '')) LIKE ? OR LOWER(a.excerpt) LIKE ? OR LOWER(COALESCE(a.secondary_keywords, '')) LIKE ? THEN 1
            ELSE 2
          END ASC,
          a.featured DESC,
          COALESCE(a.published_at, a.created_at) DESC
      `
      params.push(primaryLike, primaryLike, primaryLike, primaryLike, primaryLike, primaryLike)
    }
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
    ${orderClause}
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
       WHERE au.is_visible = 1
       GROUP BY au.id
       ORDER BY au.display_order ASC, au.id ASC`,
    )
    .all()
  res.json({ authors })
})

router.get('/leadership', (_req, res) => {
  const leadership = db
    .prepare(
      `SELECT id, name, slug, designation, avatar_url, biography, expertise, background, linkedin_url, website_url, is_leadership, display_order, is_visible
       FROM authors
       WHERE is_leadership = 1 AND is_visible = 1
       ORDER BY display_order ASC, id ASC`,
    )
    .all()
  res.json({ leadership })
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
  contactNumber: z.string().trim().max(40).optional().default(''),
  description: z
    .string()
    .trim()
    .min(15, 'Please describe your project in at least 15 characters.')
    .max(4000),
  hp_company_ref: z.string().max(200).optional().default(''),
  website: z.string().max(200).optional().default(''),
  sourcePage: z.string().trim().max(240).optional().default('/'),
  sourceContext: z.string().trim().max(240).optional().default(''),
  submittedAfterMs: z.number().nonnegative().optional(),
})

function generateReferenceCode(prefix: 'ENQ' | 'CAR' | 'COL'): string {
  return `ZEN-${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
}

function validateResumeMagicBytes(buffer: Buffer, ext: string): { valid: boolean; mime: string } {
  if (ext === '.pdf') {
    const valid = buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === '%PDF'
    return { valid, mime: 'application/pdf' }
  }
  if (ext === '.doc') {
    const valid =
      buffer.length >= 4 &&
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0
    return { valid, mime: 'application/msword' }
  }
  if (ext === '.docx') {
    const valid = buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b
    return {
      valid,
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }
  }
  return { valid: false, mime: '' }
}

const cvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: serverConfig.maxUploadBytes },
})

router.post('/enquiries', enquiryLimiter, async (req, res) => {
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
  const cleanCompanyWebsite = sanitizeOptionalHttpUrl(d.companyWebsite)
  const cleanIndustry = sanitizePlainField(d.industry)
  const cleanService = sanitizePlainField(d.service)
  const cleanBudget = sanitizePlainField(d.budget)
  const cleanTimeline = sanitizePlainField(d.timeline)
  const cleanPreferredContact = sanitizePlainField(d.preferredContact)
  const cleanContactNumber = sanitizePlainField(d.contactNumber)
  const cleanSourcePage = normalizePagePath(d.sourcePage || '/')
  const cleanSourceContext = sanitizePlainField(d.sourceContext || '')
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

  const referenceCode = generateReferenceCode('ENQ')
  const submittedAt = new Date().toISOString()

  const result = db
    .prepare(
      `INSERT INTO enquiries (name, email, company, company_website, industry, service, budget, timeline, preferred_contact, contact_number, description, submission_hash, reference_code, source_page, source_context, email_delivery_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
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
      cleanContactNumber,
      cleanDescription,
      submissionHash,
      referenceCode,
      cleanSourcePage,
      cleanSourceContext,
    )

  const enquiryId = Number(result.lastInsertRowid)
  const mailResult = await sendProjectEnquiryEmails({
    enquiryId,
    referenceCode,
    name: cleanName,
    email: cleanEmail,
    company: cleanCompany,
    companyWebsite: cleanCompanyWebsite,
    industry: cleanIndustry,
    service: cleanService,
    budget: cleanBudget,
    timeline: cleanTimeline,
    preferredContact: cleanPreferredContact,
    contactNumber: cleanContactNumber,
    description: cleanDescription,
    sourcePage: cleanSourcePage,
    sourceContext: cleanSourceContext,
    submittedAt,
  })

  if (!mailResult.ok) {
    db.prepare(
      `UPDATE enquiries
       SET email_delivery_status = 'failed', email_error = ?
       WHERE id = ?`,
    ).run((mailResult.error ?? 'Delivery failed').slice(0, 300), enquiryId)

    const status = mailResult.code === 'EMAIL_NOT_CONFIGURED' ? 503 : 502
    res.status(status).json({
      error:
        mailResult.code === 'EMAIL_NOT_CONFIGURED'
          ? 'Email delivery is not configured on this server. Please configure SMTP or Resend credentials, or email arudkumaranv@gmail.com directly.'
          : mailResult.error || 'Unable to deliver your enquiry by email right now. Please try again.',
      code: mailResult.code,
      referenceCode,
    })
    return
  }

  db.prepare(
    `UPDATE enquiries
     SET email_delivery_status = 'sent', delivered_at = datetime('now')
     WHERE id = ?`,
  ).run(enquiryId)

  res.status(201).json({
    id: enquiryId,
    referenceCode,
    emailDelivered: true,
    acknowledgementSent: mailResult.acknowledgementSent,
    message: `Your enquiry (${referenceCode}) has been received and delivered to Zentaro Technologies.`,
  })
})

router.get('/careers/opportunities', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, title, slug, department, employment_type, location, experience_level, summary, responsibilities_json, requirements_json, created_at
       FROM career_opportunities
       WHERE status = 'open'
       ORDER BY display_order ASC, id DESC`,
    )
    .all() as Array<{
    id: number
    title: string
    slug: string
    department: string
    employment_type: string
    location: string
    experience_level: string
    summary: string
    responsibilities_json: string
    requirements_json: string
    created_at: string
  }>

  const opportunities = rows.map((row) => {
    let responsibilities: string[] = []
    let requirements: string[] = []
    try {
      responsibilities = JSON.parse(row.responsibilities_json || '[]')
    } catch {
      responsibilities = []
    }
    try {
      requirements = JSON.parse(row.requirements_json || '[]')
    } catch {
      requirements = []
    }
    return {
      id: row.id,
      title: row.title,
      slug: row.slug,
      department: row.department,
      employmentType: row.employment_type,
      location: row.location,
      experienceLevel: row.experience_level,
      summary: row.summary,
      responsibilities,
      requirements,
      createdAt: row.created_at,
    }
  })

  res.json({ opportunities })
})

const careerApplicationSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name (at least 2 characters).').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  phone: z.string().trim().max(40).optional().default(''),
  areaOfInterest: z.string().trim().min(2, 'Select a position or area of interest.').max(160),
  experienceLevel: z.string().trim().min(2, 'Select your experience level.').max(80),
  linkedinUrl: z.string().trim().max(260).optional().default(''),
  coverLetter: z
    .string()
    .trim()
    .min(20, 'Please provide a brief introduction or cover letter (at least 20 characters).')
    .max(5000),
  opportunityId: z.coerce.number().int().positive().optional(),
  consentAccepted: z.union([z.boolean(), z.string()]).transform((v) => v === true || v === 'true' || v === '1' || v === 'on'),
  sourcePage: z.string().trim().max(240).optional().default('/careers'),
  hp_company_ref: z.string().max(200).optional().default(''),
  submittedAfterMs: z.coerce.number().nonnegative().optional(),
})

router.post('/careers/apply', enquiryLimiter, (req, res) => {
  cvUpload.single('cv')(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({
        error:
          uploadErr instanceof Error && uploadErr.message.includes('File too large')
            ? 'CV file must be 5 MB or smaller.'
            : 'Unable to process CV upload. Upload a PDF, DOC, or DOCX file up to 5 MB.',
      })
      return
    }

    const honeypot = typeof req.body?.hp_company_ref === 'string' ? req.body.hp_company_ref.trim() : ''
    if (honeypot.length > 0) {
      res.status(400).json({ error: 'Submission rejected by spam protection.' })
      return
    }

    const parsed = careerApplicationSchema.safeParse(req.body)
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '')
        if (key && !fieldErrors[key]) {
          fieldErrors[key] = issue.message
        }
      }
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please complete all required application fields.',
        fieldErrors,
      })
      return
    }

    const d = parsed.data
    if (!d.consentAccepted) {
      res.status(400).json({
        error: 'Please confirm that you consent to Zentaro processing your application details.',
        fieldErrors: { consentAccepted: 'Consent is required to submit your application.' },
      })
      return
    }

    if (typeof d.submittedAfterMs === 'number' && d.submittedAfterMs < 1200) {
      res.status(400).json({ error: 'Please review your application details before submitting.' })
      return
    }

    if (!req.file) {
      res.status(400).json({
        error: 'Please attach your CV or resume (PDF, DOC, or DOCX, max 5 MB).',
        fieldErrors: { cv: 'CV or resume file is required.' },
      })
      return
    }

    const ext = path.extname(req.file.originalname || '').toLowerCase()
    const magic = validateResumeMagicBytes(req.file.buffer, ext)
    if (!magic.valid) {
      res.status(400).json({
        error: 'Invalid CV file format. Only verified PDF, DOC, or DOCX documents are accepted.',
        fieldErrors: { cv: 'Upload a valid PDF, DOC, or DOCX file.' },
      })
      return
    }

    const cleanName = sanitizePlainField(d.fullName)
    const cleanEmail = d.email.trim().toLowerCase()
    const cleanPhone = sanitizePlainField(d.phone)
    const cleanArea = sanitizePlainField(d.areaOfInterest)
    const cleanExp = sanitizePlainField(d.experienceLevel)
    const cleanLinkedin = sanitizeOptionalHttpUrl(d.linkedinUrl)
    const cleanSourcePage = normalizePagePath(d.sourcePage || '/careers')
    const cleanCover = d.coverLetter
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/[<>]/g, '')
      .trim()

    const submissionHash = crypto
      .createHash('sha256')
      .update(`${cleanEmail}::${cleanArea}::${cleanCover}`)
      .digest('hex')

    const recentDup = db
      .prepare(
        `SELECT id FROM career_applications
         WHERE submission_hash = ? AND created_at >= datetime('now', '-10 minutes')
         LIMIT 1`,
      )
      .get(submissionHash) as { id: number } | undefined

    if (recentDup) {
      res.status(409).json({
        error: 'A matching application was already received recently. Please allow time for our team to review it.',
      })
      return
    }

    fs.mkdirSync(serverConfig.cvUploadDir, { recursive: true })
    const safeFilename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`
    const cvFilePath = path.join(serverConfig.cvUploadDir, safeFilename)
    fs.writeFileSync(cvFilePath, req.file.buffer)
    const originalSafeName = path.basename(req.file.originalname).replace(/[^\w.\-() ]+/g, '_')

    const referenceCode = generateReferenceCode('CAR')
    const submittedAt = new Date().toISOString()

    const result = db
      .prepare(
        `INSERT INTO career_applications (reference_code, opportunity_id, full_name, email, phone, area_of_interest, experience_level, linkedin_url, cv_file_path, cv_original_name, cv_mime_type, cv_size_bytes, cover_letter, consent_accepted, status, email_delivery_status, submission_hash, source_page)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'new', 'pending', ?, ?)`,
      )
      .run(
        referenceCode,
        d.opportunityId ?? null,
        cleanName,
        cleanEmail,
        cleanPhone,
        cleanArea,
        cleanExp,
        cleanLinkedin,
        safeFilename,
        originalSafeName,
        magic.mime,
        req.file.size,
        cleanCover,
        submissionHash,
        cleanSourcePage,
      )

    const applicationId = Number(result.lastInsertRowid)
    const mailResult = await sendCareerApplicationEmails({
      applicationId,
      referenceCode,
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      areaOfInterest: cleanArea,
      experienceLevel: cleanExp,
      linkedinUrl: cleanLinkedin,
      cvFilePath,
      cvOriginalName: originalSafeName,
      cvMimeType: magic.mime,
      coverLetter: cleanCover,
      sourcePage: cleanSourcePage,
      submittedAt,
    })

    if (!mailResult.ok) {
      db.prepare(`UPDATE career_applications SET email_delivery_status = 'failed' WHERE id = ?`).run(applicationId)
      const status = mailResult.code === 'EMAIL_NOT_CONFIGURED' ? 503 : 502
      res.status(status).json({
        error:
          mailResult.code === 'EMAIL_NOT_CONFIGURED'
            ? 'Email delivery is not configured on this server. Please configure SMTP or Resend credentials.'
            : mailResult.error || 'Unable to deliver your application notification right now. Please try again.',
        code: mailResult.code,
        referenceCode,
      })
      return
    }

    db.prepare(`UPDATE career_applications SET email_delivery_status = 'sent' WHERE id = ?`).run(applicationId)
    res.status(201).json({
      id: applicationId,
      referenceCode,
      emailDelivered: true,
      acknowledgementSent: mailResult.acknowledgementSent,
      message: `Your application (${referenceCode}) has been received and delivered to Zentaro Technologies.`,
    })
  })
})

const collaborationSchema = z.object({
  contactName: z.string().trim().min(2, 'Enter your full name (at least 2 characters).').max(120),
  organisation: z.string().trim().min(2, 'Enter your organisation or practice name.').max(160),
  businessEmail: z.string().trim().email('Enter a valid business email address.').max(160),
  category: z.string().trim().min(2, 'Select a collaboration category.').max(140),
  websiteOrProfile: z.string().trim().max(260).optional().default(''),
  proposal: z
    .string()
    .trim()
    .min(20, 'Please describe your collaboration proposal in at least 20 characters.')
    .max(5000),
  consentAccepted: z.boolean().refine((v) => v === true, 'Consent is required to submit your proposal.'),
  sourcePage: z.string().trim().max(240).optional().default('/careers'),
  hp_company_ref: z.string().max(200).optional().default(''),
  submittedAfterMs: z.number().nonnegative().optional(),
})

router.post('/collaborations', enquiryLimiter, async (req, res) => {
  const honeypot = typeof req.body?.hp_company_ref === 'string' ? req.body.hp_company_ref.trim() : ''
  if (honeypot.length > 0) {
    res.status(400).json({ error: 'Submission rejected by spam protection.' })
    return
  }

  const parsed = collaborationSchema.safeParse(req.body)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '')
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message
      }
    }
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please complete all required collaboration fields.',
      fieldErrors,
    })
    return
  }

  const d = parsed.data
  if (typeof d.submittedAfterMs === 'number' && d.submittedAfterMs < 1200) {
    res.status(400).json({ error: 'Please review your proposal details before submitting.' })
    return
  }

  const cleanContactName = sanitizePlainField(d.contactName)
  const cleanOrganisation = sanitizePlainField(d.organisation)
  const cleanEmail = d.businessEmail.trim().toLowerCase()
  const cleanCategory = sanitizePlainField(d.category)
  const cleanWebsite = sanitizeOptionalHttpUrl(d.websiteOrProfile)
  const cleanSourcePage = normalizePagePath(d.sourcePage || '/careers')
  const cleanProposal = d.proposal
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()

  const submissionHash = crypto
    .createHash('sha256')
    .update(`${cleanEmail}::${cleanCategory}::${cleanProposal}`)
    .digest('hex')

  const recentDup = db
    .prepare(
      `SELECT id FROM collaboration_enquiries
       WHERE submission_hash = ? AND created_at >= datetime('now', '-10 minutes')
       LIMIT 1`,
    )
    .get(submissionHash) as { id: number } | undefined

  if (recentDup) {
    res.status(409).json({
      error: 'A matching collaboration proposal was already received recently.',
    })
    return
  }

  const referenceCode = generateReferenceCode('COL')
  const submittedAt = new Date().toISOString()

  const result = db
    .prepare(
      `INSERT INTO collaboration_enquiries (reference_code, contact_name, organisation, business_email, category, website_or_profile, proposal, consent_accepted, status, email_delivery_status, submission_hash, source_page)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'new', 'pending', ?, ?)`,
    )
    .run(
      referenceCode,
      cleanContactName,
      cleanOrganisation,
      cleanEmail,
      cleanCategory,
      cleanWebsite,
      cleanProposal,
      submissionHash,
      cleanSourcePage,
    )

  const collaborationId = Number(result.lastInsertRowid)
  const mailResult = await sendCollaborationEmails({
    collaborationId,
    referenceCode,
    contactName: cleanContactName,
    organisation: cleanOrganisation,
    businessEmail: cleanEmail,
    category: cleanCategory,
    websiteOrProfile: cleanWebsite,
    proposal: cleanProposal,
    sourcePage: cleanSourcePage,
    submittedAt,
  })

  if (!mailResult.ok) {
    db.prepare(`UPDATE collaboration_enquiries SET email_delivery_status = 'failed' WHERE id = ?`).run(collaborationId)
    const status = mailResult.code === 'EMAIL_NOT_CONFIGURED' ? 503 : 502
    res.status(status).json({
      error:
        mailResult.code === 'EMAIL_NOT_CONFIGURED'
          ? 'Email delivery is not configured on this server. Please configure SMTP or Resend credentials.'
          : mailResult.error || 'Unable to deliver your collaboration proposal right now. Please try again.',
      code: mailResult.code,
      referenceCode,
    })
    return
  }

  db.prepare(`UPDATE collaboration_enquiries SET email_delivery_status = 'sent' WHERE id = ?`).run(collaborationId)
  res.status(201).json({
    id: collaborationId,
    referenceCode,
    emailDelivered: true,
    acknowledgementSent: mailResult.acknowledgementSent,
    message: `Your collaboration enquiry (${referenceCode}) has been received and delivered to Zentaro Technologies.`,
  })
})

const ALLOWED_ANALYTICS_EVENTS = [
  'page_view',
  'page_leave',
  'section_view',
  'section_engage',
  'scroll_depth',
  'service_explore',
  'cta_click',
  'cta_hesitation',
  'ui_click',
  'dead_click',
  'rage_click',
  'nav_engagement',
  'search_query',
  'language_change',
  'file_download',
  'external_click',
  'article_view',
  'article_complete',
  'article_related_click',
  'contact_interaction',
  'form_start',
  'form_validation_error',
  'form_abandon',
  'enquiry_submit',
] as const

const analyticsEventSchema = z.object({
  event: z.enum(ALLOWED_ANALYTICS_EVENTS),
  path: z.string().trim().min(1).max(180),
  label: z.string().trim().max(120).optional().default(''),
  category: z.string().trim().max(60).optional().default(''),
  section: z.string().trim().max(80).optional().default(''),
  targetSelector: z.string().trim().max(120).optional().default(''),
  targetText: z.string().trim().max(100).optional().default(''),
  capabilitySlug: z.string().trim().max(60).optional().default(''),
  articleSlug: z.string().trim().max(120).optional().default(''),
  searchQuery: z.string().trim().max(120).optional().default(''),
  locale: z.string().trim().max(16).optional().default(''),
  scrollPct: z.number().int().min(0).max(100).optional().default(0),
  durationMs: z.number().int().min(0).max(3_600_000).optional().default(0),
  xPct: z.number().min(0).max(100).nullable().optional(),
  yPct: z.number().min(0).max(100).nullable().optional(),
  isDeadClick: z.boolean().optional().default(false),
  isRageClick: z.boolean().optional().default(false),
  metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
})

const replayFrameSchema = z.object({
  t: z.number().int().min(0).max(86_400_000),
  type: z.enum(['nav', 'scroll', 'click', 'rage_click', 'dead_click', 'hover', 'section', 'form_stage', 'resize', 'error']),
  path: z.string().trim().max(180),
  section: z.string().trim().max(80).optional().default(''),
  label: z.string().trim().max(100).optional().default(''),
  scrollY: z.number().int().min(0).max(100000).optional().default(0),
  maxScrollY: z.number().int().min(0).max(100000).optional().default(0),
  viewportW: z.number().int().min(0).max(10000).optional().default(0),
  viewportH: z.number().int().min(0).max(10000).optional().default(0),
  xPct: z.number().min(0).max(100).nullable().optional(),
  yPct: z.number().min(0).max(100).nullable().optional(),
  durationMs: z.number().int().min(0).max(3_600_000).optional().default(0),
})

const analyticsBatchSchema = z.object({
  sessionId: z
    .string()
    .trim()
    .min(8)
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/),
  visitorId: z
    .string()
    .trim()
    .min(8)
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/),
  isReturning: z.boolean().optional().default(false),
  sessionMeta: z
    .object({
      entryPath: z.string().trim().max(180).optional().default('/'),
      currentPath: z.string().trim().max(180).optional().default('/'),
      screenWidth: z.number().int().min(0).max(12000).optional().default(0),
      screenHeight: z.number().int().min(0).max(12000).optional().default(0),
      viewportWidth: z.number().int().min(0).max(12000).optional().default(0),
      viewportHeight: z.number().int().min(0).max(12000).optional().default(0),
      language: z.string().trim().max(32).optional().default(''),
      timezone: z.string().trim().max(80).optional().default(''),
      connectionType: z.string().trim().max(32).optional().default(''),
      referrerDomain: z.string().trim().max(140).optional().default(''),
      utmSource: z.string().trim().max(80).optional().default(''),
      utmMedium: z.string().trim().max(80).optional().default(''),
      utmCampaign: z.string().trim().max(100).optional().default(''),
      engagedDeltaMs: z.number().int().min(0).max(300_000).optional().default(0),
      maxScrollPct: z.number().int().min(0).max(100).optional().default(0),
    })
    .optional(),
  events: z.array(analyticsEventSchema).max(40).optional().default([]),
  replayFrames: z.array(replayFrameSchema).max(60).optional().default([]),
})

router.get('/analytics/config', (_req, res) => {
  const settings = getAnalyticsSettings()
  res.json({
    sessionReplayEnabled: settings.sessionReplayEnabled,
    collectHeatmaps: settings.collectHeatmaps,
  })
})

router.post('/analytics', analyticsLimiter, (req, res) => {
  const parsed = analyticsEventSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid analytics event' })
    return
  }
  const d = parsed.data
  const cleanPath = normalizePagePath(d.path)
  const capSlug = detectCapabilitySlugFromPath(cleanPath, d.capabilitySlug)
  const artSlug = detectArticleSlugFromPath(cleanPath, d.articleSlug)
  db.prepare(
    `INSERT INTO analytics_events (
       event, path, label, category, section, target_selector, target_text,
       capability_slug, article_slug, search_query, locale, scroll_pct, duration_ms,
       x_pct, y_pct, is_dead_click, is_rage_click
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    d.event,
    cleanPath,
    sanitizeText(d.label, 120),
    sanitizeText(d.category, 60),
    sanitizeText(d.section, 80),
    sanitizeText(d.targetSelector, 120),
    sanitizeText(d.targetText, 100),
    capSlug,
    artSlug,
    sanitizeText(d.searchQuery, 120),
    sanitizeText(d.locale, 16),
    d.scrollPct,
    d.durationMs,
    typeof d.xPct === 'number' ? d.xPct : null,
    typeof d.yPct === 'number' ? d.yPct : null,
    d.isDeadClick ? 1 : 0,
    d.isRageClick ? 1 : 0,
  )
  res.status(202).json({ ok: true })
})

router.post('/analytics/batch', analyticsLimiter, (req, res) => {
  const parsed = analyticsBatchSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid analytics batch payload' })
    return
  }

  const { sessionId, visitorId, isReturning, sessionMeta, events, replayFrames } = parsed.data
  const settings = getAnalyticsSettings()
  const entryPath = normalizePagePath(sessionMeta?.entryPath || events[0]?.path || '/')
  const currentPath = normalizePagePath(sessionMeta?.currentPath || events[events.length - 1]?.path || entryPath)
  const ua = parseUserAgent(String(req.get('user-agent') ?? ''), sessionMeta?.screenWidth)
  const geo = resolveCoarseGeo(req, sessionMeta?.timezone || '')
  const refDomain = sanitizeText(sessionMeta?.referrerDomain, 140)
  const utmSource = sanitizeText(sessionMeta?.utmSource, 80)
  const utmMedium = sanitizeText(sessionMeta?.utmMedium, 80)
  const utmCampaign = sanitizeText(sessionMeta?.utmCampaign, 100)
  const channel = resolveChannel(refDomain, utmSource, utmMedium)
  const screenRes =
    sessionMeta && sessionMeta.screenWidth > 0 && sessionMeta.screenHeight > 0
      ? `${sessionMeta.screenWidth}x${sessionMeta.screenHeight}`
      : ''
  const viewportRes =
    sessionMeta && sessionMeta.viewportWidth > 0 && sessionMeta.viewportHeight > 0
      ? `${sessionMeta.viewportWidth}x${sessionMeta.viewportHeight}`
      : ''

  const hasConversion = events.some((ev) => ev.event === 'enquiry_submit')
  const hasAbandon = events.some((ev) => ev.event === 'form_abandon')
  const pageViewCount = events.filter((ev) => ev.event === 'page_view').length
  const maxEventScroll = events.reduce((m, ev) => Math.max(m, ev.scrollPct || 0), 0)
  const maxScrollPct = Math.max(sessionMeta?.maxScrollPct || 0, maxEventScroll)
  const engagedDeltaMs = Math.min(300_000, Math.max(0, sessionMeta?.engagedDeltaMs || 0))
  const ipHash = hashVisitorIp(req)
  const todayStr = new Date().toISOString().slice(0, 10)
  const vpBucket = ua.deviceType === 'mobile' ? 'mobile' : 'desktop'

  db.exec('BEGIN')
  try {
    const existingSess = db
      .prepare('SELECT session_id FROM analytics_sessions WHERE session_id = ?')
      .get(sessionId) as { session_id: string } | undefined

    if (!existingSess) {
      db.prepare(
        `INSERT INTO analytics_sessions (
           session_id, visitor_id, is_returning, entry_path, exit_path, page_count, event_count,
           engaged_ms, max_scroll_pct, converted, abandoned_enquiry,
           country_code, region, city, geo_source,
           device_type, browser, browser_version, os, os_version,
           screen_res, viewport_res, language, timezone, connection_type,
           referrer_domain, utm_source, utm_medium, utm_campaign, channel, ip_hash
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        sessionId,
        visitorId,
        isReturning ? 1 : 0,
        entryPath,
        currentPath,
        Math.max(1, pageViewCount),
        events.length,
        engagedDeltaMs,
        maxScrollPct,
        hasConversion ? 1 : 0,
        hasAbandon && !hasConversion ? 1 : 0,
        geo.countryCode,
        geo.region,
        geo.city,
        geo.geoSource,
        ua.deviceType,
        ua.browser,
        ua.browserVersion,
        ua.os,
        ua.osVersion,
        screenRes,
        viewportRes,
        sanitizeText(sessionMeta?.language, 32),
        sanitizeText(sessionMeta?.timezone, 80),
        sanitizeText(sessionMeta?.connectionType, 32),
        refDomain,
        utmSource,
        utmMedium,
        utmCampaign,
        channel,
        ipHash,
      )
    } else {
      db.prepare(
        `UPDATE analytics_sessions SET
           exit_path = ?,
           page_count = page_count + ?,
           event_count = event_count + ?,
           engaged_ms = engaged_ms + ?,
           max_scroll_pct = MAX(max_scroll_pct, ?),
           converted = CASE WHEN ? = 1 THEN 1 ELSE converted END,
           abandoned_enquiry = CASE WHEN ? = 1 OR converted = 1 THEN 0 WHEN ? = 1 THEN 1 ELSE abandoned_enquiry END,
           viewport_res = CASE WHEN ? != '' THEN ? ELSE viewport_res END,
           last_seen_at = datetime('now')
         WHERE session_id = ?`,
      ).run(
        currentPath,
        pageViewCount,
        events.length,
        engagedDeltaMs,
        maxScrollPct,
        hasConversion ? 1 : 0,
        hasConversion ? 1 : 0,
        hasAbandon ? 1 : 0,
        viewportRes,
        viewportRes,
        sessionId,
      )
    }

    const recentDupCheck = db.prepare(
      `SELECT id FROM analytics_events
       WHERE session_id = ? AND event = ? AND path = ? AND created_at >= datetime('now', '-2 seconds')
       LIMIT 1`,
    )
    const insertEventStmt = db.prepare(
      `INSERT INTO analytics_events (
         event, path, label, category, session_id, visitor_id, section,
         target_selector, target_text, capability_slug, article_slug, search_query,
         locale, scroll_pct, duration_ms, x_pct, y_pct, is_dead_click, is_rage_click, metadata_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    const upsertHeatmapStmt = db.prepare(
      `INSERT INTO analytics_heatmaps (bucket_date, path, viewport_bucket, gx, gy, kind, hits)
       VALUES (?, ?, ?, ?, ?, ?, 1)
       ON CONFLICT (bucket_date, path, viewport_bucket, gx, gy, kind)
       DO UPDATE SET hits = hits + 1`,
    )

    for (const ev of events) {
      const cleanPath = normalizePagePath(ev.path)
      if ((ev.event === 'page_view' || ev.event === 'article_view') && recentDupCheck.get(sessionId, ev.event, cleanPath)) {
        continue
      }
      const capSlug = detectCapabilitySlugFromPath(cleanPath, ev.capabilitySlug)
      const artSlug = detectArticleSlugFromPath(cleanPath, ev.articleSlug)
      const safeMeta = ev.metadata ? JSON.stringify(ev.metadata).slice(0, 500) : '{}'
      insertEventStmt.run(
        ev.event,
        cleanPath,
        sanitizeText(ev.label, 120),
        sanitizeText(ev.category, 60),
        sessionId,
        visitorId,
        sanitizeText(ev.section, 80),
        sanitizeText(ev.targetSelector, 120),
        sanitizeText(ev.targetText, 100),
        capSlug,
        artSlug,
        sanitizeText(ev.searchQuery, 120),
        sanitizeText(ev.locale, 16),
        ev.scrollPct,
        ev.durationMs,
        typeof ev.xPct === 'number' ? Math.round(ev.xPct * 10) / 10 : null,
        typeof ev.yPct === 'number' ? Math.round(ev.yPct * 10) / 10 : null,
        ev.isDeadClick ? 1 : 0,
        ev.isRageClick ? 1 : 0,
        safeMeta,
      )

      if (settings.collectHeatmaps && typeof ev.xPct === 'number' && typeof ev.yPct === 'number') {
        const gx = Math.min(24, Math.max(0, Math.floor((ev.xPct / 100) * 25)))
        const gy = Math.min(49, Math.max(0, Math.floor((ev.yPct / 100) * 50)))
        if (ev.isRageClick || ev.event === 'rage_click') {
          upsertHeatmapStmt.run(todayStr, cleanPath, vpBucket, gx, gy, 'rage')
        } else if (ev.isDeadClick || ev.event === 'dead_click') {
          upsertHeatmapStmt.run(todayStr, cleanPath, vpBucket, gx, gy, 'dead')
        } else if (ev.event === 'cta_hesitation') {
          upsertHeatmapStmt.run(todayStr, cleanPath, vpBucket, gx, gy, 'hover')
        } else if (ev.event === 'ui_click' || ev.event === 'cta_click') {
          upsertHeatmapStmt.run(todayStr, cleanPath, vpBucket, gx, gy, 'click')
        }
      }
    }

    if (settings.sessionReplayEnabled && replayFrames.length > 0) {
      const existingReplay = db
        .prepare('SELECT frames_json FROM analytics_replays WHERE session_id = ?')
        .get(sessionId) as { frames_json: string } | undefined
      let merged: Array<Record<string, unknown>> = []
      if (existingReplay) {
        try {
          const parsedFrames = JSON.parse(existingReplay.frames_json)
          if (Array.isArray(parsedFrames)) merged = parsedFrames
        } catch {
          merged = []
        }
      }
      if (merged.length < 250) {
        const sanitizedNew = replayFrames.slice(0, 250 - merged.length).map((f) => ({
          t: f.t,
          type: f.type,
          path: normalizePagePath(f.path),
          section: sanitizeText(f.section, 80),
          label: sanitizeText(f.label, 100),
          scrollY: f.scrollY,
          maxScrollY: f.maxScrollY,
          viewportW: f.viewportW,
          viewportH: f.viewportH,
          xPct: typeof f.xPct === 'number' ? Math.round(f.xPct * 10) / 10 : null,
          yPct: typeof f.yPct === 'number' ? Math.round(f.yPct * 10) / 10 : null,
          durationMs: f.durationMs,
        }))
        merged = merged.concat(sanitizedNew)
        db.prepare(
          `INSERT INTO analytics_replays (session_id, frames_json, frame_count, updated_at)
           VALUES (?, ?, ?, datetime('now'))
           ON CONFLICT(session_id) DO UPDATE SET
             frames_json = excluded.frames_json,
             frame_count = excluded.frame_count,
             updated_at = datetime('now')`,
        ).run(sessionId, JSON.stringify(merged), merged.length)
      }
    }

    db.exec('COMMIT')
    res.status(202).json({ ok: true })
  } catch (err) {
    db.exec('ROLLBACK')
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to record telemetry batch' })
  }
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

router.post('/privacy-requests', privacyRequestLimiter, (req, res) => {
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

interface LegalPolicyDbRow {
  id: number
  slug: string
  title: string
  version: string
  effective_date: string
  last_updated_date: string
  status: string
  summary_notice: string
  published_sections_json: string
  draft_title: string
  draft_version: string
  draft_effective_date: string
  draft_last_updated_date: string
  draft_summary_notice: string
  draft_sections_json: string
  has_unpublished_draft: number
  published_at: string
  updated_at: string
}

function safeParseJsonArray<T>(raw: string): T[] {
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

router.get('/policies', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT slug, title, version, effective_date, last_updated_date, status, summary_notice, published_at, updated_at
       FROM legal_policies
       WHERE status = 'published'
       ORDER BY id ASC`,
    )
    .all()
  res.json({ policies: rows })
})

router.get('/policies/:slug', (req, res) => {
  const slug = String(req.params.slug ?? '').trim()
  const row = db.prepare('SELECT * FROM legal_policies WHERE slug = ?').get(slug) as LegalPolicyDbRow | undefined
  if (!row) {
    res.status(404).json({ error: 'Policy not found' })
    return
  }

  const wantsPreview = String(req.query.preview ?? '') === '1'
  const sessionUser = wantsPreview ? resolveSessionUser(req) : null
  const canPreview = Boolean(wantsPreview && sessionUser && isPrivilegedCmsRole(sessionUser.role))

  if (row.status !== 'published' && !canPreview) {
    res.status(404).json({ error: 'Policy not found' })
    return
  }

  const isPreview = canPreview && Boolean(row.has_unpublished_draft || row.status !== 'published')
  const sections = safeParseJsonArray<Record<string, unknown>>(
    isPreview ? row.draft_sections_json : row.published_sections_json,
  )

  const cookieInventory =
    slug === 'cookie-policy' || slug === 'privacy-policy'
      ? db
          .prepare(
            `SELECT id, name, provider, purpose, category, storage_type, duration, domain, consent_requirement, is_first_party, is_persistent, sort_order
             FROM legal_cookie_items
             WHERE is_active = 1
             ORDER BY sort_order ASC, id ASC`,
          )
          .all()
      : undefined

  res.json({
    policy: {
      slug: row.slug,
      title: isPreview ? row.draft_title : row.title,
      version: isPreview ? row.draft_version : row.version,
      effectiveDate: isPreview ? row.draft_effective_date : row.effective_date,
      lastUpdatedDate: isPreview ? row.draft_last_updated_date : row.last_updated_date,
      status: row.status,
      isPreview,
      summaryNotice: isPreview ? row.draft_summary_notice : row.summary_notice,
      sections,
      publishedAt: row.published_at,
      updatedAt: row.updated_at,
    },
    ...(cookieInventory ? { cookieInventory } : {}),
  })
})

router.get('/consent-config', (_req, res) => {
  const cookiePolicy = db
    .prepare(`SELECT version, last_updated_date FROM legal_policies WHERE slug = 'cookie-policy' LIMIT 1`)
    .get() as { version: string; last_updated_date: string } | undefined

  const cookieInventory = db
    .prepare(
      `SELECT id, name, provider, purpose, category, storage_type, duration, domain, consent_requirement, is_first_party, is_persistent, sort_order
       FROM legal_cookie_items
       WHERE is_active = 1
       ORDER BY sort_order ASC, id ASC`,
    )
    .all()

  res.json({
    policyVersion: cookiePolicy?.version || '2026-12-10',
    lastUpdatedDate: cookiePolicy?.last_updated_date || '2026-12-10',
    consentRenewalDays: 180,
    cookieInventory,
  })
})

router.get('/academy/catalog', (_req, res) => {
  const categories = db
    .prepare(
      `SELECT id, slug, name, description, icon_name, sort_order
       FROM academy_categories
       WHERE is_visible = 1
       ORDER BY sort_order ASC, id ASC`,
    )
    .all() as Array<{
    id: number
    slug: string
    name: string
    description: string
    icon_name: string
    sort_order: number
  }>

  const coursesRaw = db
    .prepare(
      `SELECT c.id, c.category_id, cat.slug as category_slug, cat.name as category_name,
              c.slug, c.title, c.short_description, c.skill_level, c.intended_audience,
              c.learning_topics_json, c.delivery_modes_json, c.syllabus_note, c.status, c.sort_order
       FROM academy_courses c
       JOIN academy_categories cat ON cat.id = c.category_id
       WHERE c.is_visible = 1 AND cat.is_visible = 1 AND c.status = 'coming_soon'
       ORDER BY cat.sort_order ASC, c.sort_order ASC, c.id ASC`,
    )
    .all() as Array<{
    id: number
    category_id: number
    category_slug: string
    category_name: string
    slug: string
    title: string
    short_description: string
    skill_level: string
    intended_audience: string
    learning_topics_json: string
    delivery_modes_json: string
    syllabus_note: string
    status: string
    sort_order: number
  }>

  const courses = coursesRaw.map((c) => {
    let learningTopics: string[] = []
    let deliveryModes: string[] = ['self_paced', 'instructor_paced']
    try {
      const parsed = JSON.parse(c.learning_topics_json)
      if (Array.isArray(parsed)) learningTopics = parsed.map(String)
    } catch {
      learningTopics = []
    }
    try {
      const parsed = JSON.parse(c.delivery_modes_json)
      if (Array.isArray(parsed) && parsed.length > 0) deliveryModes = parsed.map(String)
    } catch {
      deliveryModes = ['self_paced', 'instructor_paced']
    }
    return {
      id: c.id,
      categoryId: c.category_id,
      categorySlug: c.category_slug,
      categoryName: c.category_name,
      slug: c.slug,
      title: c.title,
      shortDescription: c.short_description,
      skillLevel: c.skill_level,
      intendedAudience: c.intended_audience,
      learningTopics,
      deliveryModes,
      syllabusNote: c.syllabus_note,
      status: 'coming_soon' as const,
      sortOrder: c.sort_order,
    }
  })

  const announcements = db
    .prepare(
      `SELECT id, title, body, badge_label, published_at
       FROM academy_announcements
       WHERE is_published = 1
       ORDER BY COALESCE(published_at, created_at) DESC, id DESC
       LIMIT 5`,
    )
    .all()

  res.json({
    preLaunch: true,
    categories,
    courses,
    announcements,
  })
})

const academyLaunchInterestSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  areaOfInterest: z.string().trim().min(2, 'Select an area of interest.').max(140),
  learnerCategory: z.enum(['student', 'professional', 'organisation']),
  consentLaunchUpdates: z.literal(true, {
    message: 'Please confirm consent to receive Zentaro Academy launch updates.',
  }),
  website: z.string().max(120).optional().default(''),
  sourcePage: z.string().trim().max(180).optional().default('/academy'),
})

router.post('/academy/launch-interest', academyInterestLimiter, async (req, res) => {
  const parsed = academyLaunchInterestSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please complete all required launch update fields.',
    })
    return
  }

  const d = parsed.data
  if (d.website.trim().length > 0) {
    res.status(400).json({ error: 'Submission rejected.' })
    return
  }

  const cleanFullName = d.fullName.trim()
  const cleanEmail = d.email.trim().toLowerCase()
  const cleanArea = d.areaOfInterest.trim()
  const cleanSourcePage = d.sourcePage.trim() || '/academy'

  const submissionHash = crypto
    .createHash('sha256')
    .update(`${cleanEmail}::${cleanArea}::${d.learnerCategory}`)
    .digest('hex')

  const recentDuplicate = db
    .prepare(
      `SELECT id, reference_code FROM academy_launch_interest
       WHERE submission_hash = ? AND created_at >= datetime('now', '-15 minutes')
       LIMIT 1`,
    )
    .get(submissionHash) as { id: number; reference_code: string } | undefined

  if (recentDuplicate) {
    res.status(409).json({
      error: 'You have already registered launch interest for this area recently.',
      referenceCode: recentDuplicate.reference_code,
    })
    return
  }

  const referenceCode = `ZNT-ACAD-${Date.now().toString(36).toUpperCase().slice(-5)}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`
  const submittedAt = new Date().toISOString()

  const insertResult = db
    .prepare(
      `INSERT INTO academy_launch_interest (
        full_name, email, area_of_interest, learner_category, consent_launch_updates,
        consent_version, submission_hash, reference_code, source_page, email_delivery_status
      ) VALUES (?, ?, ?, ?, 1, 'v1', ?, ?, ?, 'pending')`,
    )
    .run(cleanFullName, cleanEmail, cleanArea, d.learnerCategory, submissionHash, referenceCode, cleanSourcePage)

  const interestId = Number(insertResult.lastInsertRowid)
  const mailResult = await sendAcademyLaunchInterestEmails({
    interestId,
    referenceCode,
    fullName: cleanFullName,
    email: cleanEmail,
    areaOfInterest: cleanArea,
    learnerCategory: d.learnerCategory,
    consentLaunchUpdates: true,
    sourcePage: cleanSourcePage,
    submittedAt,
  })

  if (mailResult.ok) {
    db.prepare(`UPDATE academy_launch_interest SET email_delivery_status = 'sent' WHERE id = ?`).run(interestId)
  } else {
    db.prepare(`UPDATE academy_launch_interest SET email_delivery_status = 'failed', email_error = ? WHERE id = ?`).run(
      (mailResult.error ?? 'Delivery failed').slice(0, 300),
      interestId,
    )
  }

  res.status(201).json({
    ok: true,
    referenceCode,
    emailSent: mailResult.ok,
    message: mailResult.ok
      ? 'Launch interest registered. A confirmation has been sent to your email address.'
      : 'Launch interest saved, though confirmation email delivery could not be verified right now.',
  })
})

const impactInterestSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  areaOfInterest: z.enum([
    'volunteering',
    'educational-collaboration',
    'nonprofit-partnerships',
    'community-initiatives',
    'general-enquiries',
  ]),
  organisation: z.string().trim().max(160).optional().default(''),
  message: z.string().trim().max(1200).optional().default(''),
  consentUpdates: z.literal(true, {
    message: 'Please confirm consent to receive Zentaro Impact updates and acknowledge our privacy notice.',
  }),
  website: z.string().max(120).optional().default(''),
  sourcePage: z.string().trim().max(180).optional().default('/impact'),
})

const IMPACT_AREA_LABELS: Record<string, string> = {
  volunteering: 'Volunteering',
  'educational-collaboration': 'Educational Collaboration',
  'nonprofit-partnerships': 'Nonprofit Partnerships',
  'community-initiatives': 'Community Initiatives',
  'general-enquiries': 'General Enquiries',
}

router.post('/impact/interest', impactInterestLimiter, async (req, res) => {
  const parsed = impactInterestSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please complete all required Stay Connected fields.',
    })
    return
  }

  const d = parsed.data
  if (d.website.trim().length > 0) {
    res.status(400).json({ error: 'Submission rejected.' })
    return
  }

  const cleanFullName = sanitizePlainField(d.fullName)
  const cleanEmail = d.email.trim().toLowerCase()
  const areaLabel = IMPACT_AREA_LABELS[d.areaOfInterest] ?? 'General Enquiries'
  const cleanOrg = sanitizePlainField(d.organisation)
  const cleanMsg = sanitizePlainField(d.message)
  const cleanSourcePage = sanitizePlainField(d.sourcePage) || '/impact'

  const submissionHash = crypto
    .createHash('sha256')
    .update(`${cleanEmail}::${d.areaOfInterest}`)
    .digest('hex')

  const recentDuplicate = db
    .prepare(
      `SELECT id, reference_code FROM impact_interest
       WHERE submission_hash = ? AND created_at >= datetime('now', '-15 minutes')
       LIMIT 1`,
    )
    .get(submissionHash) as { id: number; reference_code: string } | undefined

  if (recentDuplicate) {
    res.status(409).json({
      error: 'You have already submitted a Stay Connected enquiry for this area recently.',
      referenceCode: recentDuplicate.reference_code,
    })
    return
  }

  const referenceCode = `ZNT-IMP-${Date.now().toString(36).toUpperCase().slice(-5)}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`
  const submittedAt = new Date().toISOString()

  const insertResult = db
    .prepare(
      `INSERT INTO impact_interest (
        full_name, email, area_of_interest, organisation, message, consent_updates,
        consent_version, submission_hash, reference_code, source_page, email_delivery_status
      ) VALUES (?, ?, ?, ?, ?, 1, 'v1', ?, ?, ?, 'pending')`,
    )
    .run(cleanFullName, cleanEmail, areaLabel, cleanOrg, cleanMsg, submissionHash, referenceCode, cleanSourcePage)

  const interestId = Number(insertResult.lastInsertRowid)
  const mailResult = await sendImpactInterestEmails({
    interestId,
    referenceCode,
    fullName: cleanFullName,
    email: cleanEmail,
    areaOfInterest: areaLabel,
    organisation: cleanOrg,
    message: cleanMsg,
    consentUpdates: true,
    sourcePage: cleanSourcePage,
    submittedAt,
  })

  if (mailResult.ok) {
    db.prepare(`UPDATE impact_interest SET email_delivery_status = 'sent' WHERE id = ?`).run(interestId)
  } else {
    db.prepare(`UPDATE impact_interest SET email_delivery_status = 'failed', email_error = ? WHERE id = ?`).run(
      (mailResult.error ?? 'Delivery failed').slice(0, 300),
      interestId,
    )
  }

  res.status(201).json({
    ok: true,
    referenceCode,
    emailSent: mailResult.ok,
    message: mailResult.ok
      ? 'Thank you for staying connected. A confirmation email has been sent to your address.'
      : 'Your interest was recorded, though confirmation email delivery could not be verified right now.',
  })
})

export default router
