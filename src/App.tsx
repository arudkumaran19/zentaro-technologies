import { lazy, Suspense, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import HomePage from './pages/HomePage'
import { CareersPage, PrivacyPage, TermsPage } from './pages/LegalAndCareersPages'
import { useSmoothScroll } from './lib/motion'

const InsightsPage = lazy(() => import('./pages/InsightsPage'))
const ArticleDetailPage = lazy(() => import('./pages/ArticleDetailPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const ServiceDetailPage = lazy(() => import('./pages/ServiceDetailPage'))

function App() {
  const reducedMotion = Boolean(useReducedMotion())
  const [activeCapability, setActiveCapability] = useState(0)
  const [activeIndustry, setActiveIndustry] = useState(0)

  useSmoothScroll(!reducedMotion)

  return (
    <BrowserRouter>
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
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/careers" element={<CareersPage />} />
          <Route
            path="*"
            element={
              <HomePage
                activeCapability={activeCapability}
                setActiveCapability={setActiveCapability}
                activeIndustry={activeIndustry}
                setActiveIndustry={setActiveIndustry}
              />
            }
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App
