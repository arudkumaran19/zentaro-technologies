import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.ts'
import { createRateLimiter, resolveSessionUser } from '../middleware.ts'

const router = Router()
const enquiryLimiter = createRateLimiter(15, 15 * 60 * 1000)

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
  gallery_json: string
  category_id: number | null
  category_name: string | null
  category_slug: string | null
  author_name: string
  author_role: string
  author_avatar: string
  reading_time_minutes: number
  seo_title: string
  seo_description: string
  canonical_url: string
  published_at: string | null
  scheduled_for: string | null
  created_at: string
  updated_at: string
}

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

  return articles.map((article) => ({
    ...article,
    featured: Boolean(article.featured),
    gallery: safeParseGallery(article.gallery_json),
    tags: tagsByArticle.get(article.id) ?? [],
  }))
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

  if (featuredOnly) {
    conditions.push(`a.featured = 1`)
  }

  const sql = `
    SELECT a.*, c.name as category_name, c.slug as category_slug
    FROM articles a
    LEFT JOIN categories c ON c.id = a.category_id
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
  const adminUser = preview ? resolveSessionUser(req) : null
  const nowIso = new Date().toISOString()

  const whereClause = adminUser
    ? `a.slug = ?`
    : `a.slug = ? AND (a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_for IS NOT NULL AND a.scheduled_for <= ?))`

  const params = adminUser ? [slug] : [slug, nowIso]
  const row = db
    .prepare(
      `SELECT a.*, c.name as category_name, c.slug as category_slug
       FROM articles a
       LEFT JOIN categories c ON c.id = a.category_id
       WHERE ${whereClause}`,
    )
    .get(...params) as unknown as ArticleRow | undefined

  if (!row) {
    res.status(404).json({ error: 'Article not found' })
    return
  }

  const relatedRows = db
    .prepare(
      `SELECT a.*, c.name as category_name, c.slug as category_slug
       FROM articles a
       LEFT JOIN categories c ON c.id = a.category_id
       WHERE a.id != ?
         AND (a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_for IS NOT NULL AND a.scheduled_for <= ?))
       ORDER BY (a.category_id = ?) DESC, COALESCE(a.published_at, a.created_at) DESC
       LIMIT 3`,
    )
    .all(row.id, nowIso, row.category_id ?? -1) as unknown as ArticleRow[]

  res.json({
    article: attachTags([row])[0],
    related: attachTags(relatedRows),
  })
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
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  company: z.string().trim().min(1).max(160),
  service: z.string().trim().min(1).max(120),
  budget: z.string().trim().max(120).optional().default(''),
  timeline: z.string().trim().max(120).optional().default(''),
  description: z.string().trim().min(15).max(4000),
})

router.post('/enquiries', enquiryLimiter, (req, res) => {
  const parsed = enquirySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required project enquiry fields.' })
    return
  }

  const d = parsed.data
  const result = db
    .prepare(
      `INSERT INTO enquiries (name, email, company, service, budget, timeline, description)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(d.name, d.email, d.company, d.service, d.budget, d.timeline, d.description)

  res.status(201).json({
    id: Number(result.lastInsertRowid),
    message: 'Your enquiry has been received by Zentaro Technologies.',
  })
})

export default router
