import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import HomePage from './pages/HomePage'
import CareersPage from './pages/CareersPage'
import { CookiePolicyPage, PrivacyPage, TermsPage } from './pages/LegalAndCareersPages'
import CookieConsentBanner from './components/legal/CookieConsentBanner'
import GlobalTooltipLayer from './components/ui/GlobalTooltipLayer'
import { I18nProvider } from './i18n/I18nContext'
import { isSupportedLocale } from './i18n/config'
import { initConsentAwareAnalytics, trackRouteTransition } from './lib/analytics'
import { useSmoothScroll } from './lib/motion'

const InsightsPage = lazy(() => import('./pages/InsightsPage'))
const ArticleDetailPage = lazy(() => import('./pages/ArticleDetailPage'))
const AuthorPage = lazy(() => import('./pages/AuthorPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const ServiceDetailPage = lazy(() => import('./pages/ServiceDetailPage'))
const AcademyPage = lazy(() => import('./pages/AcademyPage'))
const ImpactPage = lazy(() => import('./pages/ImpactPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

function AnalyticsRouteTracker() {
  const location = useLocation()
  useEffect(() => {
    initConsentAwareAnalytics()
  }, [])
  useEffect(() => {
    trackRouteTransition(location.pathname)
  }, [location.pathname])
  return null
}

interface SharedRoutesProps {
  activeCapability: number
  setActiveCapability: React.Dispatch<React.SetStateAction<number>>
  activeIndustry: number | null
  setActiveIndustry: React.Dispatch<React.SetStateAction<number | null>>
}

function PublicRouteTree({
  activeCapability,
  setActiveCapability,
  activeIndustry,
  setActiveIndustry,
}: SharedRoutesProps) {
  return (
    <Routes>
      <Route
        index
        element={
          <HomePage
            activeCapability={activeCapability}
            setActiveCapability={setActiveCapability}
            activeIndustry={activeIndustry}
            setActiveIndustry={setActiveIndustry}
          />
        }
      />
      <Route path="services" element={<ServiceDetailPage />} />
      <Route path="services/:slug" element={<ServiceDetailPage />} />
      <Route path="insights" element={<InsightsPage />} />
      <Route path="insights/:slug" element={<ArticleDetailPage />} />
      <Route path="authors" element={<AuthorPage />} />
      <Route path="authors/:slug" element={<AuthorPage />} />
      <Route path="leadership" element={<AuthorPage />} />
      <Route path="leadership/:slug" element={<AuthorPage />} />
      <Route path="privacy-policy" element={<PrivacyPage />} />
      <Route path="cookie-policy" element={<CookiePolicyPage />} />
      <Route path="terms-and-conditions" element={<TermsPage />} />
      <Route path="privacy" element={<Navigate to="../privacy-policy" replace />} />
      <Route path="cookies" element={<Navigate to="../cookie-policy" replace />} />
      <Route path="terms" element={<Navigate to="../terms-and-conditions" replace />} />
      <Route path="careers" element={<CareersPage />} />
      <Route path="academy" element={<AcademyPage />} />
      <Route path="academy/:slug" element={<AcademyPage />} />
      <Route path="impact" element={<ImpactPage />} />
      <Route path="contact" element={<ContactPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

function LocaleScopedRoutes(props: SharedRoutesProps) {
  const { locale } = useParams()
  if (!isSupportedLocale(locale)) {
    return <NotFoundPage />
  }
  return <PublicRouteTree {...props} />
}

function App() {
  const reducedMotion = Boolean(useReducedMotion())
  const [activeCapability, setActiveCapability] = useState(0)
  const [activeIndustry, setActiveIndustry] = useState<number | null>(null)

  useSmoothScroll(!reducedMotion)

  const sharedProps: SharedRoutesProps = {
    activeCapability,
    setActiveCapability,
    activeIndustry,
    setActiveIndustry,
  }

  return (
    <BrowserRouter>
      <I18nProvider>
        <AnalyticsRouteTracker />
        <Suspense fallback={<div className="ent-shell" style={{ minHeight: '100vh' }} />}>
          <Routes>
            <Route
              path="/"
              element={
                <HomePage
                  activeCapability={activeCapability}
                  setActiveCapability={setActiveCapability}
                  activeIndustry={activeIndustry}
                  setActiveIndustry={setActiveIndustry}
                />
              }
            />
            <Route path="/services" element={<ServiceDetailPage />} />
            <Route path="/services/:slug" element={<ServiceDetailPage />} />
            <Route path="/insights" element={<InsightsPage />} />
            <Route path="/insights/:slug" element={<ArticleDetailPage />} />
            <Route path="/authors" element={<AuthorPage />} />
            <Route path="/authors/:slug" element={<AuthorPage />} />
            <Route path="/leadership" element={<AuthorPage />} />
            <Route path="/leadership/:slug" element={<AuthorPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/privacy-policy" element={<PrivacyPage />} />
            <Route path="/cookie-policy" element={<CookiePolicyPage />} />
            <Route path="/terms-and-conditions" element={<TermsPage />} />
            <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
            <Route path="/cookies" element={<Navigate to="/cookie-policy" replace />} />
            <Route path="/terms" element={<Navigate to="/terms-and-conditions" replace />} />
            <Route path="/careers" element={<CareersPage />} />
            <Route path="/academy" element={<AcademyPage />} />
            <Route path="/academy/:slug" element={<AcademyPage />} />
            <Route path="/impact" element={<ImpactPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/:locale/*" element={<LocaleScopedRoutes {...sharedProps} />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
        <CookieConsentBanner />
        <GlobalTooltipLayer />
      </I18nProvider>
    </BrowserRouter>
  )
}

export default App
