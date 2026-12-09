export const SUPPORTED_LOCALES = [
  {
    code: 'en',
    shortCode: 'EN',
    nativeName: 'English',
    englishName: 'English',
    ogLocale: 'en_US',
    hreflang: 'en',
    primarySitemap: true,
  },
  {
    code: 'si',
    shortCode: 'SI',
    nativeName: 'සිංහල',
    englishName: 'Sinhala',
    ogLocale: 'si_LK',
    hreflang: 'si',
    primarySitemap: true,
  },
  {
    code: 'ta',
    shortCode: 'TA',
    nativeName: 'தமிழ்',
    englishName: 'Tamil',
    ogLocale: 'ta_LK',
    hreflang: 'ta',
    primarySitemap: true,
  },
  {
    code: 'ja',
    shortCode: 'JA',
    nativeName: '日本語',
    englishName: 'Japanese',
    ogLocale: 'ja_JP',
    hreflang: 'ja',
    primarySitemap: false,
  },
  {
    code: 'zh',
    shortCode: 'ZH',
    nativeName: '中文',
    englishName: 'Chinese',
    ogLocale: 'zh_CN',
    hreflang: 'zh',
    primarySitemap: false,
  },
  {
    code: 'ko',
    shortCode: 'KO',
    nativeName: '한국어',
    englishName: 'Korean',
    ogLocale: 'ko_KR',
    hreflang: 'ko',
    primarySitemap: false,
  },
  {
    code: 'es',
    shortCode: 'ES',
    nativeName: 'Español',
    englishName: 'Spanish',
    ogLocale: 'es_ES',
    hreflang: 'es',
    primarySitemap: false,
  },
  {
    code: 'no',
    shortCode: 'NO',
    nativeName: 'Norsk',
    englishName: 'Norwegian',
    ogLocale: 'nb_NO',
    hreflang: 'no',
    primarySitemap: false,
  },
  {
    code: 'it',
    shortCode: 'IT',
    nativeName: 'Italiano',
    englishName: 'Italian',
    ogLocale: 'it_IT',
    hreflang: 'it',
    primarySitemap: false,
  },
  {
    code: 'de',
    shortCode: 'DE',
    nativeName: 'Deutsch',
    englishName: 'German',
    ogLocale: 'de_DE',
    hreflang: 'de',
    primarySitemap: false,
  },
  {
    code: 'nl',
    shortCode: 'NL',
    nativeName: 'Nederlands',
    englishName: 'Dutch',
    ogLocale: 'nl_NL',
    hreflang: 'nl',
    primarySitemap: false,
  },
  {
    code: 'hi',
    shortCode: 'HI',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    ogLocale: 'hi_IN',
    hreflang: 'hi',
    primarySitemap: false,
  },
] as const

export type LocaleCode = (typeof SUPPORTED_LOCALES)[number]['code']
export type LocaleConfig = (typeof SUPPORTED_LOCALES)[number]

export const DEFAULT_LOCALE: LocaleCode = 'en'
export const LOCALE_STORAGE_KEY = 'zentaro_locale_v1'

const LOCALE_SET = new Set<string>(SUPPORTED_LOCALES.map((l) => l.code))
const LOCALE_MAP = new Map<LocaleCode, LocaleConfig>(SUPPORTED_LOCALES.map((l) => [l.code, l]))

export function isSupportedLocale(value: string | undefined | null): value is LocaleCode {
  return Boolean(value && LOCALE_SET.has(value.toLowerCase()))
}

export function normalizeLocale(value: string | undefined | null): LocaleCode {
  const clean = value?.trim().toLowerCase()
  return isSupportedLocale(clean) ? clean : DEFAULT_LOCALE
}

export function getLocaleMeta(code: LocaleCode): LocaleConfig {
  return LOCALE_MAP.get(code) ?? SUPPORTED_LOCALES[0]
}

export function extractLocaleFromPath(pathname: string): { locale: LocaleCode | null; basePath: string } {
  const clean = pathname.startsWith('/') ? pathname : `/${pathname}`
  const match = clean.match(/^\/([a-z]{2})(\/|$)(.*)$/i)
  if (match && isSupportedLocale(match[1])) {
    const locale = match[1].toLowerCase() as LocaleCode
    const rest = match[3] ? `/${match[3]}` : '/'
    return { locale, basePath: rest === '//' ? '/' : rest }
  }
  return { locale: null, basePath: clean || '/' }
}

export function buildLocalizedPath(pathOrUrl: string, locale: LocaleCode): string {
  const isDefaultLocale = locale === DEFAULT_LOCALE
  if (!pathOrUrl) return isDefaultLocale ? '/' : `/${locale}/`
  if (/^https?:\/\//i.test(pathOrUrl) || pathOrUrl.startsWith('mailto:') || pathOrUrl.startsWith('#')) {
    return pathOrUrl
  }
  const urlMatch = pathOrUrl.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/)
  const rawPath = urlMatch?.[1] || '/'
  const search = urlMatch?.[2] || ''
  const hash = urlMatch?.[3] || ''
  const { basePath } = extractLocaleFromPath(rawPath)
  if (basePath === '/admin' || basePath.startsWith('/admin/')) {
    return `${basePath}${search}${hash}`
  }
  const normalizedBase = basePath === '/' ? '/' : basePath.replace(/\/+$/, '')
  if (isDefaultLocale) {
    return `${normalizedBase}${search}${hash}`
  }
  return `/${locale}${normalizedBase}${search}${hash}`
}
