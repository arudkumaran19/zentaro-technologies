import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { serverConfig } from './config.ts'
import { INITIAL_ARTICLES, INITIAL_AUTHORS } from './seedArticles.ts'
import { countWords, estimateReadingTimeMinutes, hashPassword, sanitizeRichText } from './security.ts'

fs.mkdirSync(path.dirname(serverConfig.dbPath), { recursive: true })
fs.mkdirSync(serverConfig.uploadDir, { recursive: true })

export const db = new DatabaseSync(serverConfig.dbPath)
db.exec('PRAGMA foreign_keys = ON;')
db.exec('PRAGMA journal_mode = WAL;')

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS authors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  designation TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  biography TEXT NOT NULL DEFAULT '',
  expertise TEXT NOT NULL DEFAULT '',
  background TEXT NOT NULL DEFAULT '',
  linkedin_url TEXT NOT NULL DEFAULT '',
  website_url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS articles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  excerpt TEXT NOT NULL,
  content_html TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'scheduled', 'unpublished')),
  featured INTEGER NOT NULL DEFAULT 0,
  featured_image_url TEXT NOT NULL DEFAULT '',
  featured_image_alt TEXT NOT NULL DEFAULT '',
  featured_image_caption TEXT NOT NULL DEFAULT '',
  featured_image_position TEXT NOT NULL DEFAULT 'center center',
  gallery_json TEXT NOT NULL DEFAULT '[]',
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  author_id INTEGER REFERENCES authors(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL DEFAULT '',
  author_avatar TEXT NOT NULL DEFAULT '',
  word_count INTEGER NOT NULL DEFAULT 0,
  reading_time_minutes INTEGER NOT NULL DEFAULT 3,
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  canonical_url TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  scheduled_for TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS article_tags (
  article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, tag_id)
);

CREATE TABLE IF NOT EXISTS article_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content_html TEXT NOT NULL,
  status TEXT NOT NULL,
  edited_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  url TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  uploaded_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT NOT NULL,
  company_website TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  service TEXT NOT NULL,
  budget TEXT NOT NULL DEFAULT '',
  timeline TEXT NOT NULL DEFAULT '',
  preferred_contact TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  submission_hash TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  label TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS privacy_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_type TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  jurisdiction TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received',
  submission_hash TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS consent_audits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  consent_id TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  functional INTEGER NOT NULL DEFAULT 0,
  analytics INTEGER NOT NULL DEFAULT 0,
  advertising INTEGER NOT NULL DEFAULT 0,
  action TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`)

for (const alterSql of [
  `ALTER TABLE enquiries ADD COLUMN submission_hash TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE enquiries ADD COLUMN company_website TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE enquiries ADD COLUMN industry TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE enquiries ADD COLUMN preferred_contact TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE articles ADD COLUMN featured_image_position TEXT NOT NULL DEFAULT 'center center'`,
  `ALTER TABLE articles ADD COLUMN author_id INTEGER REFERENCES authors(id) ON DELETE SET NULL`,
  `ALTER TABLE articles ADD COLUMN word_count INTEGER NOT NULL DEFAULT 0`,
]) {
  try {
    db.exec(alterSql)
  } catch {
    // Column already exists
  }
}

export function seedDatabase() {
  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get(serverConfig.adminEmail) as
    | { id: number }
    | undefined

  if (!existingAdmin) {
    db.prepare('INSERT INTO users (email, name, role, password_hash) VALUES (?, ?, ?, ?)').run(
      serverConfig.adminEmail,
      'Zentaro Editorial Admin',
      'admin',
      hashPassword(serverConfig.adminPassword),
    )
  }

  // Ensure capability-aligned editorial categories exist
  const insertCat = db.prepare('INSERT OR IGNORE INTO categories (name, slug, description) VALUES (?, ?, ?)')
  for (const [name, slug, description] of [
    ['AI & ML Intelligent Systems', 'ai-intelligent-systems', 'AI & ML models, computer vision, document-aware AI assistants, agents, and MLOps workflows.'],
    ['Software Engineering', 'software-engineering', 'Modular application architecture, APIs, testing, and maintainable software.'],
    ['Data & Analytics', 'data-analytics', 'Structured data modelling, analytics pipelines, and operational visibility.'],
    ['Cybersecurity', 'cybersecurity', 'Security-minded engineering, access governance, and defensive software design.'],
    ['Cloud & DevOps', 'cloud-devops', 'Cloud infrastructure, CI/CD delivery pipelines, and resilient operations.'],
    ['Digital Growth', 'digital-growth', 'Technical SEO foundations, performance, and user-centred digital presence.'],
    ['Design & Consulting', 'design-consulting', 'Product discovery, UX/UI architecture, and practical digital transformation.'],
  ]) {
    insertCat.run(name, slug, description)
  }
  db.prepare(
    "UPDATE categories SET name = 'AI & ML Intelligent Systems', description = ? WHERE slug = 'ai-intelligent-systems' AND name = 'AI & Intelligent Systems'",
  ).run('AI & ML models, computer vision, document-aware AI assistants, agents, and MLOps workflows.')

  // Seed verified authors cleanly
  const insertAuthor = db.prepare(`
    INSERT OR IGNORE INTO authors (
      name, slug, designation, avatar_url, biography, expertise, background, linkedin_url, website_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const a of INITIAL_AUTHORS) {
    insertAuthor.run(
      a.name,
      a.slug,
      a.designation,
      a.avatar_url,
      a.biography,
      a.expertise,
      a.background,
      a.linkedin_url,
      a.website_url,
    )
  }

  const authorRows = db.prepare('SELECT id, slug, name FROM authors').all() as Array<{
    id: number
    slug: string
    name: string
  }>
  const authorBySlug = Object.fromEntries(authorRows.map((a) => [a.slug, a.id]))
  const authorByName = Object.fromEntries(authorRows.map((a) => [a.name.toLowerCase(), a.id]))

  const tagCount = (db.prepare('SELECT COUNT(*) as c FROM tags').get() as { c: number }).c
  if (tagCount === 0) {
    const insertTag = db.prepare('INSERT INTO tags (name, slug) VALUES (?, ?)')
    for (const [name, slug] of [
      ['Architecture', 'architecture'],
      ['Applied AI', 'applied-ai'],
      ['Human-in-the-Loop', 'human-in-the-loop'],
      ['Cybersecurity', 'cybersecurity'],
      ['Cloud Delivery', 'cloud-delivery'],
      ['Data Strategy', 'data-strategy'],
    ]) {
      insertTag.run(name, slug)
    }
  }

  const categories = db.prepare('SELECT id, slug FROM categories').all() as Array<{ id: number; slug: string }>
  const catBySlug = Object.fromEntries(categories.map((c) => [c.slug, c.id]))
  const tags = db.prepare('SELECT id, slug FROM tags').all() as Array<{ id: number; slug: string }>
  const tagBySlug = Object.fromEntries(tags.map((t) => [t.slug, t.id]))

  const insertArticle = db.prepare(`
    INSERT INTO articles (
      title, slug, excerpt, content_html, status, featured,
      featured_image_url, featured_image_alt, featured_image_caption, featured_image_position,
      category_id, author_id, author_name, author_role, author_avatar,
      word_count, reading_time_minutes, seo_title, seo_description, published_at
    ) VALUES (?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const insertArticleTag = db.prepare('INSERT OR IGNORE INTO article_tags (article_id, tag_id) VALUES (?, ?)')
  const findBySlug = db.prepare('SELECT id, content_html, word_count FROM articles WHERE slug = ?')
  const upgradeSeeded = db.prepare(`
    UPDATE articles SET
      title = ?, excerpt = ?, content_html = ?, category_id = ?, author_id = ?,
      author_name = ?, author_role = ?, author_avatar = ?,
      featured_image_url = ?, featured_image_alt = ?, featured_image_caption = ?, featured_image_position = ?,
      word_count = ?, reading_time_minutes = ?, updated_at = datetime('now')
    WHERE id = ?
  `)

  for (const item of INITIAL_ARTICLES) {
    const cleanHtml = sanitizeRichText(item.html.trim())
    const wordCount = countWords(cleanHtml)
    const readTime = estimateReadingTimeMinutes(cleanHtml)
    const authorId = authorBySlug[item.authorSlug] ?? null
    const categoryId = catBySlug[item.categorySlug] ?? null

    const existing = findBySlug.get(item.slug) as
      | { id: number; content_html: string; word_count: number }
      | undefined

    if (!existing) {
      const res = insertArticle.run(
        item.title,
        item.slug,
        item.excerpt,
        cleanHtml,
        item.featured,
        item.featuredImageUrl,
        item.featuredImageAlt,
        item.featuredImageCaption,
        item.featuredImagePosition,
        categoryId,
        authorId,
        item.authorName,
        item.authorRole,
        item.authorAvatar,
        wordCount,
        readTime,
        item.title,
        item.excerpt,
        item.publishedAt,
      )
      const articleId = Number(res.lastInsertRowid)
      for (const tSlug of item.tags) {
        const tId = tagBySlug[tSlug]
        if (tId) insertArticleTag.run(articleId, tId)
      }
    } else if (countWords(existing.content_html) < 980) {
      // Upgrade short legacy seeded stub to full long-form publication without touching edited custom articles
      upgradeSeeded.run(
        item.title,
        item.excerpt,
        cleanHtml,
        categoryId,
        authorId,
        item.authorName,
        item.authorRole,
        item.authorAvatar,
        item.featuredImageUrl,
        item.featuredImageAlt,
        item.featuredImageCaption,
        item.featuredImagePosition,
        wordCount,
        readTime,
        existing.id,
      )
    }
  }

  // Ensure word_count and author_id are synced on existing articles
  const allRows = db
    .prepare('SELECT id, content_html, author_id, author_name, word_count FROM articles')
    .all() as Array<{
    id: number
    content_html: string
    author_id: number | null
    author_name: string
    word_count: number
  }>

  const updateMeta = db.prepare(
    'UPDATE articles SET word_count = ?, reading_time_minutes = ?, author_id = COALESCE(author_id, ?) WHERE id = ?',
  )
  for (const row of allRows) {
    const wc = countWords(row.content_html)
    const rt = estimateReadingTimeMinutes(row.content_html)
    const resolvedAuthorId = row.author_id ?? authorByName[row.author_name.trim().toLowerCase()] ?? null
    if (row.word_count !== wc || (row.author_id === null && resolvedAuthorId !== null)) {
      updateMeta.run(wc, rt, resolvedAuthorId, row.id)
    }
  }

  db.prepare(`UPDATE articles SET author_avatar = '/images/ravichandran-harini.webp' WHERE author_avatar = '/images/ravichandran-harini.png'`).run()
  db.prepare(`UPDATE articles SET author_avatar = '/images/arudkumaran-vengadeswaran.webp' WHERE author_avatar = '/images/arudkumaran-vengadeswaran.jpg'`).run()
  db.prepare(`UPDATE articles SET author_avatar = '/images/shehani-lakshika.webp' WHERE author_avatar = '/images/shehani-lakshika.png'`).run()
}

seedDatabase()
