import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { serverConfig } from '../config.ts'
import { db, getAnalyticsSettings, pruneExpiredAnalytics, recordAdminAudit } from '../db.ts'
import { buildAiVisibilityData, buildAnalyticsWorkspaceData } from '../intelligence.ts'
import { requireAdmin, requireRole, type AuthedRequest } from '../middleware.ts'
import {
  countWords,
  estimateReadingTimeMinutes,
  sanitizeRichText,
  slugify,
  verifyImageMagicBytes,
} from '../security.ts'
import { ARTICLE_SELECT_SQL, attachTags, type ArticleRow, type AuthorRecord } from './public.ts'

const router = Router()
router.use(requireAdmin)

const ALLOWED_MIME = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/avif', '.avif'],
])

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: serverConfig.maxUploadBytes },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, WebP, and AVIF images are allowed.'))
      return
    }
    cb(null, true)
  },
})

const galleryItemSchema = z.object({
  url: z.string().trim().min(1).max(500),
  alt: z.string().trim().max(240).optional().default(''),
  caption: z.string().trim().max(300).optional().default(''),
})

const IMAGE_POSITION_RE = /^(center|left|right|[0-9]{1,3}%)(\s+(center|top|bottom|[0-9]{1,3}%))?$/

function sanitizeOptionalUrl(raw: string): string {
  const val = raw.trim()
  if (!val) return ''
  try {
    const parsed = new URL(val)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
  } catch {
    // Reject non-http URLs safely
  }
  return ''
}

function sanitizeAssetOrCanonicalUrl(raw: string): string {
  const val = raw.trim()
  if (!val) return ''
  if (val.startsWith('/') && !val.startsWith('//') && !/[\r\n]/.test(val)) {
    return val
  }
  return sanitizeOptionalUrl(val)
}

const articleInputSchema = z.object({
  title: z.string().trim().min(3).max(200),
  slug: z.string().trim().max(120).optional().default(''),
  excerpt: z.string().trim().min(10).max(500),
  content_html: z.string().trim().min(10).max(250000),
  status: z.enum(['draft', 'published', 'scheduled', 'unpublished']).default('draft'),
  featured: z.boolean().optional().default(false),
  featured_image_url: z.string().trim().max(500).optional().default(''),
  featured_image_alt: z.string().trim().max(240).optional().default(''),
  featured_image_caption: z.string().trim().max(300).optional().default(''),
  featured_image_position: z
    .string()
    .trim()
    .regex(IMAGE_POSITION_RE, 'Invalid image focal position')
    .optional()
    .default('center center'),
  gallery: z.array(galleryItemSchema).max(12).optional().default([]),
  category_id: z.number().int().positive().nullable().optional().default(null),
  tags: z.array(z.string().trim().min(1).max(60)).max(15).optional().default([]),
  author_id: z.number().int().positive().nullable().optional().default(null),
  author_name: z.string().trim().min(2).max(120),
  author_role: z.string().trim().max(140).optional().default(''),
  author_avatar: z.string().trim().max(500).optional().default(''),
  seo_title: z.string().trim().max(200).optional().default(''),
  seo_description: z.string().trim().max(320).optional().default(''),
  canonical_url: z.string().trim().max(500).optional().default(''),
  focus_keyword: z.string().trim().max(120).optional().default(''),
  secondary_keywords: z.string().trim().max(400).optional().default(''),
  og_title: z.string().trim().max(200).optional().default(''),
  og_description: z.string().trim().max(320).optional().default(''),
  published_at: z.string().trim().max(60).nullable().optional().default(null),
  scheduled_for: z.string().trim().max(60).nullable().optional().default(null),
})

function resolveArticleAuthor(authorId: number | null, authorName: string, authorRole: string, authorAvatar: string) {
  let row: AuthorRecord | undefined
  if (authorId) {
    row = db.prepare('SELECT * FROM authors WHERE id = ?').get(authorId) as AuthorRecord | undefined
  } else if (authorName) {
    row = db.prepare('SELECT * FROM authors WHERE LOWER(name) = LOWER(?)').get(authorName.trim()) as
      | AuthorRecord
      | undefined
  }
  if (row) {
    return {
      author_id: row.id,
      author_name: row.name,
      author_role: authorRole || row.designation,
      author_avatar: authorAvatar || row.avatar_url,
    }
  }
  return {
    author_id: null,
    author_name: authorName,
    author_role: authorRole,
    author_avatar: authorAvatar,
  }
}

function ensureUniqueSlug(desired: string, excludeId?: number): string {
  const base = slugify(desired) || `article-${Date.now()}`
  let candidate = base
  let counter = 2
  while (true) {
    const existing = db
      .prepare('SELECT id FROM articles WHERE slug = ? AND id != ?')
      .get(candidate, excludeId ?? -1) as { id: number } | undefined
    if (!existing) return candidate
    candidate = `${base}-${counter}`
    counter += 1
  }
}

function syncArticleTags(articleId: number, tagNames: string[]) {
  db.prepare('DELETE FROM article_tags WHERE article_id = ?').run(articleId)
  const insertTag = db.prepare('INSERT OR IGNORE INTO tags (name, slug) VALUES (?, ?)')
  const findTag = db.prepare('SELECT id FROM tags WHERE slug = ?')
  const linkTag = db.prepare('INSERT OR IGNORE INTO article_tags (article_id, tag_id) VALUES (?, ?)')

  for (const raw of tagNames) {
    const cleanName = raw.trim()
    const tagSlug = slugify(cleanName)
    if (!cleanName || !tagSlug) continue
    insertTag.run(cleanName, tagSlug)
    const row = findTag.get(tagSlug) as { id: number } | undefined
    if (row) linkTag.run(articleId, row.id)
  }
}

router.get('/articles', (req, res) => {
  const status = String(req.query.status ?? 'all').trim()
  const search = String(req.query.search ?? '').trim()
  const category = String(req.query.category ?? '').trim()

  const conditions: string[] = ['1=1']
  const params: Array<string | number> = []

  if (status && status !== 'all') {
    conditions.push('a.status = ?')
    params.push(status)
  }
  if (search) {
    conditions.push('(a.title LIKE ? OR a.excerpt LIKE ? OR a.author_name LIKE ?)')
    const like = `%${search}%`
    params.push(like, like, like)
  }
  if (category && category !== 'all') {
    conditions.push('c.slug = ?')
    params.push(category)
  }

  const rows = db
    .prepare(
      `${ARTICLE_SELECT_SQL}
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.updated_at DESC, a.id DESC`,
    )
    .all(...params) as unknown as ArticleRow[]

  res.json({ articles: attachTags(rows) })
})

router.get('/articles/:id', (req, res) => {
  const id = Number(req.params.id)
  const row = db
    .prepare(
      `${ARTICLE_SELECT_SQL}
       WHERE a.id = ?`,
    )
    .get(id) as unknown as ArticleRow | undefined

  if (!row) {
    res.status(404).json({ error: 'Article not found' })
    return
  }

  const revisions = db
    .prepare('SELECT id, title, status, edited_by, created_at FROM article_revisions WHERE article_id = ? ORDER BY id DESC LIMIT 15')
    .all(id)

  res.json({ article: attachTags([row])[0], revisions })
})

router.post('/articles', (req: AuthedRequest, res) => {
  const parsed = articleInputSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid article payload' })
    return
  }

  const data = parsed.data
  const cleanHtml = sanitizeRichText(data.content_html)
  const slug = ensureUniqueSlug(data.slug || data.title)
  const wordCount = countWords(cleanHtml)
  const readTime = estimateReadingTimeMinutes(cleanHtml)
  const resolvedAuthor = resolveArticleAuthor(data.author_id, data.author_name, data.author_role, data.author_avatar)
  const safeFeaturedUrl = sanitizeAssetOrCanonicalUrl(data.featured_image_url)
  const safeAuthorAvatar = sanitizeAssetOrCanonicalUrl(resolvedAuthor.author_avatar)
  const safeCanonicalUrl = sanitizeAssetOrCanonicalUrl(data.canonical_url)
  const safeGallery = data.gallery.map((g) => ({ ...g, url: sanitizeAssetOrCanonicalUrl(g.url) })).filter((g) => Boolean(g.url))
  const publishedAt =
    data.status === 'published' ? data.published_at || new Date().toISOString() : data.published_at || null

  if (data.featured) {
    db.prepare('UPDATE articles SET featured = 0').run()
  }

  const result = db
    .prepare(
      `INSERT INTO articles (
        title, slug, excerpt, content_html, status, featured,
        featured_image_url, featured_image_alt, featured_image_caption, featured_image_position, gallery_json,
        category_id, author_id, author_name, author_role, author_avatar, word_count, reading_time_minutes,
        seo_title, seo_description, canonical_url, focus_keyword, secondary_keywords, og_title, og_description,
        published_at, scheduled_for
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      data.title,
      slug,
      data.excerpt,
      cleanHtml,
      data.status,
      data.featured ? 1 : 0,
      safeFeaturedUrl,
      data.featured_image_alt,
      data.featured_image_caption,
      data.featured_image_position,
      JSON.stringify(safeGallery),
      data.category_id,
      resolvedAuthor.author_id,
      resolvedAuthor.author_name,
      resolvedAuthor.author_role,
      safeAuthorAvatar,
      wordCount,
      readTime,
      data.seo_title || data.title,
      data.seo_description || data.excerpt,
      safeCanonicalUrl,
      data.focus_keyword,
      data.secondary_keywords,
      data.og_title,
      data.og_description,
      publishedAt,
      data.scheduled_for || null,
    )

  const articleId = Number(result.lastInsertRowid)
  syncArticleTags(articleId, data.tags)

  db.prepare(
    'INSERT INTO article_revisions (article_id, title, content_html, status, edited_by) VALUES (?, ?, ?, ?, ?)',
  ).run(articleId, data.title, cleanHtml, data.status, req.user?.email ?? 'admin')

  const created = db
    .prepare(`${ARTICLE_SELECT_SQL} WHERE a.id = ?`)
    .get(articleId) as unknown as ArticleRow

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'article_create',
    resourceType: 'article',
    resourceId: articleId,
    details: `${data.status}: ${data.title}`,
  })
  res.status(201).json({ article: attachTags([created])[0] })
})

router.put('/articles/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const existing = db.prepare('SELECT id, published_at FROM articles WHERE id = ?').get(id) as
    | { id: number; published_at: string | null }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Article not found' })
    return
  }

  const parsed = articleInputSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid article payload' })
    return
  }

  const data = parsed.data
  const cleanHtml = sanitizeRichText(data.content_html)
  const slug = ensureUniqueSlug(data.slug || data.title, id)
  const wordCount = countWords(cleanHtml)
  const readTime = estimateReadingTimeMinutes(cleanHtml)
  const resolvedAuthor = resolveArticleAuthor(data.author_id, data.author_name, data.author_role, data.author_avatar)
  const safeFeaturedUrl = sanitizeAssetOrCanonicalUrl(data.featured_image_url)
  const safeAuthorAvatar = sanitizeAssetOrCanonicalUrl(resolvedAuthor.author_avatar)
  const safeCanonicalUrl = sanitizeAssetOrCanonicalUrl(data.canonical_url)
  const safeGallery = data.gallery.map((g) => ({ ...g, url: sanitizeAssetOrCanonicalUrl(g.url) })).filter((g) => Boolean(g.url))
  const publishedAt =
    data.status === 'published'
      ? data.published_at || existing.published_at || new Date().toISOString()
      : data.published_at || existing.published_at

  if (data.featured) {
    db.prepare('UPDATE articles SET featured = 0 WHERE id != ?').run(id)
  }

  db.prepare(
    `UPDATE articles SET
      title = ?, slug = ?, excerpt = ?, content_html = ?, status = ?, featured = ?,
      featured_image_url = ?, featured_image_alt = ?, featured_image_caption = ?, featured_image_position = ?, gallery_json = ?,
      category_id = ?, author_id = ?, author_name = ?, author_role = ?, author_avatar = ?, word_count = ?, reading_time_minutes = ?,
      seo_title = ?, seo_description = ?, canonical_url = ?, focus_keyword = ?, secondary_keywords = ?,
      og_title = ?, og_description = ?, published_at = ?, scheduled_for = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    data.title,
    slug,
    data.excerpt,
    cleanHtml,
    data.status,
    data.featured ? 1 : 0,
    safeFeaturedUrl,
    data.featured_image_alt,
    data.featured_image_caption,
    data.featured_image_position,
    JSON.stringify(safeGallery),
    data.category_id,
    resolvedAuthor.author_id,
    resolvedAuthor.author_name,
    resolvedAuthor.author_role,
    safeAuthorAvatar,
    wordCount,
    readTime,
    data.seo_title || data.title,
    data.seo_description || data.excerpt,
    safeCanonicalUrl,
    data.focus_keyword,
    data.secondary_keywords,
    data.og_title,
    data.og_description,
    publishedAt,
    data.scheduled_for || null,
    id,
  )

  syncArticleTags(id, data.tags)

  db.prepare(
    'INSERT INTO article_revisions (article_id, title, content_html, status, edited_by) VALUES (?, ?, ?, ?, ?)',
  ).run(id, data.title, cleanHtml, data.status, req.user?.email ?? 'admin')

  const updated = db
    .prepare(`${ARTICLE_SELECT_SQL} WHERE a.id = ?`)
    .get(id) as unknown as ArticleRow

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'article_update',
    resourceType: 'article',
    resourceId: id,
    details: `${updated.status}: ${updated.title}`,
  })
  res.json({ article: attachTags([updated])[0] })
})

router.patch('/articles/:id/status', (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const parsed = z.object({ status: z.enum(['draft', 'published', 'scheduled', 'unpublished']) }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status' })
    return
  }

  const existing = db.prepare('SELECT id, published_at FROM articles WHERE id = ?').get(id) as
    | { id: number; published_at: string | null }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Article not found' })
    return
  }

  const publishedAt =
    parsed.data.status === 'published' && !existing.published_at ? new Date().toISOString() : existing.published_at

  db.prepare(`UPDATE articles SET status = ?, published_at = ?, updated_at = datetime('now') WHERE id = ?`).run(
    parsed.data.status,
    publishedAt,
    id,
  )

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'article_status_change',
    resourceType: 'article',
    resourceId: id,
    details: `Status -> ${parsed.data.status}`,
  })
  res.json({ ok: true, status: parsed.data.status, published_at: publishedAt })
})

router.delete('/articles/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const info = db.prepare('DELETE FROM articles WHERE id = ?').run(id)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Article not found' })
    return
  }
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'article_delete',
    resourceType: 'article',
    resourceId: id,
  })
  res.json({ ok: true })
})

// Authors
const authorInputSchema = z.object({
  name: z.string().trim().min(2, 'Enter the author full name').max(120),
  designation: z.string().trim().max(160).optional().default(''),
  avatar_url: z.string().trim().max(500).optional().default(''),
  biography: z.string().trim().max(2500).optional().default(''),
  expertise: z.string().trim().max(500).optional().default(''),
  background: z.string().trim().max(1500).optional().default(''),
  linkedin_url: z.string().trim().max(500).optional().default(''),
  website_url: z.string().trim().max(500).optional().default(''),
  is_leadership: z.boolean().optional().default(false),
  display_order: z.number().int().min(1).max(999).optional().default(100),
  is_visible: z.boolean().optional().default(true),
})

function ensureUniqueAuthorSlug(name: string, excludeId?: number): string {
  const base = slugify(name) || `author-${Date.now()}`
  let candidate = base
  let counter = 2
  while (true) {
    const existing = db
      .prepare('SELECT id FROM authors WHERE slug = ? AND id != ?')
      .get(candidate, excludeId ?? -1) as { id: number } | undefined
    if (!existing) return candidate
    candidate = `${base}-${counter}`
    counter += 1
  }
}

router.get('/authors', (_req, res) => {
  const authors = db.prepare('SELECT * FROM authors ORDER BY display_order ASC, id ASC').all() as unknown as AuthorRecord[]
  const articles = db
    .prepare('SELECT id, author_id, title, slug, status FROM articles WHERE author_id IS NOT NULL ORDER BY updated_at DESC')
    .all() as Array<{ id: number; author_id: number; title: string; slug: string; status: string }>

  const byAuthor = new Map<number, Array<{ id: number; title: string; slug: string; status: string }>>()
  for (const a of articles) {
    const list = byAuthor.get(a.author_id) ?? []
    list.push({ id: a.id, title: a.title, slug: a.slug, status: a.status })
    byAuthor.set(a.author_id, list)
  }

  res.json({
    authors: authors.map((au) => ({
      ...au,
      articles: byAuthor.get(au.id) ?? [],
    })),
  })
})

router.post('/authors', (req: AuthedRequest, res) => {
  const parsed = authorInputSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid author details' })
    return
  }
  const d = parsed.data
  const slug = ensureUniqueAuthorSlug(d.name)
  const safeAvatar = sanitizeAssetOrCanonicalUrl(d.avatar_url)
  try {
    const result = db
      .prepare(
        `INSERT INTO authors (name, slug, designation, avatar_url, biography, expertise, background, linkedin_url, website_url, is_leadership, display_order, is_visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        d.name,
        slug,
        d.designation,
        safeAvatar,
        d.biography,
        d.expertise,
        d.background,
        sanitizeOptionalUrl(d.linkedin_url),
        sanitizeOptionalUrl(d.website_url),
        d.is_leadership ? 1 : 0,
        d.display_order,
        d.is_visible ? 1 : 0,
      )
    const authorId = Number(result.lastInsertRowid)
    const author = db.prepare('SELECT * FROM authors WHERE id = ?').get(authorId)
    recordAdminAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'author_create',
      resourceType: 'author',
      resourceId: authorId,
      details: d.name,
    })
    res.status(201).json({ author })
  } catch {
    res.status(409).json({ error: 'An author with that name already exists.' })
  }
})

router.put('/authors/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const existing = db.prepare('SELECT * FROM authors WHERE id = ?').get(id) as AuthorRecord | undefined
  if (!existing) {
    res.status(404).json({ error: 'Author not found' })
    return
  }
  const parsed = authorInputSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid author details' })
    return
  }
  const d = parsed.data
  const slug = ensureUniqueAuthorSlug(d.name, id)
  const safeAvatar = sanitizeAssetOrCanonicalUrl(d.avatar_url)
  try {
    db.prepare(
      `UPDATE authors SET
         name = ?, slug = ?, designation = ?, avatar_url = ?, biography = ?,
         expertise = ?, background = ?, linkedin_url = ?, website_url = ?,
         is_leadership = ?, display_order = ?, is_visible = ?,
         updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      d.name,
      slug,
      d.designation,
      safeAvatar,
      d.biography,
      d.expertise,
      d.background,
      sanitizeOptionalUrl(d.linkedin_url),
      sanitizeOptionalUrl(d.website_url),
      d.is_leadership ? 1 : 0,
      d.display_order,
      d.is_visible ? 1 : 0,
      id,
    )
    // Sync linked articles so updated designation/avatar/name propagate consistently
    db.prepare(
      `UPDATE articles SET author_name = ?, author_role = ?, author_avatar = ? WHERE author_id = ?`,
    ).run(d.name, d.designation, safeAvatar, id)

    const updated = db.prepare('SELECT * FROM authors WHERE id = ?').get(id)
    recordAdminAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'author_update',
      resourceType: 'author',
      resourceId: id,
      details: d.name,
    })
    res.json({ author: updated })
  } catch {
    res.status(409).json({ error: 'An author with that name already exists.' })
  }
})

router.delete('/authors/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const info = db.prepare('DELETE FROM authors WHERE id = ?').run(id)
  if (info.changes === 0) {
    res.status(404).json({ error: 'Author not found' })
    return
  }
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'author_delete',
    resourceType: 'author',
    resourceId: id,
  })
  res.json({ ok: true })
})

// Categories
router.post('/categories', (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(80),
      description: z.string().trim().max(240).optional().default(''),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid category name' })
    return
  }
  const slug = slugify(parsed.data.name)
  if (!slug) {
    res.status(400).json({ error: 'Invalid category slug' })
    return
  }
  try {
    const result = db
      .prepare('INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)')
      .run(parsed.data.name, slug, parsed.data.description)
    const id = Number(result.lastInsertRowid)
    recordAdminAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'category_create',
      resourceType: 'category',
      resourceId: id,
      details: parsed.data.name,
    })
    res.status(201).json({
      category: {
        id,
        name: parsed.data.name,
        slug,
        description: parsed.data.description,
      },
    })
  } catch {
    res.status(409).json({ error: 'Category already exists' })
  }
})

router.delete('/categories/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  db.prepare('DELETE FROM categories WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'category_delete',
    resourceType: 'category',
    resourceId: id,
  })
  res.json({ ok: true })
})

// Media Library & Uploads
router.get('/media', (_req, res) => {
  const items = db.prepare('SELECT * FROM media ORDER BY id DESC LIMIT 100').all()
  res.json({ media: items })
})

router.post('/media', (req: AuthedRequest, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Image upload failed' })
      return
    }
    const file = req.file
    if (!file) {
      res.status(400).json({ error: 'No image file provided' })
      return
    }
    if (!verifyImageMagicBytes(file.buffer, file.mimetype)) {
      res.status(400).json({ error: 'File contents do not match a supported image format' })
      return
    }

    const ext = ALLOWED_MIME.get(file.mimetype) ?? '.jpg'
    const filename = `${crypto.randomUUID()}${ext}`
    const targetPath = path.join(serverConfig.uploadDir, filename)
    fs.writeFileSync(targetPath, file.buffer)

    const url = `/uploads/${filename}`
    const altText = String(req.body?.alt_text ?? '').trim().slice(0, 240)
    const caption = String(req.body?.caption ?? '').trim().slice(0, 300)

    const result = db
      .prepare(
        `INSERT INTO media (filename, original_name, mime_type, size_bytes, url, alt_text, caption, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        filename,
        file.originalname.slice(0, 180),
        file.mimetype,
        file.size,
        url,
        altText,
        caption,
        req.user?.email ?? 'admin',
      )

    const item = db.prepare('SELECT * FROM media WHERE id = ?').get(Number(result.lastInsertRowid))
    recordAdminAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'media_upload',
      resourceType: 'media',
      resourceId: Number(result.lastInsertRowid),
      details: file.originalname.slice(0, 120),
    })
    res.status(201).json({ media: item })
  })
})

router.delete('/media/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  const item = db.prepare('SELECT filename FROM media WHERE id = ?').get(id) as { filename: string } | undefined
  if (!item) {
    res.status(404).json({ error: 'Media item not found' })
    return
  }
  const filePath = path.join(serverConfig.uploadDir, path.basename(item.filename))
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
  db.prepare('DELETE FROM media WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'media_delete',
    resourceType: 'media',
    resourceId: id,
    details: item.filename,
  })
  res.json({ ok: true })
})

router.get('/enquiries', requireRole('admin'), (_req, res) => {
  const enquiries = db
    .prepare(
      'SELECT id, reference_code, name, email, company, company_website, industry, service, budget, timeline, preferred_contact, contact_number, description, source_page, source_context, email_delivery_status, delivered_at, created_at FROM enquiries ORDER BY id DESC LIMIT 100',
    )
    .all()
  res.json({ enquiries })
})

router.get('/email-logs', requireRole('admin'), (_req, res) => {
  const logs = db
    .prepare(
      'SELECT id, submission_type, submission_id, recipient_type, subject, provider, status, message_id, error_message, created_at FROM email_delivery_logs ORDER BY id DESC LIMIT 100',
    )
    .all()
  res.json({ logs })
})

const opportunitySchema = z.object({
  title: z.string().trim().min(2).max(140),
  slug: z.string().trim().max(160).optional(),
  department: z.string().trim().min(2).max(100),
  employmentType: z.string().trim().min(2).max(60).optional().default('Full-time'),
  location: z.string().trim().min(2).max(120).optional().default('Remote · Sri Lanka / Global'),
  experienceLevel: z.string().trim().min(2).max(80).optional().default('Mid to Senior'),
  summary: z.string().trim().min(10).max(2000),
  responsibilities: z.array(z.string().trim().min(2).max(300)).max(15).optional().default([]),
  requirements: z.array(z.string().trim().min(2).max(300)).max(15).optional().default([]),
  status: z.enum(['draft', 'open', 'closed']).optional().default('draft'),
  displayOrder: z.number().int().min(0).max(9999).optional().default(100),
})

router.get('/careers/opportunities', requireRole('admin'), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, title, slug, department, employment_type, location, experience_level, summary, responsibilities_json, requirements_json, status, display_order, created_at, updated_at
       FROM career_opportunities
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
    status: 'draft' | 'open' | 'closed'
    display_order: number
    created_at: string
    updated_at: string
  }>

  const opportunities = rows.map((row) => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    department: row.department,
    employmentType: row.employment_type,
    location: row.location,
    experienceLevel: row.experience_level,
    summary: row.summary,
    responsibilities: (() => {
      try {
        return JSON.parse(row.responsibilities_json || '[]')
      } catch {
        return []
      }
    })(),
    requirements: (() => {
      try {
        return JSON.parse(row.requirements_json || '[]')
      } catch {
        return []
      }
    })(),
    status: row.status,
    displayOrder: row.display_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }))
  res.json({ opportunities })
})

router.post('/careers/opportunities', requireRole('admin'), (req: AuthedRequest, res) => {
  const parsed = opportunitySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid opportunity payload.' })
    return
  }
  const d = parsed.data
  const baseSlug = slugify(d.slug || d.title) || `role-${Date.now()}`
  let uniqueSlug = baseSlug
  let counter = 2
  while (db.prepare('SELECT id FROM career_opportunities WHERE slug = ?').get(uniqueSlug)) {
    uniqueSlug = `${baseSlug}-${counter++}`
  }

  const result = db
    .prepare(
      `INSERT INTO career_opportunities (title, slug, department, employment_type, location, experience_level, summary, responsibilities_json, requirements_json, status, display_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      d.title,
      uniqueSlug,
      d.department,
      d.employmentType,
      d.location,
      d.experienceLevel,
      d.summary,
      JSON.stringify(d.responsibilities),
      JSON.stringify(d.requirements),
      d.status,
      d.displayOrder,
    )

  const id = Number(result.lastInsertRowid)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'career_opportunity_create',
    resourceType: 'career_opportunity',
    resourceId: id,
    details: `${d.title} (${d.status})`,
  })
  res.status(201).json({ id, slug: uniqueSlug })
})

router.put('/careers/opportunities/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid opportunity ID' })
    return
  }
  const existing = db.prepare('SELECT id, slug FROM career_opportunities WHERE id = ?').get(id) as
    | { id: number; slug: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Opportunity not found' })
    return
  }
  const parsed = opportunitySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid opportunity payload.' })
    return
  }
  const d = parsed.data
  db.prepare(
    `UPDATE career_opportunities
     SET title = ?, department = ?, employment_type = ?, location = ?, experience_level = ?, summary = ?, responsibilities_json = ?, requirements_json = ?, status = ?, display_order = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    d.title,
    d.department,
    d.employmentType,
    d.location,
    d.experienceLevel,
    d.summary,
    JSON.stringify(d.responsibilities),
    JSON.stringify(d.requirements),
    d.status,
    d.displayOrder,
    id,
  )
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'career_opportunity_update',
    resourceType: 'career_opportunity',
    resourceId: id,
    details: `${d.title} (${d.status})`,
  })
  res.json({ ok: true })
})

router.delete('/careers/opportunities/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid opportunity ID' })
    return
  }
  const existing = db.prepare('SELECT id, title FROM career_opportunities WHERE id = ?').get(id) as
    | { id: number; title: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Opportunity not found' })
    return
  }
  db.prepare('DELETE FROM career_opportunities WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'career_opportunity_delete',
    resourceType: 'career_opportunity',
    resourceId: id,
    details: existing.title,
  })
  res.json({ ok: true })
})

router.get('/careers/applications', requireRole('admin'), (_req, res) => {
  const applications = db
    .prepare(
      `SELECT id, reference_code, opportunity_id, full_name, email, phone, area_of_interest, experience_level, linkedin_url, cv_original_name, cv_mime_type, cv_size_bytes, cover_letter, status, internal_notes, email_delivery_status, source_page, created_at, updated_at
       FROM career_applications
       ORDER BY id DESC LIMIT 150`,
    )
    .all()
  res.json({ applications })
})

router.get('/careers/applications/:id/cv', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid application ID' })
    return
  }
  const row = db
    .prepare('SELECT cv_file_path, cv_original_name, cv_mime_type FROM career_applications WHERE id = ?')
    .get(id) as { cv_file_path: string; cv_original_name: string; cv_mime_type: string } | undefined
  if (!row || !row.cv_file_path) {
    res.status(404).json({ error: 'CV file not found' })
    return
  }
  const safeBasename = path.basename(row.cv_file_path)
  const fullPath = path.join(serverConfig.cvUploadDir, safeBasename)
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'CV file missing from storage' })
    return
  }
  res.setHeader('Content-Type', row.cv_mime_type || 'application/octet-stream')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${(row.cv_original_name || 'resume.pdf').replace(/"/g, '')}"`,
  )
  res.sendFile(fullPath)
})

router.put('/careers/applications/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid application ID' })
    return
  }
  const parsed = z
    .object({
      status: z.enum(['new', 'reviewing', 'shortlisted', 'archived', 'rejected']),
      internalNotes: z.string().trim().max(2000).optional().default(''),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid application status payload.' })
    return
  }
  const existing = db.prepare('SELECT id, reference_code FROM career_applications WHERE id = ?').get(id) as
    | { id: number; reference_code: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Application not found' })
    return
  }
  db.prepare(
    `UPDATE career_applications SET status = ?, internal_notes = ?, updated_at = datetime('now') WHERE id = ?`,
  ).run(parsed.data.status, parsed.data.internalNotes, id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'career_application_update',
    resourceType: 'career_application',
    resourceId: id,
    details: `${existing.reference_code} -> ${parsed.data.status}`,
  })
  res.json({ ok: true })
})

router.delete('/careers/applications/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid application ID' })
    return
  }
  const existing = db
    .prepare('SELECT id, reference_code, cv_file_path FROM career_applications WHERE id = ?')
    .get(id) as { id: number; reference_code: string; cv_file_path: string } | undefined
  if (!existing) {
    res.status(404).json({ error: 'Application not found' })
    return
  }
  if (existing.cv_file_path) {
    const fullPath = path.join(serverConfig.cvUploadDir, path.basename(existing.cv_file_path))
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath)
    }
  }
  db.prepare('DELETE FROM career_applications WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'career_application_delete',
    resourceType: 'career_application',
    resourceId: id,
    details: existing.reference_code,
  })
  res.json({ ok: true })
})

router.get('/careers/collaborations', requireRole('admin'), (_req, res) => {
  const collaborations = db
    .prepare(
      `SELECT id, reference_code, contact_name, organisation, business_email, category, website_or_profile, proposal, status, internal_notes, email_delivery_status, source_page, created_at, updated_at
       FROM collaboration_enquiries
       ORDER BY id DESC LIMIT 150`,
    )
    .all()
  res.json({ collaborations })
})

router.put('/careers/collaborations/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid collaboration ID' })
    return
  }
  const parsed = z
    .object({
      status: z.enum(['new', 'reviewing', 'active', 'archived']),
      internalNotes: z.string().trim().max(2000).optional().default(''),
    })
    .safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid collaboration status payload.' })
    return
  }
  const existing = db.prepare('SELECT id, reference_code FROM collaboration_enquiries WHERE id = ?').get(id) as
    | { id: number; reference_code: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Collaboration enquiry not found' })
    return
  }
  db.prepare(
    `UPDATE collaboration_enquiries SET status = ?, internal_notes = ?, updated_at = datetime('now') WHERE id = ?`,
  ).run(parsed.data.status, parsed.data.internalNotes, id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'collaboration_update',
    resourceType: 'collaboration_enquiry',
    resourceId: id,
    details: `${existing.reference_code} -> ${parsed.data.status}`,
  })
  res.json({ ok: true })
})

router.delete('/careers/collaborations/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid collaboration ID' })
    return
  }
  const existing = db.prepare('SELECT id, reference_code FROM collaboration_enquiries WHERE id = ?').get(id) as
    | { id: number; reference_code: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Collaboration enquiry not found' })
    return
  }
  db.prepare('DELETE FROM collaboration_enquiries WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'collaboration_delete',
    resourceType: 'collaboration_enquiry',
    resourceId: id,
    details: existing.reference_code,
  })
  res.json({ ok: true })
})

router.delete('/enquiries/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid enquiry ID' })
    return
  }
  const existing = db.prepare('SELECT id, email FROM enquiries WHERE id = ?').get(id) as
    | { id: number; email: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Enquiry not found' })
    return
  }
  db.prepare('DELETE FROM enquiries WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'enquiry_delete',
    resourceType: 'enquiry',
    resourceId: id,
    details: existing.email,
  })
  res.json({ ok: true })
})

router.get('/privacy-requests', requireRole('admin'), (_req, res) => {
  const privacyRequests = db
    .prepare(
      'SELECT id, request_type, name, email, company, jurisdiction, details, status, created_at FROM privacy_requests ORDER BY id DESC LIMIT 100',
    )
    .all()
  res.json({ privacyRequests })
})

const updatePrivacyRequestSchema = z.object({
  status: z.enum(['open', 'in_review', 'completed', 'declined']),
})

router.patch('/privacy-requests/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid privacy request ID' })
    return
  }
  const parsed = updatePrivacyRequestSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid privacy request status' })
    return
  }
  const existing = db.prepare('SELECT id FROM privacy_requests WHERE id = ?').get(id)
  if (!existing) {
    res.status(404).json({ error: 'Privacy request not found' })
    return
  }
  db.prepare('UPDATE privacy_requests SET status = ? WHERE id = ?').run(parsed.data.status, id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'privacy_request_status_update',
    resourceType: 'privacy_request',
    resourceId: id,
    details: `status=${parsed.data.status}`,
  })
  res.json({ ok: true, id, status: parsed.data.status })
})

router.delete('/privacy-requests/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid privacy request ID' })
    return
  }
  const existing = db.prepare('SELECT id, request_type FROM privacy_requests WHERE id = ?').get(id) as
    | { id: number; request_type: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Privacy request not found' })
    return
  }
  db.prepare('DELETE FROM privacy_requests WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'privacy_request_delete',
    resourceType: 'privacy_request',
    resourceId: id,
    details: existing.request_type,
  })
  res.json({ ok: true })
})

router.get('/analytics', requireRole('admin'), (req, res) => {
  const data = buildAnalyticsWorkspaceData({
    range: String(req.query.range ?? '30d'),
    path: String(req.query.path ?? ''),
    capability: String(req.query.capability ?? ''),
    device: String(req.query.device ?? ''),
    country: String(req.query.country ?? ''),
    channel: String(req.query.channel ?? ''),
  })
  res.json(data)
})

router.get('/analytics/replays/:sessionId', requireRole('admin'), (req, res) => {
  const sessionId = String(req.params.sessionId ?? '').trim()
  const session = db
    .prepare(
      `SELECT session_id as sessionId, entry_path as entryPath, exit_path as exitPath,
              page_count as pageCount, engaged_ms as engagedMs, max_scroll_pct as maxScrollPct,
              converted, abandoned_enquiry as abandonedEnquiry,
              country_code as country, region, city, geo_source as geoSource,
              device_type as deviceType, browser, browser_version as browserVersion,
              os, os_version as osVersion, screen_res as screenRes, viewport_res as viewportRes,
              language, channel, referrer_domain as referrerDomain, started_at as startedAt, last_seen_at as lastSeenAt
       FROM analytics_sessions WHERE session_id = ?`,
    )
    .get(sessionId) as Record<string, unknown> | undefined

  if (!session) {
    res.status(404).json({ error: 'Session recording not found' })
    return
  }

  const replayRow = db
    .prepare('SELECT frames_json, frame_count FROM analytics_replays WHERE session_id = ?')
    .get(sessionId) as { frames_json: string; frame_count: number } | undefined

  let frames: unknown[] = []
  if (replayRow?.frames_json) {
    try {
      const parsed = JSON.parse(replayRow.frames_json)
      if (Array.isArray(parsed)) frames = parsed
    } catch {
      frames = []
    }
  }

  res.json({ session, frames })
})

router.patch('/analytics/settings', requireRole('admin'), (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      sessionReplayEnabled: z.boolean().optional(),
      collectHeatmaps: z.boolean().optional(),
      retentionDays: z.number().int().min(7).max(730).optional(),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid analytics settings payload' })
    return
  }

  const current = getAnalyticsSettings()
  const nextReplay = parsed.data.sessionReplayEnabled ?? current.sessionReplayEnabled
  const nextHeatmaps = parsed.data.collectHeatmaps ?? current.collectHeatmaps
  const nextRetention = parsed.data.retentionDays ?? current.retentionDays

  db.prepare(
    `UPDATE analytics_settings SET
       session_replay_enabled = ?,
       collect_heatmaps = ?,
       retention_days = ?,
       updated_by = ?,
       updated_at = datetime('now')
     WHERE id = 1`,
  ).run(nextReplay ? 1 : 0, nextHeatmaps ? 1 : 0, nextRetention, req.user?.email ?? 'admin')

  const pruned = pruneExpiredAnalytics(nextRetention)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'analytics_settings_update',
    resourceType: 'analytics_settings',
    resourceId: 1,
    details: `replay=${nextReplay}, heatmaps=${nextHeatmaps}, retention=${nextRetention}d, pruned=${pruned}`,
  })

  res.json({ settings: getAnalyticsSettings(), prunedRecords: pruned })
})

router.post('/analytics/purge', requireRole('admin'), (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      scope: z.enum(['expired', 'all', 'replays']).default('expired'),
    })
    .safeParse(req.body)

  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid purge request' })
    return
  }

  let deleted = 0
  if (parsed.data.scope === 'all') {
    const r1 = db.prepare('DELETE FROM analytics_replays').run()
    const r2 = db.prepare('DELETE FROM analytics_heatmaps').run()
    const r3 = db.prepare('DELETE FROM analytics_events').run()
    const r4 = db.prepare('DELETE FROM analytics_sessions').run()
    deleted = Number(r1.changes || 0) + Number(r2.changes || 0) + Number(r3.changes || 0) + Number(r4.changes || 0)
  } else if (parsed.data.scope === 'replays') {
    const r1 = db.prepare('DELETE FROM analytics_replays').run()
    deleted = Number(r1.changes || 0)
  } else {
    deleted = pruneExpiredAnalytics(getAnalyticsSettings().retentionDays)
  }

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'analytics_purge',
    resourceType: 'analytics',
    details: `scope=${parsed.data.scope}, deleted=${deleted}`,
  })
  res.json({ ok: true, deletedRecords: deleted })
})

router.get('/audit-logs', requireRole('admin'), (_req, res) => {
  const logs = db
    .prepare(
      `SELECT id, user_id, user_email, action, resource_type, resource_id, details, created_at
       FROM admin_audit_logs
       ORDER BY id DESC
       LIMIT 150`,
    )
    .all()
  res.json({ logs })
})

const aiVisibilityCheckSchema = z.object({
  platform: z.enum([
    'ChatGPT Search',
    'Google Gemini',
    'Google AI Overviews',
    'Perplexity',
    'Microsoft Copilot',
    'Claude',
    'Other',
  ]),
  question: z.string().trim().min(5).max(320),
  checkedAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  mentioned: z.boolean().default(false),
  websiteCited: z.boolean().default(false),
  competitors: z.string().trim().max(300).optional().default(''),
  descriptionAccuracy: z
    .enum(['accurate', 'partial', 'outdated', 'not_mentioned', 'not_applicable'])
    .default('not_applicable'),
  sourceUrls: z.string().trim().max(600).optional().default(''),
  notes: z.string().trim().max(800).optional().default(''),
})

const searchMetricRowSchema = z.object({
  snapshotDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  query: z.string().trim().min(1).max(240),
  queryType: z.enum(['branded', 'non_branded']).default('non_branded'),
  pagePath: z.string().trim().min(1).max(240).default('/'),
  impressions: z.number().int().min(0).max(10_000_000),
  clicks: z.number().int().min(0).max(10_000_000),
  avgPosition: z.number().min(0).max(1000).default(0),
  source: z.enum(['gsc_manual', 'gsc_csv', 'bing_manual', 'bing_csv']).default('gsc_manual'),
})

router.get('/ai-visibility', requireRole('admin'), (req, res) => {
  const rawDays = Number(req.query.days ?? 30)
  const days = Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 365 ? Math.round(rawDays) : 30
  res.json(buildAiVisibilityData(days))
})

router.post('/ai-visibility/checks', requireRole('admin'), (req: AuthedRequest, res) => {
  const parsed = aiVisibilityCheckSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid AI visibility check observation', issues: parsed.error.issues })
    return
  }

  const d = parsed.data
  const checkedAt = d.checkedAt || new Date().toISOString().slice(0, 10)
  const result = db
    .prepare(
      `INSERT INTO ai_visibility_checks (
         platform, question, checked_at, mentioned, website_cited,
         competitors, description_accuracy, source_urls, notes, recorded_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      d.platform,
      d.question,
      checkedAt,
      d.mentioned ? 1 : 0,
      d.websiteCited ? 1 : 0,
      d.competitors,
      d.descriptionAccuracy,
      d.sourceUrls,
      d.notes,
      req.user?.email ?? 'admin',
    )

  const checkId = Number(result.lastInsertRowid)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'ai_visibility_check_create',
    resourceType: 'ai_visibility_check',
    resourceId: checkId,
    details: `platform=${d.platform}, mentioned=${d.mentioned}, cited=${d.websiteCited}`,
  })

  res.status(201).json({ id: checkId, ok: true })
})

router.delete('/ai-visibility/checks/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid check id' })
    return
  }

  const result = db.prepare('DELETE FROM ai_visibility_checks WHERE id = ?').run(id)
  if (!result.changes) {
    res.status(404).json({ error: 'Observation record not found' })
    return
  }

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'ai_visibility_check_delete',
    resourceType: 'ai_visibility_check',
    resourceId: id,
    details: 'Removed sampled AI visibility check',
  })

  res.json({ ok: true })
})

router.post('/ai-visibility/search-metrics', requireRole('admin'), (req: AuthedRequest, res) => {
  const bodyObj = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>
  const rawRows = Array.isArray(bodyObj.rows) ? bodyObj.rows : [req.body]
  const parsed = z.array(searchMetricRowSchema).min(1).max(200).safeParse(rawRows)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid Search Console metric payload', issues: parsed.error.issues })
    return
  }

  const today = new Date().toISOString().slice(0, 10)
  const insertStmt = db.prepare(
    `INSERT INTO search_console_metrics (
       snapshot_date, query, query_type, page_path, impressions, clicks, avg_position, source
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )

  db.exec('BEGIN')
  let inserted = 0
  try {
    for (const r of parsed.data) {
      insertStmt.run(
        r.snapshotDate || today,
        r.query,
        r.queryType,
        r.pagePath.startsWith('/') ? r.pagePath : `/${r.pagePath}`,
        r.impressions,
        r.clicks,
        Math.round(r.avgPosition * 10) / 10,
        r.source,
      )
      inserted += 1
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'search_metrics_import',
    resourceType: 'search_console_metrics',
    details: `rows=${inserted}`,
  })

  res.status(201).json({ ok: true, inserted })
})

function buildPublicCanonicalUrlList(origin: string): string[] {
  const cleanOrigin = origin.replace(/\/+$/, '')
  const nowIso = new Date().toISOString()
  const authors = db.prepare('SELECT slug, is_leadership FROM authors ORDER BY id ASC').all() as Array<{
    slug: string
    is_leadership: number
  }>
  const articles = db
    .prepare(
      `SELECT slug FROM articles
       WHERE status = 'published' OR (status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= ?)
       ORDER BY COALESCE(published_at, created_at) DESC`,
    )
    .all(nowIso) as Array<{ slug: string }>

  return [
    `${cleanOrigin}/`,
    `${cleanOrigin}/insights`,
    `${cleanOrigin}/authors`,
    `${cleanOrigin}/careers`,
    ...authors.map((a) => `${cleanOrigin}/${a.is_leadership ? 'leadership' : 'authors'}/${encodeURIComponent(a.slug)}`),
    ...[
      'ai-systems',
      'software-engineering',
      'data-analytics',
      'cybersecurity',
      'cloud-devops',
      'digital-growth',
      'design-consulting',
    ].map((s) => `${cleanOrigin}/services/${s}`),
    ...articles.map((a) => `${cleanOrigin}/insights/${encodeURIComponent(a.slug)}`),
    `${cleanOrigin}/careers`,
  ]
}

router.get('/ai-visibility/indexing-status', requireRole('admin'), (_req: AuthedRequest, res) => {
  const origin = serverConfig.publicSiteUrl || serverConfig.canonicalDomain
  const urls = buildPublicCanonicalUrlList(origin)
  res.json({
    origin,
    sitemapUrl: `${origin}/sitemap.xml`,
    googleVerified: Boolean(serverConfig.googleSiteVerification),
    bingVerified: Boolean(serverConfig.bingSiteVerification),
    indexNowConfigured: Boolean(serverConfig.indexNowKey),
    urlCount: urls.length,
    priorityUrls: urls.slice(0, 50),
  })
})

router.post('/ai-visibility/indexnow', requireRole('admin'), async (req: AuthedRequest, res) => {
  const origin = serverConfig.publicSiteUrl || serverConfig.canonicalDomain
  const urls = buildPublicCanonicalUrlList(origin)
  if (!serverConfig.indexNowKey) {
    res.json({
      ok: false,
      configured: false,
      message: 'INDEXNOW_KEY is not configured in server environment variables.',
      urls,
    })
    return
  }

  const parsedHost = new URL(origin).host
  const keyLocation = `${origin}/${serverConfig.indexNowKey}.txt`
  try {
    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: parsedHost,
        key: serverConfig.indexNowKey,
        keyLocation,
        urlList: urls,
      }),
    })
    recordAdminAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'indexnow_submit',
      resourceType: 'seo',
      details: `status=${response.status}, urls=${urls.length}`,
    })
    res.json({
      ok: response.ok,
      configured: true,
      status: response.status,
      submittedCount: urls.length,
      message: response.ok
        ? `Submitted ${urls.length} canonical URLs via IndexNow.`
        : `IndexNow endpoint returned HTTP ${response.status}.`,
      urls,
    })
  } catch (err) {
    res.status(502).json({
      ok: false,
      configured: true,
      message: err instanceof Error ? err.message : 'Unable to reach api.indexnow.org',
      urls,
    })
  }
})

const policySectionSchema = z.object({
  id: z.string().trim().min(1).max(80),
  heading: z.string().trim().min(2).max(200),
  paragraphs: z.array(z.string().trim().min(1).max(5000)).min(1).max(30),
  bullets: z.array(z.string().trim().min(1).max(1000)).max(40).optional(),
  ctaTarget: z.enum(['preferences', 'privacy-form', 'cookies-page']).optional(),
})

const updatePolicySchema = z.object({
  title: z.string().trim().min(3).max(200),
  version: z.string().trim().min(2).max(40),
  effectiveDate: z.string().trim().min(4).max(40),
  lastUpdatedDate: z.string().trim().min(4).max(40),
  summaryNotice: z.string().trim().max(1500).default(''),
  sections: z.array(policySectionSchema).min(1).max(30),
})

const publishPolicySchema = z.object({
  changeNote: z.string().trim().max(300).optional().default('Published CMS policy update'),
})

function safeParseSections(raw: string): unknown[] {
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

router.get('/policies', requireRole('admin'), (_req, res) => {
  const rows = db.prepare('SELECT * FROM legal_policies ORDER BY id ASC').all() as Array<{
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
    updated_by: string
    published_at: string
    updated_at: string
  }>

  const policies = rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    version: row.version,
    effectiveDate: row.effective_date,
    lastUpdatedDate: row.last_updated_date,
    status: row.status,
    summaryNotice: row.summary_notice,
    publishedSections: safeParseSections(row.published_sections_json),
    draftTitle: row.draft_title,
    draftVersion: row.draft_version,
    draftEffectiveDate: row.draft_effective_date,
    draftLastUpdatedDate: row.draft_last_updated_date,
    draftSummaryNotice: row.draft_summary_notice,
    draftSections: safeParseSections(row.draft_sections_json),
    hasUnpublishedDraft: Boolean(row.has_unpublished_draft),
    updatedBy: row.updated_by,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
  }))

  res.json({ policies })
})

router.get('/policies/:slug/revisions', requireRole('admin'), (req, res) => {
  const slug = String(req.params.slug ?? '').trim()
  const revisions = db
    .prepare(
      `SELECT id, policy_slug, version, title, effective_date, last_updated_date, summary_notice, change_note, published_by, created_at
       FROM legal_policy_revisions
       WHERE policy_slug = ?
       ORDER BY id DESC
       LIMIT 30`,
    )
    .all(slug)
  res.json({ revisions })
})

router.put('/policies/:slug', requireRole('admin'), (req: AuthedRequest, res) => {
  const slug = String(req.params.slug ?? '').trim()
  const existing = db.prepare('SELECT id FROM legal_policies WHERE slug = ?').get(slug) as { id: number } | undefined
  if (!existing) {
    res.status(404).json({ error: 'Policy not found' })
    return
  }

  const parsed = updatePolicySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid policy draft payload' })
    return
  }

  const d = parsed.data
  const sectionsJson = JSON.stringify(d.sections)

  db.prepare(
    `UPDATE legal_policies
     SET draft_title = ?, draft_version = ?, draft_effective_date = ?, draft_last_updated_date = ?,
         draft_summary_notice = ?, draft_sections_json = ?, has_unpublished_draft = 1,
         updated_by = ?, updated_at = datetime('now')
     WHERE slug = ?`,
  ).run(
    d.title,
    d.version,
    d.effectiveDate,
    d.lastUpdatedDate,
    d.summaryNotice,
    sectionsJson,
    req.user?.email || 'admin',
    slug,
  )

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'policy_draft_save',
    resourceType: 'legal_policy',
    resourceId: slug,
    details: `draftVersion=${d.version}`,
  })

  res.json({ ok: true, slug, hasUnpublishedDraft: true })
})

router.post('/policies/:slug/publish', requireRole('admin'), (req: AuthedRequest, res) => {
  const slug = String(req.params.slug ?? '').trim()
  const existing = db.prepare('SELECT * FROM legal_policies WHERE slug = ?').get(slug) as
    | {
        slug: string
        draft_title: string
        draft_version: string
        draft_effective_date: string
        draft_last_updated_date: string
        draft_summary_notice: string
        draft_sections_json: string
      }
    | undefined

  if (!existing) {
    res.status(404).json({ error: 'Policy not found' })
    return
  }

  const parsed = publishPolicySchema.safeParse(req.body ?? {})
  const changeNote = parsed.success ? parsed.data.changeNote : 'Published CMS policy update'

  db.exec('BEGIN')
  try {
    db.prepare(
      `UPDATE legal_policies
       SET title = draft_title, version = draft_version, effective_date = draft_effective_date,
           last_updated_date = draft_last_updated_date, summary_notice = draft_summary_notice,
           published_sections_json = draft_sections_json, status = 'published',
           has_unpublished_draft = 0, updated_by = ?, published_at = datetime('now'), updated_at = datetime('now')
       WHERE slug = ?`,
    ).run(req.user?.email || 'admin', slug)

    db.prepare(
      `INSERT INTO legal_policy_revisions (
        policy_slug, version, title, effective_date, last_updated_date, summary_notice,
        sections_json, change_note, published_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      slug,
      existing.draft_version,
      existing.draft_title,
      existing.draft_effective_date,
      existing.draft_last_updated_date,
      existing.draft_summary_notice,
      existing.draft_sections_json,
      changeNote,
      req.user?.email || 'admin',
    )
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'policy_publish',
    resourceType: 'legal_policy',
    resourceId: slug,
    details: `version=${existing.draft_version}; note=${changeNote}`,
  })

  res.json({ ok: true, slug, version: existing.draft_version })
})

const cookieItemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  provider: z.string().trim().min(2).max(160),
  purpose: z.string().trim().min(5).max(800),
  category: z.enum([
    'Strictly Necessary',
    'Functional',
    'Analytics & Performance',
    'Advertising & Targeting',
  ]),
  storageType: z.string().trim().min(2).max(120),
  duration: z.string().trim().min(2).max(200),
  domain: z.string().trim().max(120).optional().default('First-party site origin'),
  consentRequirement: z.string().trim().min(2).max(200),
  isFirstParty: z.boolean().default(true),
  isPersistent: z.boolean().default(true),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(100),
})

router.get('/cookie-inventory', requireRole('admin'), (_req, res) => {
  const items = db
    .prepare('SELECT * FROM legal_cookie_items ORDER BY sort_order ASC, id ASC')
    .all()
  res.json({ items })
})

router.post('/cookie-inventory', requireRole('admin'), (req: AuthedRequest, res) => {
  const parsed = cookieItemSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid cookie inventory item' })
    return
  }
  const d = parsed.data
  try {
    const result = db
      .prepare(
        `INSERT INTO legal_cookie_items (
          name, provider, purpose, category, storage_type, duration, domain,
          consent_requirement, is_first_party, is_persistent, is_active, sort_order, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        d.name,
        d.provider,
        d.purpose,
        d.category,
        d.storageType,
        d.duration,
        d.domain,
        d.consentRequirement,
        d.isFirstParty ? 1 : 0,
        d.isPersistent ? 1 : 0,
        d.isActive ? 1 : 0,
        d.sortOrder,
        req.user?.email || 'admin',
      )

    recordAdminAudit({
      userId: req.user?.id,
      userEmail: req.user?.email,
      action: 'cookie_inventory_create',
      resourceType: 'legal_cookie_item',
      resourceId: Number(result.lastInsertRowid),
      details: d.name,
    })

    const item = db.prepare('SELECT * FROM legal_cookie_items WHERE id = ?').get(result.lastInsertRowid)
    res.status(201).json({ item })
  } catch (err) {
    const message = err instanceof Error && err.message.includes('UNIQUE')
      ? 'A cookie or storage entry with this name already exists.'
      : 'Unable to add cookie inventory item.'
    res.status(409).json({ error: message })
  }
})

router.put('/cookie-inventory/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid cookie inventory ID' })
    return
  }
  const existing = db.prepare('SELECT id, name FROM legal_cookie_items WHERE id = ?').get(id)
  if (!existing) {
    res.status(404).json({ error: 'Cookie inventory item not found' })
    return
  }
  const parsed = cookieItemSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid cookie inventory item' })
    return
  }
  const d = parsed.data
  db.prepare(
    `UPDATE legal_cookie_items
     SET name = ?, provider = ?, purpose = ?, category = ?, storage_type = ?, duration = ?,
         domain = ?, consent_requirement = ?, is_first_party = ?, is_persistent = ?,
         is_active = ?, sort_order = ?, updated_by = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    d.name,
    d.provider,
    d.purpose,
    d.category,
    d.storageType,
    d.duration,
    d.domain,
    d.consentRequirement,
    d.isFirstParty ? 1 : 0,
    d.isPersistent ? 1 : 0,
    d.isActive ? 1 : 0,
    d.sortOrder,
    req.user?.email || 'admin',
    id,
  )

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'cookie_inventory_update',
    resourceType: 'legal_cookie_item',
    resourceId: id,
    details: d.name,
  })

  const item = db.prepare('SELECT * FROM legal_cookie_items WHERE id = ?').get(id)
  res.json({ item })
})

router.delete('/cookie-inventory/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid cookie inventory ID' })
    return
  }
  const existing = db.prepare('SELECT id, name FROM legal_cookie_items WHERE id = ?').get(id) as
    | { id: number; name: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Cookie inventory item not found' })
    return
  }
  db.prepare('DELETE FROM legal_cookie_items WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'cookie_inventory_delete',
    resourceType: 'legal_cookie_item',
    resourceId: id,
    details: existing.name,
  })
  res.json({ ok: true })
})

// ── Zentaro Academy Pre-Launch CMS ───────────────────────────────────────────

const academyCategorySchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().max(400).optional().default(''),
  iconName: z.string().trim().max(60).optional().default('BookOpen'),
  sortOrder: z.number().int().min(0).max(9999).optional().default(100),
  isVisible: z.boolean().optional().default(true),
})

const academyCourseSchema = z.object({
  categoryId: z.number().int().positive(),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  title: z.string().trim().min(2).max(180),
  shortDescription: z.string().trim().min(10).max(500),
  skillLevel: z.string().trim().min(2).max(60).optional().default('Foundational'),
  intendedAudience: z.string().trim().max(220).optional().default(''),
  learningTopics: z.array(z.string().trim().min(1).max(100)).max(10).optional().default([]),
  deliveryModes: z.array(z.enum(['self_paced', 'instructor_paced'])).min(1).optional().default(['self_paced', 'instructor_paced']),
  syllabusNote: z.string().trim().max(400).optional().default('Planned programme. Full syllabus, instructor details, and schedule will be published closer to launch.'),
  status: z.enum(['coming_soon', 'draft', 'archived']).optional().default('coming_soon'),
  isVisible: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).max(9999).optional().default(100),
})

const academyAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(180),
  body: z.string().trim().min(5).max(800),
  badgeLabel: z.string().trim().min(2).max(60).optional().default('Pre-Launch Update'),
  isPublished: z.boolean().optional().default(true),
})

router.get('/academy/overview', (req: AuthedRequest, res) => {
  const categories = db
    .prepare('SELECT * FROM academy_categories ORDER BY sort_order ASC, id ASC')
    .all()
  const coursesRaw = db
    .prepare(
      `SELECT c.*, cat.name as category_name, cat.slug as category_slug
       FROM academy_courses c
       JOIN academy_categories cat ON cat.id = c.category_id
       ORDER BY cat.sort_order ASC, c.sort_order ASC, c.id ASC`,
    )
    .all() as Array<Record<string, unknown>>

  const courses = coursesRaw.map((c) => {
    let learningTopics: string[] = []
    let deliveryModes: string[] = ['self_paced', 'instructor_paced']
    try {
      const parsed = JSON.parse(String(c.learning_topics_json || '[]'))
      if (Array.isArray(parsed)) learningTopics = parsed.map(String)
    } catch {
      learningTopics = []
    }
    try {
      const parsed = JSON.parse(String(c.delivery_modes_json || '[]'))
      if (Array.isArray(parsed) && parsed.length > 0) deliveryModes = parsed.map(String)
    } catch {
      deliveryModes = ['self_paced', 'instructor_paced']
    }
    return {
      ...c,
      learningTopics,
      deliveryModes,
    }
  })

  const announcements = db
    .prepare('SELECT * FROM academy_announcements ORDER BY COALESCE(published_at, created_at) DESC, id DESC')
    .all()

  const launchInterest =
    req.user?.role === 'admin'
      ? db.prepare('SELECT * FROM academy_launch_interest ORDER BY created_at DESC, id DESC LIMIT 200').all()
      : []

  const interestSummary = db
    .prepare(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) as new_count
       FROM academy_launch_interest`,
    )
    .get()

  res.json({
    categories,
    courses,
    announcements,
    launchInterest,
    interestSummary,
  })
})

router.post('/academy/categories', (req: AuthedRequest, res) => {
  const parsed = academyCategorySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category data' })
    return
  }
  const d = parsed.data
  const result = db
    .prepare(
      `INSERT INTO academy_categories (slug, name, description, icon_name, sort_order, is_visible)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(d.slug, d.name, d.description, d.iconName, d.sortOrder, d.isVisible ? 1 : 0)

  const id = Number(result.lastInsertRowid)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'academy_category_create',
    resourceType: 'academy_category',
    resourceId: id,
    details: d.name,
  })
  res.status(201).json({ category: db.prepare('SELECT * FROM academy_categories WHERE id = ?').get(id) })
})

router.put('/academy/categories/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid category ID' })
    return
  }
  const parsed = academyCategorySchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category data' })
    return
  }
  const d = parsed.data
  db.prepare(
    `UPDATE academy_categories
     SET slug = ?, name = ?, description = ?, icon_name = ?, sort_order = ?, is_visible = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(d.slug, d.name, d.description, d.iconName, d.sortOrder, d.isVisible ? 1 : 0, id)

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'academy_category_update',
    resourceType: 'academy_category',
    resourceId: id,
    details: d.name,
  })
  res.json({ category: db.prepare('SELECT * FROM academy_categories WHERE id = ?').get(id) })
})

router.post('/academy/courses', (req: AuthedRequest, res) => {
  const parsed = academyCourseSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid course data' })
    return
  }
  const d = parsed.data
  const result = db
    .prepare(
      `INSERT INTO academy_courses (
        category_id, slug, title, short_description, skill_level, intended_audience,
        learning_topics_json, delivery_modes_json, syllabus_note, status, is_visible, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      d.categoryId,
      d.slug,
      d.title,
      d.shortDescription,
      d.skillLevel,
      d.intendedAudience,
      JSON.stringify(d.learningTopics),
      JSON.stringify(d.deliveryModes),
      d.syllabusNote,
      d.status,
      d.isVisible ? 1 : 0,
      d.sortOrder,
    )

  const id = Number(result.lastInsertRowid)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'academy_course_create',
    resourceType: 'academy_course',
    resourceId: id,
    details: `${d.title} (${d.status})`,
  })
  res.status(201).json({ course: db.prepare('SELECT * FROM academy_courses WHERE id = ?').get(id) })
})

router.put('/academy/courses/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid course ID' })
    return
  }
  const parsed = academyCourseSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid course data' })
    return
  }
  const d = parsed.data
  db.prepare(
    `UPDATE academy_courses
     SET category_id = ?, slug = ?, title = ?, short_description = ?, skill_level = ?, intended_audience = ?,
         learning_topics_json = ?, delivery_modes_json = ?, syllabus_note = ?, status = ?, is_visible = ?, sort_order = ?,
         updated_at = datetime('now')
     WHERE id = ?`,
  ).run(
    d.categoryId,
    d.slug,
    d.title,
    d.shortDescription,
    d.skillLevel,
    d.intendedAudience,
    JSON.stringify(d.learningTopics),
    JSON.stringify(d.deliveryModes),
    d.syllabusNote,
    d.status,
    d.isVisible ? 1 : 0,
    d.sortOrder,
    id,
  )

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'academy_course_update',
    resourceType: 'academy_course',
    resourceId: id,
    details: `${d.title} (${d.status})`,
  })
  res.json({ course: db.prepare('SELECT * FROM academy_courses WHERE id = ?').get(id) })
})

router.delete('/academy/courses/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid course ID' })
    return
  }
  const existing = db.prepare('SELECT id, title FROM academy_courses WHERE id = ?').get(id) as
    | { id: number; title: string }
    | undefined
  if (!existing) {
    res.status(404).json({ error: 'Course not found' })
    return
  }
  db.prepare('DELETE FROM academy_courses WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'academy_course_delete',
    resourceType: 'academy_course',
    resourceId: id,
    details: existing.title,
  })
  res.json({ ok: true })
})

router.post('/academy/announcements', (req: AuthedRequest, res) => {
  const parsed = academyAnnouncementSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid announcement data' })
    return
  }
  const d = parsed.data
  const result = db
    .prepare(
      `INSERT INTO academy_announcements (title, body, badge_label, is_published, published_at)
       VALUES (?, ?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END)`,
    )
    .run(d.title, d.body, d.badgeLabel, d.isPublished ? 1 : 0, d.isPublished ? 1 : 0)

  const id = Number(result.lastInsertRowid)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'academy_announcement_create',
    resourceType: 'academy_announcement',
    resourceId: id,
    details: d.title,
  })
  res.status(201).json({ announcement: db.prepare('SELECT * FROM academy_announcements WHERE id = ?').get(id) })
})

router.put('/academy/announcements/:id', (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid announcement ID' })
    return
  }
  const parsed = academyAnnouncementSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid announcement data' })
    return
  }
  const d = parsed.data
  db.prepare(
    `UPDATE academy_announcements
     SET title = ?, body = ?, badge_label = ?, is_published = ?,
         published_at = CASE WHEN ? = 1 AND published_at IS NULL THEN datetime('now') ELSE published_at END,
         updated_at = datetime('now')
     WHERE id = ?`,
  ).run(d.title, d.body, d.badgeLabel, d.isPublished ? 1 : 0, d.isPublished ? 1 : 0, id)

  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'academy_announcement_update',
    resourceType: 'academy_announcement',
    resourceId: id,
    details: d.title,
  })
  res.json({ announcement: db.prepare('SELECT * FROM academy_announcements WHERE id = ?').get(id) })
})

router.delete('/academy/announcements/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid announcement ID' })
    return
  }
  db.prepare('DELETE FROM academy_announcements WHERE id = ?').run(id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'academy_announcement_delete',
    resourceType: 'academy_announcement',
    resourceId: id,
    details: `Announcement #${id}`,
  })
  res.json({ ok: true })
})

router.patch('/academy/launch-interest/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid launch-interest ID' })
    return
  }
  const parsed = z.object({ status: z.enum(['new', 'reviewed', 'archived']) }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status' })
    return
  }
  db.prepare('UPDATE academy_launch_interest SET status = ? WHERE id = ?').run(parsed.data.status, id)
  recordAdminAudit({
    userId: req.user?.id,
    userEmail: req.user?.email,
    action: 'academy_launch_interest_status',
    resourceType: 'academy_launch_interest',
    resourceId: id,
    details: parsed.data.status,
  })
  res.json({ item: db.prepare('SELECT * FROM academy_launch_interest WHERE id = ?').get(id) })
})

export default router
