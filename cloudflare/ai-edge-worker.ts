/**
 * Zentaro Technologies - Cloudflare Edge AI-Ready Delivery Worker (Reference)
 *
 * Awaiting explicit deployment approval before attaching to zentarotechs.com/*.
 * Responsibilities:
 * 1. Separate edge cache keys cleanly between text/html and text/markdown (Vary: Accept).
 * 2. Route Accept: text/markdown requests on public routes to /api/ai-markdown?path=...
 *    so static SPA origins never poison Markdown responses or vice versa.
 * 3. Never cache or transform /admin, /api/*, or /uploads/*.
 * 4. Classify Web Bot Auth (RFC 9421 signatures) and claimed crawler roles for observability.
 */

export interface Env {
  ORIGIN_BASE_URL?: string
}

const BYPASS_PREFIXES = ['/admin', '/api/', '/uploads/', '/assets/']
const STATIC_ASSET_RX = /\.(js|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|webmanifest|json|xml|txt)$/i

function parseAcceptQuality(acceptHeader: string, mimeType: string): number {
  const parts = acceptHeader.toLowerCase().split(',')
  for (const part of parts) {
    const [rawMedia, ...params] = part.trim().split(';')
    if (rawMedia.trim() !== mimeType) continue
    const qParam = params.find((p) => p.trim().startsWith('q='))
    if (!qParam) return 1
    const qVal = Number(qParam.trim().slice(2))
    return Number.isFinite(qVal) ? Math.max(0, Math.min(1, qVal)) : 1
  }
  return -1
}

function prefersMarkdown(request: Request): boolean {
  const accept = request.headers.get('accept') || ''
  const mdQ = parseAcceptQuality(accept, 'text/markdown')
  if (mdQ <= 0) return false
  const htmlQ = parseAcceptQuality(accept, 'text/html')
  return mdQ >= htmlQ
}

function classifyVerification(request: Request): string {
  const hasSig =
    Boolean(request.headers.get('signature')) &&
    Boolean(request.headers.get('signature-input')) &&
    Boolean(request.headers.get('signature-agent'))
  if (hasSig) return 'rfc9421_signed'
  const ua = request.headers.get('user-agent') || ''
  if (/Googlebot|Bingbot|Applebot|OAI-SearchBot|ChatGPT-User|GPTBot|PerplexityBot|ClaudeBot|Claude-SearchBot|Claude-User/i.test(ua)) {
    return 'ua_claimed'
  }
  return 'none'
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)

    // Never negotiate or cache private/admin/API/static asset endpoints
    if (
      (request.method !== 'GET' && request.method !== 'HEAD') ||
      BYPASS_PREFIXES.some((prefix) => url.pathname === prefix || url.pathname.startsWith(prefix)) ||
      STATIC_ASSET_RX.test(url.pathname)
    ) {
      return fetch(request)
    }

    const wantsMd = prefersMarkdown(request)
    const representation = wantsMd ? 'markdown' : 'html'
    const cacheKeyUrl = new URL(url.toString())
    cacheKeyUrl.searchParams.set('__rep', representation)
    const cacheKey = new Request(cacheKeyUrl.toString(), { method: 'GET' })
    const cache = caches.default

    const cached = await cache.match(cacheKey)
    if (cached) {
      const hitHeaders = new Headers(cached.headers)
      hitHeaders.set('Vary', 'Accept')
      hitHeaders.set('X-Zentaro-Edge-Cache', 'HIT')
      return new Response(cached.body, { status: cached.status, headers: hitHeaders })
    }

    const originBase = (env.ORIGIN_BASE_URL || url.origin).replace(/\/+$/, '')
    const botVerification = classifyVerification(request)

    let upstreamResponse: Response
    if (wantsMd) {
      const mdEndpoint = `${originBase}/api/ai-markdown?path=${encodeURIComponent(url.pathname)}`
      const fwdHeaders = new Headers(request.headers)
      fwdHeaders.set('X-Zentaro-Bot-Verification', botVerification)
      upstreamResponse = await fetch(mdEndpoint, {
        method: request.method,
        headers: fwdHeaders,
      })
    } else {
      upstreamResponse = await fetch(request)
    }

    const outHeaders = new Headers(upstreamResponse.headers)
    outHeaders.set('Vary', 'Accept')
    outHeaders.set('X-Zentaro-Edge-Cache', 'MISS')
    outHeaders.set('X-Content-Type-Options', 'nosniff')
    outHeaders.set('X-Frame-Options', 'SAMEORIGIN')
    outHeaders.set('Referrer-Policy', 'strict-origin-when-cross-origin')

    const finalResponse = new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      headers: outHeaders,
    })

    if (upstreamResponse.status === 200 && request.method === 'GET' && !url.searchParams.has('preview')) {
      ctx.waitUntil(cache.put(cacheKey, finalResponse.clone()))
    }

    return finalResponse
  },
}
