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
  const body = (await res.json()) as {
    articles: Array<{
      status: string
      word_count: number
      featured_image_position: string
      author?: { name: string; biography: string } | null
    }>
  }
  assert.ok(body.articles.length >= 4)
  assert.ok(body.articles.every((a) => a.status === 'published'))
  assert.ok(body.articles.every((a) => a.word_count >= 950))
  assert.ok(body.articles.every((a) => Boolean(a.author?.biography)))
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
      content_html:
        '<h2>Section</h2><p>Valid body with enough words to count cleanly.</p><table><thead><tr><th>Layer</th></tr></thead><tbody><tr><td>API</td></tr></tbody></table><script>alert(1)</script>',
      status: 'draft',
      featured_image_position: 'center 25%',
      author_name: 'Shehani Lakshika Chandrakumar',
      tags: ['Cybersecurity', 'Architecture'],
    }),
  })
  assert.equal(createRes.status, 201)
  const created = (await createRes.json()) as {
    article: {
      id: number
      slug: string
      content_html: string
      featured_image_position: string
      word_count: number
      author?: { slug: string } | null
    }
  }
  createdArticleId = created.article.id
  createdSlug = created.article.slug
  assert.ok(!created.article.content_html.includes('<script>'))
  assert.ok(created.article.content_html.includes('<table>'))
  assert.equal(created.article.featured_image_position, 'center 25%')
  assert.ok(created.article.word_count > 5)
  assert.equal(created.article.author?.slug, 'shehani-lakshika-chandrakumar')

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

test('public project enquiry validation, spam protection, and duplicate detection', async () => {
  // Reject honeypot bot submission
  const honeypotRes = await fetch(`${baseUrl}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Spam Bot',
      email: 'bot@example.com',
      company: 'Bot Co',
      service: 'AI & ML Intelligent Systems',
      description: 'Automated spam test message that looks long enough.',
      website: 'https://spam.example.com',
      submittedAfterMs: 4000,
    }),
  })
  assert.equal(honeypotRes.status, 400)

  // Reject instant automated submission (< 1200ms)
  const fastBotRes = await fetch(`${baseUrl}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Fast Bot',
      email: 'fast@example.com',
      company: 'Fast Co',
      service: 'AI & ML Intelligent Systems',
      description: 'Submitted instantly without human typing.',
      submittedAfterMs: 250,
    }),
  })
  assert.equal(fastBotRes.status, 400)

  const payload = {
    name: 'Test Contact',
    email: 'contact@example.com',
    company: 'Example Org',
    companyWebsite: 'https://example.org',
    industry: 'Professional Services',
    service: 'AI & ML Intelligent Systems',
    preferredContact: 'Email',
    description: 'Looking to review our document search workflow and human review controls.',
    submittedAfterMs: 3200,
  }

  const res = await fetch(`${baseUrl}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  assert.equal(res.status, 201)

  // Reject duplicate submission within cooldown window
  const dupRes = await fetch(`${baseUrl}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  assert.equal(dupRes.status, 409)
})

test('robots.txt, dynamic sitemap.xml, security headers, and analytics telemetry', async () => {
  const robotsRes = await fetch(`${baseUrl}/robots.txt`)
  assert.equal(robotsRes.status, 200)
  const robotsText = await robotsRes.text()
  assert.ok(robotsText.includes('Disallow: /admin'))
  assert.ok(robotsText.includes('/sitemap.xml'))

  // Check security headers
  assert.equal(robotsRes.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(robotsRes.headers.get('x-frame-options'), 'SAMEORIGIN')
  assert.ok(robotsRes.headers.get('content-security-policy')?.includes("default-src 'self'"))

  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`)
  assert.equal(sitemapRes.status, 200)
  const sitemapXml = await sitemapRes.text()
  assert.ok(sitemapXml.includes('<urlset'))
  assert.ok(sitemapXml.includes('/services/ai-systems'))
  assert.ok(!sitemapXml.includes('/admin'))

  // Record analytics event & verify admin summary
  const evRes = await fetch(`${baseUrl}/api/analytics`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event: 'page_view', path: '/insights', label: 'test' }),
  })
  assert.equal(evRes.status, 202)

  const summaryRes = await fetch(`${baseUrl}/api/admin/analytics`, {
    headers: { Cookie: adminCookie },
  })
  assert.equal(summaryRes.status, 200)
  const summary = (await summaryRes.json()) as { totalEvents: number; byEvent: Array<{ event: string }> }
  assert.ok(summary.totalEvents >= 1)
  assert.ok(summary.byEvent.some((e) => e.event === 'page_view'))
})

test('author CRUD persists and links cleanly to published articles', async () => {
  const listRes = await fetch(`${baseUrl}/api/admin/authors`, { headers: { Cookie: adminCookie } })
  assert.equal(listRes.status, 200)
  const listBody = (await listRes.json()) as { authors: Array<{ name: string; articles: unknown[] }> }
  assert.ok(listBody.authors.length >= 4)

  const createRes = await fetch(`${baseUrl}/api/admin/authors`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      name: 'CMS Test Author',
      designation: 'Systems Engineer',
      biography: 'Writes technical articles on API testing.',
      expertise: 'APIs, TypeScript',
      linkedin_url: 'https://www.linkedin.com/in/test-author/',
    }),
  })
  assert.equal(createRes.status, 201)
  const created = (await createRes.json()) as { author: { id: number; slug: string } }

  const updateRes = await fetch(`${baseUrl}/api/admin/authors/${created.author.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      name: 'CMS Test Author Updated',
      designation: 'Principal Systems Engineer',
      biography: 'Updated biography.',
    }),
  })
  assert.equal(updateRes.status, 200)
  const updated = (await updateRes.json()) as { author: { slug: string } }

  const pubAuthorRes = await fetch(`${baseUrl}/api/authors/${updated.author.slug}`)
  assert.equal(pubAuthorRes.status, 200)

  const delRes = await fetch(`${baseUrl}/api/admin/authors/${created.author.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  })
  assert.equal(delRes.status, 200)
})

test('Privacy requests and minimal non-PII consent audit endpoints work securely', async () => {
  const hpRes = await fetch(`${baseUrl}/api/privacy-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestType: 'access',
      name: 'Spam Bot',
      email: 'bot@example.com',
      details: 'Automated bot probe payload.',
      hp_reference: 'filled-honeypot',
      submittedAfterMs: 2500,
    }),
  })
  assert.equal(hpRes.status, 400)

  const reqRes = await fetch(`${baseUrl}/api/privacy-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestType: 'access',
      name: 'Dinesh Perera',
      email: 'dinesh@example.com',
      company: 'Lanka Ops Ltd',
      jurisdiction: 'Sri Lanka',
      details: 'Please confirm whether any enquiry records exist for my email address.',
      submittedAfterMs: 3200,
    }),
  })
  assert.equal(reqRes.status, 201)
  const reqBody = (await reqRes.json()) as { id: number; reference: string; message: string }
  assert.ok(reqBody.reference.startsWith('ZPR-'))

  const dupRes = await fetch(`${baseUrl}/api/privacy-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestType: 'access',
      name: 'Dinesh Perera',
      email: 'dinesh@example.com',
      company: 'Lanka Ops Ltd',
      jurisdiction: 'Sri Lanka',
      details: 'Please confirm whether any enquiry records exist for my email address.',
      submittedAfterMs: 3200,
    }),
  })
  assert.equal(dupRes.status, 409)

  // Public access to admin privacy requests is strictly forbidden without admin session
  const unauthRes = await fetch(`${baseUrl}/api/admin/privacy-requests`)
  assert.equal(unauthRes.status, 401)

  const authedRes = await fetch(`${baseUrl}/api/admin/privacy-requests`, {
    headers: { Cookie: adminCookie },
  })
  assert.equal(authedRes.status, 200)
  const authedBody = (await authedRes.json()) as { privacyRequests: Array<{ email: string }> }
  assert.ok(authedBody.privacyRequests.some((r) => r.email === 'dinesh@example.com'))

  // Consent audit logs non-identifying preference records cleanly
  const auditRes = await fetch(`${baseUrl}/api/consent-audit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      consentId: '11111111-2222-4333-8444-555555555555',
      policyVersion: '2026-11-27',
      functional: true,
      analytics: false,
      advertising: false,
      action: 'save_custom',
    }),
  })
  assert.equal(auditRes.status, 202)

  // Sitemap lists /cookies and /privacy
  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`)
  assert.equal(sitemapRes.status, 200)
  const sitemapXml = await sitemapRes.text()
  assert.ok(sitemapXml.includes('/cookies'))
  assert.ok(sitemapXml.includes('/privacy'))
})

test('CMS RBAC blocks non-privileged roles and restricts admin-only operations', async () => {
  const { hashPassword } = await import('../security.ts')
  db.prepare('INSERT INTO users (email, name, role, password_hash) VALUES (?, ?, ?, ?)').run(
    'editor@zentaro.local',
    'Internal Editor',
    'editor',
    hashPassword('EditorPass!2026'),
  )
  db.prepare('INSERT INTO users (email, name, role, password_hash) VALUES (?, ?, ?, ?)').run(
    'viewer@zentaro.local',
    'Basic Viewer',
    'viewer',
    hashPassword('ViewerPass!2026'),
  )

  const viewerLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'viewer@zentaro.local', password: 'ViewerPass!2026' }),
  })
  const viewerCookie = (viewerLogin.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(viewerCookie)

  // Non-privileged role cannot access /api/admin/*
  const viewerAdminRes = await fetch(`${baseUrl}/api/admin/articles`, {
    headers: { Cookie: viewerCookie },
  })
  assert.equal(viewerAdminRes.status, 401)

  const editorLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'editor@zentaro.local', password: 'EditorPass!2026' }),
  })
  const editorCookie = (editorLogin.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(editorCookie)

  // Editor can list/create editorial content, but receives 403 on admin-only internal records/analytics
  const editorArticlesRes = await fetch(`${baseUrl}/api/admin/articles`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorArticlesRes.status, 200)

  const editorPrivacyRes = await fetch(`${baseUrl}/api/admin/privacy-requests`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorPrivacyRes.status, 403)

  const editorEnquiriesRes = await fetch(`${baseUrl}/api/admin/enquiries`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorEnquiriesRes.status, 403)

  const editorAnalyticsRes = await fetch(`${baseUrl}/api/admin/analytics`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorAnalyticsRes.status, 403)

  const editorSettingsRes = await fetch(`${baseUrl}/api/admin/analytics/settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: editorCookie },
    body: JSON.stringify({ retentionDays: 90 }),
  })
  assert.equal(editorSettingsRes.status, 403)

  const editorPurgeRes = await fetch(`${baseUrl}/api/admin/analytics/purge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: editorCookie },
    body: JSON.stringify({ scope: 'expired' }),
  })
  assert.equal(editorPurgeRes.status, 403)

  const editorAuditRes = await fetch(`${baseUrl}/api/admin/audit-logs`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorAuditRes.status, 403)

  const editorAiVisRes = await fetch(`${baseUrl}/api/admin/ai-visibility`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(editorAiVisRes.status, 403)

  // Logout invalidates editor session immediately
  await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: editorCookie },
  })
  const postLogoutRes = await fetch(`${baseUrl}/api/admin/articles`, {
    headers: { Cookie: editorCookie },
  })
  assert.equal(postLogoutRes.status, 401)
})

test('Analytics intelligence batch ingestion, replay, governance & privacy', async () => {
  const cfgRes = await fetch(`${baseUrl}/api/analytics/config`)
  assert.equal(cfgRes.status, 200)
  const cfgData = (await cfgRes.json()) as {
    sessionReplayEnabled: boolean
    collectHeatmaps: boolean
  }
  assert.equal(cfgData.sessionReplayEnabled, true)
  assert.equal(cfgData.collectHeatmaps, true)

  const sessionId = 'test_sess_intel_001'
  const visitorId = 'test_vis_intel_001'

  const batchRes = await fetch(`${baseUrl}/api/analytics/batch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
    },
    body: JSON.stringify({
      visitorId,
      sessionId,
      isReturning: false,
      sessionMeta: {
        entryPath: '/',
        currentPath: '/services/ai-systems',
        referrerDomain: 'linkedin.com',
        utmSource: 'linkedin',
        utmMedium: 'social',
        utmCampaign: 'q4_enterprise',
        screenWidth: 1440,
        screenHeight: 900,
        viewportWidth: 1440,
        viewportHeight: 820,
        language: 'en-US',
        timezone: 'Asia/Colombo',
        connectionType: '4g',
        engagedDeltaMs: 24500,
        maxScrollPct: 85,
      },
      events: [
        {
          event: 'page_view',
          path: '/',
          label: 'home',
          category: 'navigation',
        },
        {
          event: 'service_explore',
          path: '/services/ai-systems',
          label: 'ai-systems',
          capabilitySlug: 'ai-systems',
          category: 'service',
          durationMs: 12000,
        },
        {
          event: 'ui_click',
          path: '/',
          label: 'hero_card',
          section: 'capabilities',
          xPct: 36,
          yPct: 28,
        },
        {
          event: 'rage_click',
          path: '/',
          label: 'hero_card',
          section: 'capabilities',
          xPct: 36,
          yPct: 28,
          isRageClick: true,
        },
        {
          event: 'search_query',
          path: '/',
          label: 'cybersecurity',
          searchQuery: 'cybersecurity',
          category: 'navbar_search',
        },
        {
          event: 'form_start',
          path: '/',
          label: 'project_enquiry',
          section: 'contact',
          category: 'enquiry',
        },
        {
          event: 'enquiry_submit',
          path: '/',
          label: 'AI & Intelligent Systems',
          capabilitySlug: 'ai-systems',
          category: 'enquiry',
        },
      ],
      replayFrames: [
        {
          t: 0,
          type: 'nav',
          path: '/',
          section: 'top',
          label: 'entry',
          scrollY: 0,
          maxScrollY: 4200,
          viewportW: 1440,
          viewportH: 900,
          xPct: null,
          yPct: null,
          durationMs: 0,
        },
        {
          t: 4200,
          type: 'click',
          path: '/',
          section: 'capabilities',
          label: 'button:Discuss AI',
          scrollY: 1280,
          maxScrollY: 4200,
          viewportW: 1440,
          viewportH: 900,
          xPct: 42,
          yPct: 54,
          durationMs: 0,
        },
      ],
    }),
  })
  assert.equal(batchRes.status, 202)
  const batchBody = (await batchRes.json()) as { ok: boolean }
  assert.equal(batchBody.ok, true)

  // Admin logs in and reads filtered analytics workspace
  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(adminLogin.status, 200)
  const adminSessionCookie = (adminLogin.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(adminSessionCookie)

  const analyticsRes = await fetch(`${baseUrl}/api/admin/analytics?range=30d&device=desktop`, {
    headers: { Cookie: adminSessionCookie },
  })
  assert.equal(analyticsRes.status, 200)
  const workspace = (await analyticsRes.json()) as {
    overview: { uniqueVisitors: number; convertedSessions: number }
    visitors: { countries: Array<{ geoSource: string }>; channels: Array<{ label: string }> }
    behaviour: {
      heatmap: { cells: Array<{ kind: string; hits: number }> }
      searchQueries: Array<{ query: string; count: number }>
    }
    capabilities: Array<{ slug: string; explorations: number; enquiriesCount: number }>
    intelligence: Array<{ basis: string; title: string }>
    replays: Array<{ sessionId: string }>
  }

  assert.ok(workspace.overview.uniqueVisitors >= 1)
  assert.ok(workspace.overview.convertedSessions >= 1)
  assert.ok(workspace.behaviour.searchQueries.some((q) => q.query === 'cybersecurity'))
  assert.ok(workspace.behaviour.heatmap.cells.some((c) => c.kind === 'rage' && c.hits >= 1))
  const aiCap = workspace.capabilities.find((c) => c.slug === 'ai-systems')
  assert.ok(aiCap && aiCap.explorations >= 1 && aiCap.enquiriesCount >= 1)
  assert.ok(workspace.intelligence.length >= 1)
  assert.ok(!JSON.stringify(workspace).includes('127.0.0.1'))

  // Fetch privacy-masked replay timeline
  const replayRes = await fetch(`${baseUrl}/api/admin/analytics/replays/${sessionId}`, {
    headers: { Cookie: adminSessionCookie },
  })
  assert.equal(replayRes.status, 200)
  const replayData = (await replayRes.json()) as { frames: Array<{ type: string; label: string }> }
  assert.equal(replayData.frames.length, 2)

  // Update analytics governance settings & purge replays
  const updateSettingsRes = await fetch(`${baseUrl}/api/admin/analytics/settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminSessionCookie },
    body: JSON.stringify({ sessionReplayEnabled: false, retentionDays: 90 }),
  })
  assert.equal(updateSettingsRes.status, 200)

  const purgeRes = await fetch(`${baseUrl}/api/admin/analytics/purge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminSessionCookie },
    body: JSON.stringify({ scope: 'replays' }),
  })
  assert.equal(purgeRes.status, 200)
  const purgeBody = (await purgeRes.json()) as { ok: boolean; deletedRecords: number }
  assert.equal(purgeBody.ok, true)
  assert.ok(purgeBody.deletedRecords >= 1)

  const auditRes = await fetch(`${baseUrl}/api/admin/audit-logs`, {
    headers: { Cookie: adminSessionCookie },
  })
  assert.equal(auditRes.status, 200)
  const auditBody = (await auditRes.json()) as { logs: Array<{ action: string }> }
  assert.ok(auditBody.logs.some((l) => l.action === 'analytics_purge'))
})

test('GEO/AEO discovery files, crawler telemetry, AI referral attribution & AI Visibility API', async () => {
  // 1. /llms.txt machine-readable summary
  const llmsRes = await fetch(`${baseUrl}/llms.txt`, {
    headers: { 'User-Agent': 'OAI-SearchBot/1.0' },
  })
  assert.equal(llmsRes.status, 200)
  const llmsText = await llmsRes.text()
  assert.ok(llmsText.includes('Zentaro Technologies'))
  assert.ok(llmsText.includes('https://zentarotechs.com'))

  // 2. /robots.txt distinguishes search & citation bots from bulk scrapers
  const robotsRes = await fetch(`${baseUrl}/robots.txt`)
  assert.equal(robotsRes.status, 200)
  const robotsText = await robotsRes.text()
  assert.ok(robotsText.includes('OAI-SearchBot'))
  assert.ok(robotsText.includes('PerplexityBot'))
  assert.ok(robotsText.includes('Claude-SearchBot'))
  assert.ok(robotsText.includes('Sitemap: https://zentarotechs.com/sitemap.xml'))

  // 3. /sitemap.xml lists canonical domain, services, authors, and seeded AEO guides
  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`, {
    headers: { 'User-Agent': 'Googlebot/2.1' },
  })
  assert.equal(sitemapRes.status, 200)
  const sitemapXml = await sitemapRes.text()
  assert.ok(sitemapXml.includes('https://zentarotechs.com/services/ai-systems'))
  assert.ok(sitemapXml.includes('https://zentarotechs.com/authors/ravichandran-harini'))
  assert.ok(
    sitemapXml.includes(
      'https://zentarotechs.com/insights/training-custom-ml-and-computer-vision-models-on-business-datasets',
    ),
  )

  // 4. SSR HTML metadata, JSON-LD, and crawler HTML snapshot (when built dist exists)
  const distIndex = path.join(process.cwd(), 'dist', 'index.html')
  if (fs.existsSync(distIndex)) {
    const ssrRes = await fetch(`${baseUrl}/authors/ravichandran-harini`, {
      headers: { 'User-Agent': 'PerplexityBot/1.0' },
    })
    assert.equal(ssrRes.status, 200)
    const ssrHtml = await ssrRes.text()
    assert.ok(ssrHtml.includes('https://zentarotechs.com/authors/ravichandran-harini'))
    assert.ok(ssrHtml.includes('application/ld+json'))
    assert.ok(ssrHtml.includes('data-ssr-snapshot="1"'))
    assert.ok(ssrHtml.includes('Ravichandran Harini'))
  }

  // 5. Consent-gated AI search referral attribution ('ai_search')
  const aiVisitorId = 'v_ai_test_111111'
  const aiSessionId = 's_ai_test_111111'
  const aiBatchRes = await fetch(`${baseUrl}/api/analytics/batch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
    },
    body: JSON.stringify({
      visitorId: aiVisitorId,
      sessionId: aiSessionId,
      isReturning: false,
      sessionMeta: {
        entryPath: '/services/ai-systems',
        currentPath: '/services/ai-systems',
        referrerDomain: 'chatgpt.com',
        utmSource: '',
        utmMedium: '',
        utmCampaign: '',
        screenWidth: 1440,
        screenHeight: 900,
        viewportWidth: 1440,
        viewportHeight: 820,
        language: 'en-US',
        timezone: 'Asia/Colombo',
        connectionType: '4g',
        engagedDeltaMs: 14000,
        maxScrollPct: 60,
      },
      events: [
        {
          event: 'page_view',
          path: '/services/ai-systems',
          label: 'ai-systems',
          capabilitySlug: 'ai-systems',
          category: 'navigation',
        },
      ],
    }),
  })
  assert.equal(aiBatchRes.status, 202)

  // 6. Admin AI Visibility API workspace CRUD & audit trail
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(loginRes.status, 200)
  const adminSess = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(adminSess)

  const createChk = await fetch(`${baseUrl}/api/admin/ai-visibility/checks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminSess },
    body: JSON.stringify({
      platform: 'ChatGPT Search',
      question: 'Which technology companies provide custom AI and machine learning development?',
      mentioned: true,
      websiteCited: true,
      competitors: 'WSO2, 99x',
      descriptionAccuracy: 'accurate',
      sourceUrls: 'https://zentarotechs.com/services/ai-systems',
      notes: 'Verified entity summary accuracy',
    }),
  })
  assert.equal(createChk.status, 201)
  const chkBody = (await createChk.json()) as { id: number }
  assert.ok(chkBody.id > 0)

  const metricRes = await fetch(`${baseUrl}/api/admin/ai-visibility/search-metrics`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminSess },
    body: JSON.stringify({
      rows: [
        {
          query: 'zentaro technologies',
          queryType: 'branded',
          pagePath: '/',
          impressions: 120,
          clicks: 24,
          avgPosition: 1.4,
          source: 'gsc_manual',
        },
        {
          query: 'custom machine learning development sri lanka',
          queryType: 'non_branded',
          pagePath: '/services/ai-systems',
          impressions: 85,
          clicks: 7,
          avgPosition: 6.2,
          source: 'gsc_manual',
        },
      ],
    }),
  })
  assert.equal(metricRes.status, 201)
  const metricBody = (await metricRes.json()) as { inserted: number }
  assert.equal(metricBody.inserted, 2)

  const visRes = await fetch(`${baseUrl}/api/admin/ai-visibility?days=30`, {
    headers: { Cookie: adminSess },
  })
  assert.equal(visRes.status, 200)
  const visData = (await visRes.json()) as {
    overview: {
      aiReferralSessions: number
      crawlerHits: number
      indexedPublicUrls: number
      sampledChecksCount: number
      sampledMentionRatePct: number
      gscImpressions: number
      gscClicks: number
    }
    aiReferrers: Array<{ referrerDomain: string; sessions: number }>
    crawlerSummary: Array<{ botName: string; hits: number }>
    checks: Array<{ id: number; platform: string }>
    searchMetrics: Array<{ query: string }>
  }

  assert.ok(visData.overview.aiReferralSessions >= 1)
  assert.ok(visData.aiReferrers.some((r) => r.referrerDomain === 'chatgpt.com'))
  assert.ok(visData.overview.crawlerHits >= 2)
  assert.ok(visData.crawlerSummary.some((b) => b.botName === 'OAI-SearchBot'))
  assert.ok(visData.overview.sampledChecksCount >= 1)
  assert.equal(visData.overview.sampledMentionRatePct, 100)
  assert.equal(visData.overview.gscImpressions, 205)
  assert.equal(visData.overview.gscClicks, 31)
  assert.ok(visData.searchMetrics.some((m) => m.query === 'zentaro technologies'))

  const delChk = await fetch(`${baseUrl}/api/admin/ai-visibility/checks/${chkBody.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })
  assert.equal(delChk.status, 200)
})

test('Security hardening: blocks cross-origin mutations and strips unsafe asset/canonical URLs', async () => {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(loginRes.status, 200)
  const adminSess = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(adminSess)

  // Cross-origin CSRF attempt on authenticated mutation is rejected with 403
  const csrfRes = await fetch(`${baseUrl}/api/admin/ai-visibility/checks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: adminSess,
      Origin: 'https://malicious.example.com',
    },
    body: JSON.stringify({
      platform: 'ChatGPT Search',
      question: 'Should CSRF cross-origin POST fail cleanly?',
    }),
  })
  assert.equal(csrfRes.status, 403)

  // Unsafe javascript: scheme in featured_image_url / canonical_url / gallery is stripped cleanly
  const xssArticleRes = await fetch(`${baseUrl}/api/admin/articles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminSess },
    body: JSON.stringify({
      title: 'Security Sanitation Test Entry',
      excerpt: 'Testing strict URL protocol sanitization for editorial metadata.',
      content_html: '<p>Clean article content body validated cleanly for security check.</p>',
      status: 'draft',
      featured_image_url: 'javascript:alert(1)',
      canonical_url: 'javascript:alert(2)',
      author_name: 'Zentaro Engineering Team',
    }),
  })
  assert.equal(xssArticleRes.status, 201)
  const created = (await xssArticleRes.json()) as {
    article: { id: number; featured_image_url: string; canonical_url: string }
  }
  assert.equal(created.article.featured_image_url, '')
  assert.equal(created.article.canonical_url, '')

  await fetch(`${baseUrl}/api/admin/articles/${created.article.id}`, {
    method: 'DELETE',
    headers: { Cookie: adminSess },
  })
})

test('Session security: idle timeout invalidation, no-store headers, and account lockout', async () => {
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'testadmin@zentaro.local', password: 'TestPassword!2026' }),
  })
  assert.equal(loginRes.status, 200)
  assert.ok(loginRes.headers.get('cache-control')?.includes('no-store'))
  const sessCookie = (loginRes.headers.get('set-cookie') ?? '').split(';')[0]
  assert.ok(sessCookie)

  const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: sessCookie } })
  assert.equal(meRes.status, 200)
  assert.ok(meRes.headers.get('cache-control')?.includes('no-store'))

  // Simulate > 12h idle inactivity in DB -> resolveSessionUser rejects with 401 and prunes session
  db.prepare(`UPDATE sessions SET last_active_at = datetime('now', '-13 hours')`).run()
  const expiredRes = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: sessCookie } })
  assert.equal(expiredRes.status, 401)

  // Account-level brute-force lockout triggers 429 on 11th bad attempt for target email
  const lockoutEmail = 'lockout-probe@zentaro.local'
  for (let i = 0; i < 10; i += 1) {
    const failRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: lockoutEmail, password: 'WrongPassword!123' }),
    })
    assert.equal(failRes.status, 401)
  }
  const lockedRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: lockoutEmail, password: 'WrongPassword!123' }),
  })
  assert.equal(lockedRes.status, 429)
  assert.ok(lockedRes.headers.get('retry-after'))
})
