import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

// Isolate test database and upload storage in temp directory before importing server modules
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentaro-cms-test-'))
process.env.DB_PATH = path.join(tmpDir, 'test.db')
process.env.UPLOAD_DIR = path.join(tmpDir, 'uploads')
process.env.ADMIN_EMAIL = 'testadmin@zentaro.local'
process.env.ADMIN_PASSWORD = 'TestPassword!2026'
process.env.SESSION_SECRET = 'test-session-secret-zentaro-only'

const { db } = await import('../db.ts')
const { createApp } = await import('../index.ts')

const app = createApp()
const server = app.listen(0)
const address = server.address()
if (!address || typeof address === 'string') {
  throw new Error('Failed to start test server')
}
const baseUrl = `http://127.0.0.1:${address.port}`

let adminCookie = ''
let createdArticleId = 0
let createdSlug = ''
let uploadedMediaId = 0

test.after(() => {
  server.close()
  db.close()
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  } catch {
    // Windows temp cleanup best effort
  }
})

test('unauthenticated access to admin routes is rejected', async () => {
  const res = await fetch(`${baseUrl}/api/admin/articles`)
  assert.equal(res.status, 401)
})

test('public articles endpoint returns seeded published articles only', async () => {
  const res = await fetch(`${baseUrl}/api/articles`)
  assert.equal(res.status, 200)
  const body = (await res.json()) as { articles: Array<{ status: string }> }
  assert.ok(body.articles.length >= 4)
  assert.ok(body.articles.every((a) => a.status === 'published'))
})

test('admin login sets signed HttpOnly session cookie', async () => {
  const badRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'wrong-password' }),
  })
  assert.equal(badRes.status, 401)

  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(res.status, 200)
  const rawSetCookie = res.headers.get('set-cookie') ?? ''
  assert.ok(rawSetCookie.includes('zentaro_session='))
  adminCookie = rawSetCookie.split(';')[0]
})

test('admin image upload validates magic bytes and persists file', async () => {
  // Valid minimal 1x1 PNG bytes
  const pngBytes = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex',
  )
  const form = new FormData()
  form.append('file', new Blob([pngBytes], { type: 'image/png' }), 'diagram.png')
  form.append('alt_text', 'Test architecture diagram')

  const res = await fetch(`${baseUrl}/api/admin/media`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: form,
  })
  assert.equal(res.status, 201)
  const body = (await res.json()) as { media: { id: number; url: string } }
  uploadedMediaId = body.media.id
  assert.ok(body.media.url.startsWith('/uploads/'))

  const imgRes = await fetch(`${baseUrl}${body.media.url}`)
  assert.equal(imgRes.status, 200)

  // Reject spoofed non-image bytes claiming to be image/png
  const badForm = new FormData()
  badForm.append('file', new Blob([Buffer.from('not-a-png-file-at-all')], { type: 'image/png' }), 'fake.png')
  const badRes = await fetch(`${baseUrl}/api/admin/media`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: badForm,
  })
  assert.equal(badRes.status, 400)
})

test('draft -> preview -> publish -> unpublish -> delete workflow persists and sanitises HTML', async () => {
  const createRes = await fetch(`${baseUrl}/api/admin/articles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      title: 'Zero Trust Verification Patterns',
      excerpt: 'Testing end-to-end CMS persistence, XSS sanitisation, and draft visibility.',
      content_html: '<h2>Section</h2><p>Valid body</p><script>alert(1)</script>',
      status: 'draft',
      author_name: 'Shehani Lakshika Chandrakumar',
      tags: ['Cybersecurity', 'Architecture'],
    }),
  })
  assert.equal(createRes.status, 201)
  const created = (await createRes.json()) as { article: { id: number; slug: string; content_html: string } }
  createdArticleId = created.article.id
  createdSlug = created.article.slug
  assert.ok(!created.article.content_html.includes('<script>'))

  // Draft must NOT be visible publicly
  const publicDraftRes = await fetch(`${baseUrl}/api/articles/${createdSlug}`)
  assert.equal(publicDraftRes.status, 404)

  // Draft IS visible in authenticated preview mode
  const previewRes = await fetch(`${baseUrl}/api/articles/${createdSlug}?preview=1`, {
    headers: { Cookie: adminCookie },
  })
  assert.equal(previewRes.status, 200)

  // Publish article
  const pubRes = await fetch(`${baseUrl}/api/admin/articles/${createdArticleId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'published' }),
  })
  assert.equal(pubRes.status, 200)

  const publicPublishedRes = await fetch(`${baseUrl}/api/articles/${createdSlug}`)
  assert.equal(publicPublishedRes.status, 200)

  // Unpublish & delete cleanup
  const unpubRes = await fetch(`${baseUrl}/api/admin/articles/${createdArticleId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'unpublished' }),
  })
  assert.equal(unpubRes.status, 200)

  const delRes = await fetch(`${baseUrl}/api/admin/articles/${createdArticleId}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  })
  assert.equal(delRes.status, 200)

  const delMediaRes = await fetch(`${baseUrl}/api/admin/media/${uploadedMediaId}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  })
  assert.equal(delMediaRes.status, 200)
})

test('public project enquiry validation and persistence', async () => {
  const res = await fetch(`${baseUrl}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Contact',
      email: 'contact@example.com',
      company: 'Example Org',
      service: 'AI & Intelligent Systems',
      description: 'Looking to review our document search workflow and human review controls.',
    }),
  })
  assert.equal(res.status, 201)
})
