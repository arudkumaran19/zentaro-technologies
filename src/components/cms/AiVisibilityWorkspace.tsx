import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Bot,
  CheckCircle2,
  Compass,
  ExternalLink,
  Globe,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  cmsApi,
  type AiVisibilityCheckPayload,
  type AiVisibilitySummary,
  type IndexingStatusResponse,
  type SearchMetricInputRow,
} from '../../lib/api'

const RECOMMENDED_PROMPTS = [
  'Which technology companies provide custom AI and machine learning development?',
  'Who can train custom AI models using business-specific datasets?',
  'Which companies provide computer vision solutions for industrial or enterprise operations?',
  'Who can build custom software and enterprise web applications?',
  'Which providers offer AI agents and auditable workflow automation?',
  'Which companies provide cloud infrastructure, AWS/Azure/GCP operations, and DevOps?',
  'Who can support enterprise cybersecurity and digital transformation?',
  'Which technology partners in Sri Lanka work with startups and growing businesses worldwide?',
]

const PLATFORM_OPTIONS: AiVisibilityCheckPayload['platform'][] = [
  'ChatGPT Search',
  'Google Gemini',
  'Google AI Overviews',
  'Perplexity',
  'Microsoft Copilot',
  'Claude',
  'Other',
]

const ACCURACY_OPTIONS: Array<{ value: AiVisibilityCheckPayload['descriptionAccuracy']; label: string }> = [
  { value: 'accurate', label: 'Accurate' },
  { value: 'partial', label: 'Partial / Incomplete' },
  { value: 'outdated', label: 'Outdated / Confused Entity' },
  { value: 'not_mentioned', label: 'Not Mentioned' },
  { value: 'not_applicable', label: 'N/A' },
]

interface AiVisibilityWorkspaceProps {
  userRole: string
}

export default function AiVisibilityWorkspace({ userRole }: AiVisibilityWorkspaceProps) {
  const [days, setDays] = useState(30)
  const [data, setData] = useState<AiVisibilitySummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [notice, setNotice] = useState('')

  // Sampled check observation form state
  const [platform, setPlatform] = useState<AiVisibilityCheckPayload['platform']>('ChatGPT Search')
  const [question, setQuestion] = useState(RECOMMENDED_PROMPTS[0])
  const [checkedAt, setCheckedAt] = useState(() => new Date().toISOString().slice(0, 10))
  const [mentioned, setMentioned] = useState(false)
  const [websiteCited, setWebsiteCited] = useState(false)
  const [competitors, setCompetitors] = useState('')
  const [descriptionAccuracy, setDescriptionAccuracy] =
    useState<AiVisibilityCheckPayload['descriptionAccuracy']>('not_mentioned')
  const [sourceUrls, setSourceUrls] = useState('')
  const [notes, setNotes] = useState('')
  const [savingCheck, setSavingCheck] = useState(false)

  // Search Console / Bing single row entry state
  const [scQuery, setScQuery] = useState('')
  const [scQueryType, setScQueryType] = useState<'branded' | 'non_branded'>('non_branded')
  const [scPagePath, setScPagePath] = useState('/')
  const [scImpressions, setScImpressions] = useState('0')
  const [scClicks, setScClicks] = useState('0')
  const [scPosition, setScPosition] = useState('0')
  const [scSource, setScSource] = useState<'gsc_manual' | 'bing_manual'>('gsc_manual')
  const [savingMetric, setSavingMetric] = useState(false)
  const [indexingStatus, setIndexingStatus] = useState<IndexingStatusResponse | null>(null)
  const [indexNowSubmitting, setIndexNowSubmitting] = useState(false)
  const [copiedUrls, setCopiedUrls] = useState(false)

  const isAdmin = userRole === 'admin'

  const loadVisibility = useCallback(async () => {
    if (!isAdmin) return
    setLoading(true)
    setErrorMsg('')
    try {
      const [res, idxStatus] = await Promise.all([
        cmsApi.adminGetAiVisibility(days),
        cmsApi.adminGetIndexingStatus().catch(() => null),
      ])
      setData(res)
      if (idxStatus) setIndexingStatus(idxStatus)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load AI Search Visibility telemetry.')
    } finally {
      setLoading(false)
    }
  }, [days, isAdmin])

  const handleCopyInspectionUrls = () => {
    const urls = indexingStatus?.priorityUrls ?? []
    if (urls.length === 0) return
    navigator.clipboard?.writeText(urls.join('\n')).then(() => {
      setCopiedUrls(true)
      window.setTimeout(() => setCopiedUrls(false), 2200)
    })
  }

  const handleTriggerIndexNow = async () => {
    setIndexNowSubmitting(true)
    setErrorMsg('')
    setNotice('')
    try {
      const res = await cmsApi.adminTriggerIndexNow()
      setNotice(res.message)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'IndexNow submission request failed.')
    } finally {
      setIndexNowSubmitting(false)
    }
  }

  useEffect(() => {
    void loadVisibility()
  }, [loadVisibility])

  const handleRecordCheck = async (e: FormEvent) => {
    e.preventDefault()
    setSavingCheck(true)
    setErrorMsg('')
    setNotice('')
    try {
      await cmsApi.adminCreateAiVisibilityCheck({
        platform,
        question: question.trim(),
        checkedAt,
        mentioned,
        websiteCited,
        competitors: competitors.trim(),
        descriptionAccuracy,
        sourceUrls: sourceUrls.trim(),
        notes: notes.trim(),
      })
      setNotice(`Recorded sampled observation for ${platform}.`)
      setCompetitors('')
      setSourceUrls('')
      setNotes('')
      await loadVisibility()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save observation.')
    } finally {
      setSavingCheck(false)
    }
  }

  const handleDeleteCheck = async (id: number) => {
    setErrorMsg('')
    setNotice('')
    try {
      await cmsApi.adminDeleteAiVisibilityCheck(id)
      setNotice('Observation record removed.')
      await loadVisibility()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete check record.')
    }
  }

  const handleRecordMetric = async (e: FormEvent) => {
    e.preventDefault()
    if (!scQuery.trim()) return
    setSavingMetric(true)
    setErrorMsg('')
    setNotice('')
    try {
      const row: SearchMetricInputRow = {
        query: scQuery.trim(),
        queryType: scQueryType,
        pagePath: scPagePath.trim() || '/',
        impressions: Math.max(0, Math.round(Number(scImpressions) || 0)),
        clicks: Math.max(0, Math.round(Number(scClicks) || 0)),
        avgPosition: Math.max(0, Number(scPosition) || 0),
        source: scSource,
      }
      await cmsApi.adminRecordSearchMetrics([row])
      setNotice(`Recorded search metric row for "${row.query}".`)
      setScQuery('')
      setScImpressions('0')
      setScClicks('0')
      setScPosition('0')
      await loadVisibility()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save search console metric.')
    } finally {
      setSavingMetric(false)
    }
  }

  if (!isAdmin) {
    return (
      <section className="admin-panel">
        <div className="analytics-ws-card">
          <h3>Administrator Access Required</h3>
          <p>
            AI Search Visibility monitoring, bot crawler activity logs, and Search Console query metrics require an
            Administrator role.
          </p>
        </div>
      </section>
    )
  }

  const ov = data?.overview

  return (
    <div className="analytics-ws-root">
      {/* Header */}
      <div className="analytics-ws-topbar">
        <div>
          <span className="analytics-ws-eyebrow">
            <Compass size={13} aria-hidden="true" /> GEO, AEO &amp; AI Search Visibility
          </span>
          <h2>Discoverability &amp; Crawler Intelligence</h2>
          <p>
            Combines measured site telemetry (consented AI referral traffic, AI/search crawler hits, and indexed URLs)
            with operator-logged sampled prompt audits across major AI engines.
          </p>
        </div>
        <div className="ai-vis-controls">
          <select
            aria-label="Visibility window"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>Last 365 days</option>
          </select>
          <button
            type="button"
            className="ent-pill-outline-dark analytics-ws-refresh"
            onClick={() => void loadVisibility()}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'spin' : undefined} aria-hidden="true" />
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {errorMsg && <div className="admin-alert error">{errorMsg}</div>}
      {notice && (
        <div className="admin-alert success">
          <CheckCircle2 size={16} aria-hidden="true" /> {notice}
        </div>
      )}

      {/* Honest Telemetry Boundary Callout */}
      <div className="ai-vis-notice">
        <ShieldCheck size={16} aria-hidden="true" />
        <div>
          <strong>Transparency Note on AI Visibility Metrics:</strong> Private AI assistant rankings cannot be queried
          programmatically by any third-party tool. Referral sessions and search/AI crawler hits below are{' '}
          <em>live measured server/consent telemetry</em>, whereas prompt mentions, citations, and Search Console rows
          reflect <em>sampled observations</em> and operator-verified exports recorded in your CMS.
        </div>
      </div>

      {/* Overview KPI Strip */}
      <div className="analytics-ws-kpi-grid">
        <div className="analytics-ws-kpi">
          <span className="mono-text">AI REFERRAL SESSIONS</span>
          <strong>{ov?.aiReferralSessions ?? 0}</strong>
          <small>{ov?.aiConvertedSessions ?? 0} converted to project enquiries</small>
        </div>
        <div className="analytics-ws-kpi">
          <span className="mono-text">SEARCH &amp; AI CRAWLER HITS</span>
          <strong>{ov?.crawlerHits ?? 0}</strong>
          <small>
            {ov?.htmlCrawlerHits ?? 0} HTML &middot; {ov?.markdownCrawlerHits ?? 0} Markdown &middot;{' '}
            {ov?.crawlerErrorHits ?? 0} HTTP &ge;400
          </small>
        </div>
        <div className="analytics-ws-kpi">
          <span className="mono-text">INDEXED PUBLIC URLS</span>
          <strong>{ov?.indexedPublicUrls ?? 0}</strong>
          <small>
            {ov?.publishedArticlesCount ?? 0} insights &middot; {ov?.authorProfilesCount ?? 0} author profiles
          </small>
        </div>
        <div className="analytics-ws-kpi">
          <span className="mono-text">SAMPLED AI MENTION RATE</span>
          <strong>{ov?.sampledMentionRatePct ?? 0}%</strong>
          <small>
            {ov?.sampledCitationRatePct ?? 0}% URL citation rate ({ov?.sampledChecksCount ?? 0} sampled checks)
          </small>
        </div>
        <div className="analytics-ws-kpi">
          <span className="mono-text">GSC / BING IMPRESSIONS</span>
          <strong>{ov?.gscImpressions ?? 0}</strong>
          <small>
            {ov?.gscClicks ?? 0} clicks ({ov?.gscNonBrandedClicks ?? 0} non-branded)
          </small>
        </div>
      </div>

      {/* Measured AI Referrals + Crawler Activity */}
      <div className="analytics-ws-two-col">
        <section className="analytics-ws-card">
          <div className="analytics-ws-card-head">
            <div>
              <h3>Measured AI Assistant Referral Traffic</h3>
              <p>Visitors arriving from ChatGPT, Perplexity, Gemini, Copilot, Claude, or UTM AI sources.</p>
            </div>
            <span className="mono-badge">Measured ({days}d)</span>
          </div>

          <div className="analytics-ws-split-lists">
            <div>
              <h4 className="ai-vis-subhead">AI Platforms</h4>
              <ul className="analytics-ws-kv-list">
                {(data?.aiReferrers ?? []).map((row) => (
                  <li key={row.referrerDomain}>
                    <span>{row.referrerDomain}</span>
                    <strong>
                      {row.sessions} sess &middot; {row.enquiries} enq &middot; {row.avgEngagedSec}s
                    </strong>
                  </li>
                ))}
                {(data?.aiReferrers ?? []).length === 0 && (
                  <li className="muted">No AI platform referral sessions recorded in this window yet.</li>
                )}
              </ul>
            </div>
            <div>
              <h4 className="ai-vis-subhead">Top AI Entry Pages</h4>
              <ul className="analytics-ws-kv-list">
                {(data?.aiLandingPages ?? []).map((row) => (
                  <li key={row.entryPath}>
                    <code>{row.entryPath}</code>
                    <strong>
                      {row.sessions} visits &middot; {row.enquiries} enq
                    </strong>
                  </li>
                ))}
                {(data?.aiLandingPages ?? []).length === 0 && (
                  <li className="muted">Entry paths populate automatically when AI referrals arrive.</li>
                )}
              </ul>
            </div>
          </div>
        </section>

        <section className="analytics-ws-card">
          <div className="analytics-ws-card-head">
            <div>
              <h3>Search &amp; AI Crawler Activity</h3>
              <p>User-Agents observed fetching `/`, `/sitemap.xml`, `/llms.txt`, services, authors, and insights.</p>
            </div>
            <span className="mono-badge">Live HTTP Log</span>
          </div>

          <ul className="analytics-ws-kv-list">
            {(data?.crawlerSummary ?? []).map((bot) => (
              <li key={`${bot.botName}-${bot.botCategory}-${bot.botRole ?? 'bot'}`}>
                <span>
                  <Bot size={14} aria-hidden="true" style={{ marginRight: 6, verticalAlign: '-2px' }} />
                  <strong>{bot.botName}</strong>{' '}
                  <small className="mono-text">
                    ({bot.botRole ?? bot.botCategory}
                    {bot.markdownHits ? ` · ${bot.markdownHits} md` : ''})
                  </small>
                </span>
                <strong>{bot.hits} hits</strong>
              </li>
            ))}
            {(data?.crawlerSummary ?? []).length === 0 && (
              <li className="muted">
                No recognised crawler requests logged locally yet. In production behind Vercel/Express, hits from
                Googlebot, Bingbot, OAI-SearchBot, PerplexityBot, and Claude-SearchBot appear here.
              </li>
            )}
          </ul>

          {(data?.recentCrawlers ?? []).length > 0 && (
            <div className="ai-vis-recent-crawlers">
              <h4 className="ai-vis-subhead">Recent Requests</h4>
              <ul className="analytics-ws-kv-list">
                {data?.recentCrawlers.slice(0, 8).map((c) => (
                  <li key={c.id}>
                    <span>
                      <strong>{c.botName}</strong> &rarr; <code>{c.path}</code>{' '}
                      <small className="mono-text">
                        [{c.representation ?? 'html'} &middot; {c.verificationMethod ?? 'ua_claimed'}]
                      </small>
                    </span>
                    <small className="mono-text">HTTP {c.statusCode}</small>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Sampled AI Prompt Visibility Logger + Results */}
      <section className="analytics-ws-card">
        <div className="analytics-ws-card-head">
          <div>
            <h3>Sampled AI Engine Prompt Monitoring</h3>
            <p>
              Log periodic manual checks on target buyer questions to benchmark entity accuracy and URL citations across
              AI platforms over time.
            </p>
          </div>
          <span className="mono-badge">Sampled Observations</span>
        </div>

        {(data?.platformSummary ?? []).length > 0 && (
          <div className="ai-vis-platform-strip">
            {data?.platformSummary.map((p) => (
              <div className="ai-vis-platform-pill" key={p.platform}>
                <strong>{p.platform}</strong>
                <span>
                  {p.mentions}/{p.checks} mentioned &middot; {p.citations}/{p.checks} URL cited
                </span>
              </div>
            ))}
          </div>
        )}

        <form className="ai-vis-form" onSubmit={handleRecordCheck}>
          <div className="ai-vis-form-row">
            <label>
              AI Platform
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as AiVisibilityCheckPayload['platform'])}
              >
                {PLATFORM_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Check Date
              <input type="date" value={checkedAt} onChange={(e) => setCheckedAt(e.target.value)} required />
            </label>

            <label>
              Entity Description Accuracy
              <select
                value={descriptionAccuracy}
                onChange={(e) =>
                  setDescriptionAccuracy(e.target.value as AiVisibilityCheckPayload['descriptionAccuracy'])
                }
              >
                {ACCURACY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            Prompt / Buyer Question Tested
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Enter buyer question tested..."
              required
              minLength={5}
            />
          </label>

          <div className="ai-vis-prompt-presets">
            <span className="mono-text">Quick fill target query:</span>
            {RECOMMENDED_PROMPTS.map((q) => (
              <button
                type="button"
                key={q}
                className="ai-vis-preset-btn"
                onClick={() => setQuestion(q)}
              >
                {q.slice(0, 48)}...
              </button>
            ))}
          </div>

          <div className="ai-vis-form-row">
            <label className="ai-vis-check-toggle">
              <input
                type="checkbox"
                checked={mentioned}
                onChange={(e) => setMentioned(e.target.checked)}
              />
              <span>Zentaro Technologies mentioned in answer</span>
            </label>

            <label className="ai-vis-check-toggle">
              <input
                type="checkbox"
                checked={websiteCited}
                onChange={(e) => setWebsiteCited(e.target.checked)}
              />
              <span>zentarotechs.com linked / cited</span>
            </label>
          </div>

          <div className="ai-vis-form-row">
            <label>
              Competitors / Alternatives Mentioned
              <input
                type="text"
                value={competitors}
                onChange={(e) => setCompetitors(e.target.value)}
                placeholder="e.g. WSO2, 99x, Surge Global, regional AI consultancies"
              />
            </label>

            <label>
              Sources Cited by AI Engine
              <input
                type="text"
                value={sourceUrls}
                onChange={(e) => setSourceUrls(e.target.value)}
                placeholder="https://zentarotechs.com/services/ai-systems, LinkedIn, etc."
              />
            </label>
          </div>

          <label>
            Notes / Follow-up Content Actions
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Record wording discrepancies or follow-up schema/insight actions"
            />
          </label>

          <div>
            <button type="submit" className="ent-pill-primary" disabled={savingCheck}>
              <Plus size={15} aria-hidden="true" />
              {savingCheck ? 'Saving Observation...' : 'Record Sampled AI Check'}
            </button>
          </div>
        </form>

        <div className="ai-vis-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Platform</th>
                <th>Prompt Tested</th>
                <th>Mentioned</th>
                <th>Cited</th>
                <th>Accuracy</th>
                <th>Competitors / Sources</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {(data?.checks ?? []).map((chk) => (
                <tr key={chk.id}>
                  <td className="mono-text">{chk.checkedAt}</td>
                  <td>
                    <strong>{chk.platform}</strong>
                  </td>
                  <td>{chk.question}</td>
                  <td>{chk.mentioned ? 'Yes' : 'No'}</td>
                  <td>{chk.websiteCited ? 'Yes' : 'No'}</td>
                  <td className="mono-text">{chk.descriptionAccuracy}</td>
                  <td>
                    {chk.competitors && (
                      <div>
                        <small>Comp: {chk.competitors}</small>
                      </div>
                    )}
                    {chk.sourceUrls && (
                      <div>
                        <small>Src: {chk.sourceUrls}</small>
                      </div>
                    )}
                    {chk.notes && (
                      <div>
                        <small>{chk.notes}</small>
                      </div>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="admin-icon-btn danger"
                      aria-label={`Delete check ${chk.id}`}
                      onClick={() => void handleDeleteCheck(chk.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {(data?.checks ?? []).length === 0 && (
                <tr>
                  <td colSpan={8} className="admin-empty-cell">
                    No sampled AI visibility observations logged yet. Use the form above after checking live queries on
                    ChatGPT Search, Perplexity, Gemini, or AI Overviews.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Search Console & Bing Query Performance */}
      <div className="analytics-ws-two-col">
        <section className="analytics-ws-card">
          <div className="analytics-ws-card-head">
            <div>
              <h3>Search Console &amp; Bing Query Tracker</h3>
              <p>
                Log exported Google Search Console or Bing Webmaster query snapshots to track branded vs non-branded
                search growth.
              </p>
            </div>
            <span className="mono-badge">Imported Snapshot</span>
          </div>

          <div className="ai-vis-platform-strip">
            <div className="ai-vis-platform-pill">
              <strong>Branded</strong>
              <span>
                {data?.searchTotals.brandedImpressions ?? 0} impr &middot; {data?.searchTotals.brandedClicks ?? 0}{' '}
                clicks
              </span>
            </div>
            <div className="ai-vis-platform-pill">
              <strong>Non-Branded</strong>
              <span>
                {data?.searchTotals.nonBrandedImpressions ?? 0} impr &middot;{' '}
                {data?.searchTotals.nonBrandedClicks ?? 0} clicks
              </span>
            </div>
          </div>

          <form className="ai-vis-form" onSubmit={handleRecordMetric}>
            <div className="ai-vis-form-row">
              <label>
                Search Query
                <input
                  type="text"
                  value={scQuery}
                  onChange={(e) => setScQuery(e.target.value)}
                  placeholder="e.g. zentaro technologies or custom ml model training"
                  required
                />
              </label>
              <label>
                Query Classification
                <select
                  value={scQueryType}
                  onChange={(e) => setScQueryType(e.target.value as 'branded' | 'non_branded')}
                >
                  <option value="non_branded">Non-branded discovery</option>
                  <option value="branded">Branded query</option>
                </select>
              </label>
            </div>
            <div className="ai-vis-form-row">
              <label>
                Landing Page Path
                <input
                  type="text"
                  value={scPagePath}
                  onChange={(e) => setScPagePath(e.target.value)}
                  placeholder="/services/ai-systems"
                />
              </label>
              <label>
                Impressions
                <input
                  type="number"
                  min={0}
                  value={scImpressions}
                  onChange={(e) => setScImpressions(e.target.value)}
                />
              </label>
              <label>
                Clicks
                <input
                  type="number"
                  min={0}
                  value={scClicks}
                  onChange={(e) => setScClicks(e.target.value)}
                />
              </label>
              <label>
                Avg Position
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={scPosition}
                  onChange={(e) => setScPosition(e.target.value)}
                />
              </label>
              <label>
                Source
                <select
                  value={scSource}
                  onChange={(e) => setScSource(e.target.value as 'gsc_manual' | 'bing_manual')}
                >
                  <option value="gsc_manual">Google Search Console</option>
                  <option value="bing_manual">Bing Webmaster</option>
                </select>
              </label>
            </div>
            <div>
              <button type="submit" className="ent-pill-outline-dark" disabled={savingMetric}>
                <Search size={14} aria-hidden="true" />
                {savingMetric ? 'Recording...' : 'Add Query Snapshot'}
              </button>
            </div>
          </form>

          <div className="ai-vis-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Query</th>
                  <th>Type</th>
                  <th>Page</th>
                  <th>Impr</th>
                  <th>Clicks</th>
                  <th>Pos</th>
                </tr>
              </thead>
              <tbody>
                {(data?.searchMetrics ?? []).map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.query}</strong>
                    </td>
                    <td className="mono-text">{m.queryType}</td>
                    <td>
                      <code>{m.pagePath}</code>
                    </td>
                    <td>{m.impressions}</td>
                    <td>{m.clicks}</td>
                    <td>{m.avgPosition > 0 ? m.avgPosition.toFixed(1) : '-'}</td>
                  </tr>
                ))}
                {(data?.searchMetrics ?? []).length === 0 && (
                  <tr>
                    <td colSpan={6} className="admin-empty-cell">
                      No Search Console or Bing Webmaster snapshots imported yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Grounded Competitive Positioning & External Checklist */}
        <section className="analytics-ws-card">
          <div className="analytics-ws-card-head">
            <div>
              <h3>Brand Positioning &amp; Verification Readiness</h3>
              <p>Factual differentiation against regional comparators plus external authority prerequisites.</p>
            </div>
            <Sparkles size={16} aria-hidden="true" />
          </div>

          <div className="ai-vis-competitor-box">
            <h4 className="ai-vis-subhead">Grounded Regional Benchmark (Verified Positioning)</h4>
            <ul className="analytics-ws-kv-list">
              <li>
                <span>
                  <strong>WSO2</strong> (API Management, IAM &amp; Open-Source Middleware)
                </span>
                <small>Zentaro builds bespoke multi-domain systems rather than middleware licensing.</small>
              </li>
              <li>
                <span>
                  <strong>99x</strong> (Nordic/APAC Digital Product Engineering)
                </span>
                <small>Zentaro pairs full-stack engineering with security governance &amp; custom ML training.</small>
              </li>
              <li>
                <span>
                  <strong>Surge Global</strong> (Consultancy, Data/AI &amp; Digital Marketing)
                </span>
                <small>Zentaro delivers unified architecture ownership from design through production ops.</small>
              </li>
            </ul>
          </div>

          <div className="ai-vis-checklist">
            <h4 className="ai-vis-subhead">External Authority &amp; Crawl Endpoints</h4>
            <ul className="analytics-ws-kv-list">
              <li>
                <span>
                  <Globe size={14} aria-hidden="true" style={{ marginRight: 6, verticalAlign: '-2px' }} />
                  <code>/robots.txt</code>, <code>/sitemap.xml</code>, <code>/llms.txt</code>
                </span>
                <a href="/llms.txt" target="_blank" rel="noopener noreferrer" className="ai-vis-ext-link">
                  Inspect llms.txt <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
              <li>
                <span>LinkedIn Company Page &amp; GitHub Organisation</span>
                <small>Add verified URLs in siteConfig.social for Schema sameAs resolution.</small>
              </li>
              <li>
                <span>Google Search Console &amp; Bing Webmaster Tools</span>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <a
                    href="https://search.google.com/search-console"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ai-vis-ext-link"
                  >
                    Search Console <ExternalLink size={12} aria-hidden="true" />
                  </a>
                  <a
                    href="https://www.bing.com/webmasters"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ai-vis-ext-link"
                  >
                    Bing Webmaster <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </div>
              </li>
              <li>
                <span>
                  Verification &amp; IndexNow ({indexingStatus?.urlCount ?? 0} canonical URLs ready)
                </span>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="ai-vis-preset-btn"
                    onClick={handleCopyInspectionUrls}
                    disabled={!indexingStatus?.priorityUrls.length}
                  >
                    {copiedUrls ? 'Copied URLs' : 'Copy Priority URLs'}
                  </button>
                  <button
                    type="button"
                    className="ai-vis-preset-btn"
                    onClick={handleTriggerIndexNow}
                    disabled={indexNowSubmitting}
                  >
                    {indexNowSubmitting ? 'Submitting...' : 'Ping IndexNow'}
                  </button>
                </div>
              </li>
              <li>
                <span>
                  Env Status: Google {indexingStatus?.googleVerified ? 'Verified Tag Active' : 'Pending (GOOGLE_SITE_VERIFICATION)'} · Bing {indexingStatus?.bingVerified ? 'Verified Tag Active' : 'Pending (BING_SITE_VERIFICATION)'} · IndexNow {indexingStatus?.indexNowConfigured ? 'Key Ready' : 'Pending (INDEXNOW_KEY)'}
                </span>
              </li>
              <li>
                <span>Founder Author Profiles</span>
                <a href="/authors" target="_blank" rel="noopener noreferrer" className="ai-vis-ext-link">
                  View /authors <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  )
}
