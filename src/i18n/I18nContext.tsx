import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  buildLocalizedPath,
  DEFAULT_LOCALE,
  extractLocaleFromPath,
  getLocaleMeta,
  isSupportedLocale,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  type LocaleCode,
  type LocaleConfig,
} from './config'
import { enBundle } from './bundles/en'
import type { TranslationBundle } from './types'
import { hasFunctionalConsent, subscribeConsent } from '../lib/consent'

const BUNDLE_CACHE = new Map<LocaleCode, TranslationBundle>([['en', enBundle]])

const BUNDLE_LOADERS: Record<LocaleCode, () => Promise<TranslationBundle>> = {
  en: async () => enBundle,
  si: () => import('./bundles/si').then((m) => m.siBundle),
  ta: () => import('./bundles/ta').then((m) => m.taBundle),
  ja: () => import('./bundles/ja').then((m) => m.jaBundle),
  zh: () => import('./bundles/zh').then((m) => m.zhBundle),
  ko: () => import('./bundles/ko').then((m) => m.koBundle),
  es: () => import('./bundles/es').then((m) => m.esBundle),
  no: () => import('./bundles/no').then((m) => m.noBundle),
  it: () => import('./bundles/it').then((m) => m.itBundle),
  de: () => import('./bundles/de').then((m) => m.deBundle),
  nl: () => import('./bundles/nl').then((m) => m.nlBundle),
  hi: () => import('./bundles/hi').then((m) => m.hiBundle),
}

function readStoredLocale(): LocaleCode {
  if (typeof window === 'undefined') return DEFAULT_LOCALE
  if (!hasFunctionalConsent()) return DEFAULT_LOCALE
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    if (isSupportedLocale(saved)) return saved
  } catch {
    // localStorage disabled
  }
  return DEFAULT_LOCALE
}

function clearStoredLocale() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(LOCALE_STORAGE_KEY)
  } catch {
    // ignore storage errors
  }
}

function saveStoredLocale(locale: LocaleCode) {
  if (typeof window === 'undefined') return
  if (!hasFunctionalConsent()) {
    clearStoredLocale()
    return
  }
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
  } catch {
    // ignore storage errors
  }
}

const LOCALE_FONT_FAMILIES: Partial<Record<LocaleCode, string>> = {
  si: 'Noto+Sans+Sinhala:wght@400;500;600;700',
  ta: 'Noto+Sans+Tamil:wght@400;500;600;700',
  ja: 'Noto+Sans+JP:wght@400;500;600;700',
  zh: 'Noto+Sans+SC:wght@400;500;600;700',
  ko: 'Noto+Sans+KR:wght@400;500;600;700',
  hi: 'Noto+Sans+Devanagari:wght@400;500;600;700',
}

function ensureLocaleFontLoaded(locale: LocaleCode) {
  if (typeof document === 'undefined') return
  const family = LOCALE_FONT_FAMILIES[locale]
  if (!family) return
  if (document.head.querySelector(`link[data-zentaro-locale-font="${locale}"]`)) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = `https://fonts.googleapis.com/css2?family=${family}&display=swap`
  link.setAttribute('data-zentaro-locale-font', locale)
  document.head.appendChild(link)
}

export interface I18nContextValue {
  locale: LocaleCode
  localeMeta: LocaleConfig
  supportedLocales: readonly LocaleConfig[]
  bundle: TranslationBundle
  isReady: boolean
  setLocale: (next: LocaleCode) => void
  localizePath: (pathOrUrl: string, targetLocale?: LocaleCode) => string
}

const I18nContext = createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  localeMeta: getLocaleMeta(DEFAULT_LOCALE),
  supportedLocales: SUPPORTED_LOCALES,
  bundle: enBundle,
  isReady: true,
  setLocale: () => {},
  localizePath: (p) => buildLocalizedPath(p, DEFAULT_LOCALE),
})

export function I18nProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()

  const pathCheck = extractLocaleFromPath(location.pathname)
  const initialLocale: LocaleCode = pathCheck.locale ?? readStoredLocale()

  const [locale, setLocaleState] = useState<LocaleCode>(initialLocale)
  const [bundle, setBundle] = useState<TranslationBundle>(() => BUNDLE_CACHE.get(initialLocale) ?? enBundle)
  const [isReady, setIsReady] = useState<boolean>(() => BUNDLE_CACHE.has(initialLocale))

  // Sync functional locale storage with consent state (clear immediately on withdrawal, persist if granted)
  useEffect(() => {
    return subscribeConsent((nextState) => {
      if (nextState.decided && nextState.functional) {
        saveStoredLocale(locale)
      } else {
        clearStoredLocale()
      }
    })
  }, [locale])

  // Keep state synced when route URL changes directly (e.g., direct /si/... link, browser back/forward)
  useEffect(() => {
    if (pathCheck.locale && pathCheck.locale !== locale) {
      setLocaleState(pathCheck.locale)
      saveStoredLocale(pathCheck.locale)
    }
  }, [pathCheck.locale, locale])

  // Load locale bundle, script-specific webfont, and update <html lang> / data-locale
  useEffect(() => {
    let active = true
    document.documentElement.lang = locale
    document.documentElement.setAttribute('data-locale', locale)
    ensureLocaleFontLoaded(locale)
    saveStoredLocale(locale)

    const cached = BUNDLE_CACHE.get(locale)
    if (cached) {
      setBundle(cached)
      setIsReady(true)
      return () => {
        active = false
      }
    }

    setIsReady(false)
    BUNDLE_LOADERS[locale]()
      .then((loaded) => {
        BUNDLE_CACHE.set(locale, loaded)
        if (active) {
          setBundle(loaded)
          setIsReady(true)
        }
      })
      .catch(() => {
        if (active) {
          setBundle(enBundle)
          setIsReady(true)
        }
      })

    return () => {
      active = false
    }
  }, [locale])

  const setLocale = useCallback(
    (next: LocaleCode) => {
      const targetLocale = isSupportedLocale(next) ? next : DEFAULT_LOCALE
      setLocaleState(targetLocale)
      saveStoredLocale(targetLocale)

      // Preserve current page path, query string, and hash when switching language
      const { basePath } = extractLocaleFromPath(location.pathname)
      if (basePath === '/admin' || basePath.startsWith('/admin/')) {
        return
      }
      const nextUrl = buildLocalizedPath(`${basePath}${location.search}${location.hash}`, targetLocale)
      if (nextUrl !== `${location.pathname}${location.search}${location.hash}`) {
        navigate(nextUrl, { replace: false })
      }
    },
    [location.hash, location.pathname, location.search, navigate],
  )

  const localizePath = useCallback(
    (pathOrUrl: string, targetLocale?: LocaleCode) => buildLocalizedPath(pathOrUrl, targetLocale ?? locale),
    [locale],
  )

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      localeMeta: getLocaleMeta(locale),
      supportedLocales: SUPPORTED_LOCALES,
      bundle,
      isReady,
      setLocale,
      localizePath,
    }),
    [bundle, isReady, locale, localizePath, setLocale],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext)
}
