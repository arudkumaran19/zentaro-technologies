import crypto from 'node:crypto'
import sanitizeHtml from 'sanitize-html'
import { serverConfig } from './config.ts'

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':')
  if (!salt || !keyHex) return false
  const derived = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(keyHex, 'hex')
  if (derived.length !== expected.length) return false
  return crypto.timingSafeEqual(derived, expected)
}

export function hashToken(rawToken: string): string {
  return crypto.createHmac('sha256', serverConfig.sessionSecret).update(rawToken).digest('hex')
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url')
}

const ALLOWED_EMBED_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
])

export function sanitizeRichText(dirtyHtml: string): string {
  return sanitizeHtml(dirtyHtml, {
    allowedTags: [
      'h2',
      'h3',
      'h4',
      'p',
      'br',
      'hr',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'blockquote',
      'ul',
      'ol',
      'li',
      'pre',
      'code',
      'table',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'th',
      'td',
      'caption',
      'a',
      'img',
      'figure',
      'figcaption',
      'iframe',
      'span',
    ],
    allowedAttributes: {
      h2: ['id'],
      h3: ['id'],
      h4: ['id'],
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      iframe: ['src', 'title', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder'],
      code: ['class'],
      pre: ['class'],
      figure: ['class'],
      th: ['colspan', 'rowspan', 'scope'],
      td: ['colspan', 'rowspan'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesAppliedToAttributes: ['href', 'src'],
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href ?? ''
        const isExternal = href.startsWith('http://') || href.startsWith('https://')
        return {
          tagName,
          attribs: {
            ...attribs,
            ...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
          },
        }
      },
      iframe: (tagName, attribs): sanitizeHtml.Tag => {
        try {
          const parsed = new URL(attribs.src ?? '')
          if (!ALLOWED_EMBED_HOSTS.has(parsed.hostname)) {
            return { tagName: 'span', attribs: {} as sanitizeHtml.Attributes, text: '' }
          }
          return {
            tagName,
            attribs: {
              src: parsed.toString(),
              title: attribs.title || 'Embedded media',
              allowfullscreen: 'true',
              frameborder: '0',
              loading: 'lazy',
            },
          }
        } catch {
          return { tagName: 'span', attribs: {} as sanitizeHtml.Attributes, text: '' }
        }
      },
    },
  })
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90)
}

export function countWords(html: string): number {
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  return plain ? plain.split(' ').length : 0
}

export function estimateReadingTimeMinutes(html: string): number {
  const words = countWords(html)
  return Math.max(1, Math.ceil(words / 210))
}

export function verifyImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    )
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    )
  }
  if (mimeType === 'image/avif') {
    return buffer.subarray(4, 8).toString('ascii') === 'ftyp'
  }
  return false
}
