import { useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import { SectionAtmosphere } from '../components/backgrounds/SectionAtmosphere'
import EnterpriseFlowDiagram from '../components/diagrams/EnterpriseFlowDiagram'
import { services } from '../data/zentaroData'

export default function ServiceDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const service = services.find((s) => s.id === slug) ?? services[0]
  const Icon = service.icon

  useEffect(() => {
    window.scrollTo({ top: 0 })
    document.title = `${service.title} — Zentaro Technologies`
  }, [service])

  return (
    <div className="ent-shell">
      <Navbar />

      <main>
        <section className="service-hero surface-obsidian">
          <SectionAtmosphere variant="obsidian-grid" />
          <div className="ent-container service-hero-inner">
            <Link className="service-back-link" to="/#capabilities">
              <ArrowLeft size={15} /> All Capabilities
            </Link>

            <div className="service-hero-grid">
              <div>
                <span className="mono-badge">
                  {service.n} · SERVICE DIVISION
                </span>
                <h1>{service.title}</h1>
                <p className="service-hero-line">{service.line}</p>
                <p className="service-hero-desc">{service.detail}</p>
                <div className="ent-hero-actions">
                  <button
                    type="button"
                    className="ent-pill-primary"
                    onClick={() => navigate('/#contact')}
                  >
                    Discuss {service.shortTitle} <ArrowRight size={16} />
                  </button>
                  <Link className="ent-pill-outline" to="/insights">
                    Read Related Insights
                  </Link>
                </div>
              </div>

              <div className="service-summary-card">
                <div className="service-summary-icon">
                  <Icon size={24} />
                </div>
                <h3>Core Technical Deliverables</h3>
                <ul>
                  {service.capabilities.map((item) => (
                    <li key={item}>
                      <CheckCircle2 size={16} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="service-outcome-box">
                  <span className="mono-text">BUSINESS VALUE</span>
                  <p>{service.value}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="ent-section surface-mist service-arch-section">
          <SectionAtmosphere variant="mist-matrix" />
          <div className="ent-container">
            <div className="ent-center-head">
              <h2>Reference Engineering Architecture</h2>
              <p>
                Interactive component topology illustrating how {service.title} connects inputs,
                governance, and dependable outcomes.
              </p>
            </div>

            <div className="service-flow-card">
              <EnterpriseFlowDiagram kind={service.diagramKind} />
            </div>

            <div className="service-division-nav">
              {services.map((item) => (
                <Link
                  key={item.id}
                  to={`/services/${item.id}`}
                  className={item.id === service.id ? 'service-nav-chip active' : 'service-nav-chip'}
                >
                  <span className="mono-num">{item.n}</span> {item.title}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
