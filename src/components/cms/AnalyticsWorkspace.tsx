import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Compass,
  Filter,
  Flame,
  Globe,
  Layers,
  MousePointerClick,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Video,
} from 'lucide-react'
import {
  cmsApi,
  type AdminAuditLogRow,
  type AnalyticsFiltersQuery,
  type AnalyticsSettings,
  type AnalyticsSummary,
  type ReplayFrame,
} from '../../lib/api'

type WorkspaceSubTab =
  | 'overview'
  | 'visitors'
  | 'behaviour'
  | 'capabilities'
  | 'insights'
  | 'conversions'
  | 'replays'

const CAPABILITY_OPTIONS = [
  { slug: 'all', label: 'All capabilities' },
  { slug: 'ai-systems', label: 'AI & Intelligent Systems' },
  { slug: 'software-engineering', label: 'Software Engineering' },
  { slug: 'data-analytics', label: 'Data & Analytics' },
  { slug: 'cybersecurity', label: 'Cybersecurity' },
  { slug: 'cloud-devops', label: 'Cloud & DevOps' },
  { slug: 'digital-growth', label: 'Digital Growth' },
  { slug: 'design-consulting', label: 'Design & Consulting' },
]

function formatDuration(sec: number | null | undefined): string {
  const s = Math.max(0, Math.round(Number(sec ?? 0)))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  const rem = s % 60
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`
}

function geoBadgeLabel(source: string): string {
  if (source === 'proxy_header') return 'Proxy Geo (Approx)'
  if (source === 'timezone_approx') return 'Timezone Estimate'
  if (source === 'local_dev') return 'Local Environment'
  return 'Unknown / Unresolved'
}

interface AnalyticsWorkspaceProps {
  initialAnalytics: AnalyticsSummary | null
  userRole: string
}

export default function AnalyticsWorkspace({ initialAnalytics, userRole }: AnalyticsWorkspaceProps) {
  const [subTab, setSubTab] = useState<WorkspaceSubTab>('overview')
  const [filters, setFilters] = useState<AnalyticsFiltersQuery>({
    range: '30d',
    path: 'all',
    capability: 'all',
    device: 'all',
    country: 'all',
    channel: 'all',
  })
  const [data, setData] = useState<AnalyticsSummary | null>(initialAnalytics)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [notice, setNotice] = useState('')

  // Heatmap overlay controls
  const [heatmapKind, setHeatmapKind] = useState<'all' | 'click' | 'rage' | 'dead' | 'hover'>('all')

  // Replay player state
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const [replayLoading, setReplayLoading] = useState(false)
  const [replayFrames, setReplayFrames] = useState<ReplayFrame[]>([])
  const [replaySessionMeta, setReplaySessionMeta] = useState<Record<string, unknown> | null>(null)
  const [replayIndex, setReplayIndex] = useState(0)
  const [replayPlaying, setReplayPlaying] = useState(false)

  // Governance settings & audit logs
  const [settingsDraft, setSettingsDraft] = useState<AnalyticsSettings>({
    sessionReplayEnabled: initialAnalytics?.settings?.sessionReplayEnabled ?? true,
    collectHeatmaps: initialAnalytics?.settings?.collectHeatmaps ?? true,
    retentionDays: initialAnalytics?.settings?.retentionDays ?? 180,
    updatedBy: initialAnalytics?.settings?.updatedBy ?? '',
    updatedAt: initialAnalytics?.settings?.updatedAt ?? '',
  })
  const [savingSettings, setSavingSettings] = useState(false)
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRow[]>([])
  const [auditLoaded, setAuditLoaded] = useState(false)

  useEffect(() => {
    if (userRole === 'admin') {
      void fetchFilteredAnalytics(filters)
    }
    // Re-fetch fresh analytics whenever the workspace mounts cleanly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userRole])

  const fetchFilteredAnalytics = useCallback(async (nextFilters: AnalyticsFiltersQuery) => {
    if (userRole !== 'admin') return
    setLoading(true)
    setErrorMsg('')
    try {
      const res = await cmsApi.adminGetAnalytics(nextFilters)
      setData(res)
      if (res.settings) {
        setSettingsDraft(res.settings)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load analytics data.')
    } finally {
      setLoading(false)
    }
  }, [userRole])

  const updateFilter = <K extends keyof AnalyticsFiltersQuery>(key: K, value: AnalyticsFiltersQuery[K]) => {
    const next = { ...filters, [key]: value }
    setFilters(next)
    void fetchFilteredAnalytics(next)
  }

  const loadReplay = async (sessionId: string) => {
    setSelectedSessionId(sessionId)
    setReplayLoading(true)
    setReplayPlaying(false)
    setReplayIndex(0)
    try {
      const res = await cmsApi.adminGetReplay(sessionId)
      setReplaySessionMeta(res.session)
      setReplayFrames(res.frames || [])
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load session replay.')
    } finally {
      setReplayLoading(false)
    }
  }

  const loadAuditLogs = useCallback(async () => {
    if (userRole !== 'admin') return
    try {
      const res = await cmsApi.adminGetAuditLogs()
      setAuditLogs(res.logs || [])
      setAuditLoaded(true)
    } catch {
      // Non-fatal
    }
  }, [userRole])

  useEffect(() => {
    if (subTab === 'replays' && !auditLoaded) {
      void loadAuditLogs()
    }
  }, [subTab, auditLoaded, loadAuditLogs])

  // Replay timer playback
  useEffect(() => {
    if (!replayPlaying || replayFrames.length === 0) return
    if (replayIndex >= replayFrames.length - 1) {
      setReplayPlaying(false)
      return
    }
    const current = replayFrames[replayIndex]
    const next = replayFrames[replayIndex + 1]
    const delta = Math.min(1400, Math.max(220, Math.round((next.t - current.t) * 0.45)))
    const timer = window.setTimeout(() => {
      setReplayIndex((prev) => Math.min(replayFrames.length - 1, prev + 1))
    }, delta)
    return () => window.clearTimeout(timer)
  }, [replayPlaying, replayIndex, replayFrames])

  const handleSaveSettings = async () => {
    setSavingSettings(true)
    setNotice('')
    setErrorMsg('')
    try {
      const res = await cmsApi.adminUpdateAnalyticsSettings({
        sessionReplayEnabled: settingsDraft.sessionReplayEnabled,
        collectHeatmaps: settingsDraft.collectHeatmaps,
        retentionDays: Number(settingsDraft.retentionDays),
      })
      setSettingsDraft(res.settings)
      setNotice(
        `Privacy governance updated (${res.prunedRecords} expired records pruned under ${res.settings.retentionDays}-day policy).`,
      )
      await loadAuditLogs()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update settings.')
    } finally {
      setSavingSettings(false)
    }
  }

  const handlePurge = async (scope: 'expired' | 'replays' | 'all') => {
    const label =
      scope === 'all'
        ? 'permanently erase ALL analytics events, sessions, heatmaps and session replays'
        : scope === 'replays'
          ? 'delete all stored session replay timelines'
          : 'purge expired analytics records past your retention window'
    if (!window.confirm(`Confirm: ${label}?`)) return

    setErrorMsg('')
    setNotice('')
    try {
      const res = await cmsApi.adminPurgeAnalytics(scope)
      setNotice(`Purge complete: ${res.deletedRecords} records removed.`)
      if (scope === 'replays' || scope === 'all') {
        setSelectedSessionId(null)
        setReplayFrames([])
      }
      await fetchFilteredAnalytics(filters)
      await loadAuditLogs()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Purge operation failed.')
    }
  }

  const filteredHeatmapCells = useMemo(() => {
    const cells = data?.behaviour?.heatmap?.cells ?? []
    const byCoord = new Map<string, { gx: number; gy: number; hits: number; kinds: Set<string> }>()
    for (const c of cells) {
      if (heatmapKind !== 'all' && c.kind !== heatmapKind) continue
      const key = `${c.gx}:${c.gy}`
      const existing = byCoord.get(key)
      if (existing) {
        existing.hits += c.hits
        existing.kinds.add(c.kind)
      } else {
        byCoord.set(key, { gx: c.gx, gy: c.gy, hits: c.hits, kinds: new Set([c.kind]) })
      }
    }
    const list = Array.from(byCoord.values())
    const maxHits = list.reduce((m, c) => Math.max(m, c.hits), 1)
    return { list, maxHits }
  }, [data?.behaviour?.heatmap?.cells, heatmapKind])

  if (userRole !== 'admin') {
    return (
      <section className="admin-panel">
        <div className="analytics-ws-restricted">
          <ShieldCheck size={28} aria-hidden="true" />
          <div>
            <h3>Administrator Access Required</h3>
            <p>
              Visitor intelligence, masked session replays, and governance audit logs are restricted to authorised
              Zentaro administrators (`admin` role) to safeguard visitor privacy.
            </p>
          </div>
        </div>
      </section>
    )
  }

  const ov = data?.overview
  const vis = data?.visitors
  const beh = data?.behaviour
  const conv = data?.conversions
  const caps = data?.capabilities ?? []
  const ins = data?.insightsContent
  const replays = data?.replays ?? []
  const recs = data?.intelligence ?? []

  const activeFrame = replayFrames[replayIndex] ?? null
  const trailFrames = replayFrames.slice(Math.max(0, replayIndex - 10), replayIndex + 1)
  const maxTrendSessions = Math.max(1, ...(ov?.trendsDaily ?? []).map((d) => d.sessions))
  const maxCapScore = Math.max(1, ...caps.map((c) => c.pageViews + c.explorations * 2 + c.enquiriesCount * 5))
  const funnelMax = Math.max(
    1,
    conv?.ctaClicks ?? 0,
    conv?.formStarts ?? 0,
    conv?.formSubmissions ?? 0,
  )

  return (
    <section className="admin-panel analytics-ws-root">
      <div className="analytics-ws-topbar">
        <div>
          <span className="mono-text analytics-ws-eyebrow">FIRST-PARTY VISITOR INTELLIGENCE & TELEMETRY</span>
          <h2>Analytics & Behaviour Workspace</h2>
          <p className="admin-panel-sub">
            Privacy-first session, heatmap, capability demand, and masked journey telemetry gated by visitor cookie
            consent. IP addresses are truncated via keyed HMAC and never exposed.
          </p>
        </div>
        <button
          type="button"
          className="ent-pill-outline-dark analytics-ws-refresh"
          onClick={() => void fetchFilteredAnalytics(filters)}
          disabled={loading}
          aria-busy={loading}
        >
          <RefreshCw size={15} className={loading ? 'spin' : undefined} aria-hidden="true" />
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* Multi-dimensional Filter Bar */}
      <div className="analytics-ws-filters" role="region" aria-label="Analytics filters">
        <div className="analytics-ws-filter-item">
          <label htmlFor="aws-range">
            <Filter size={12} aria-hidden="true" /> Date range
          </label>
          <select
            id="aws-range"
            value={filters.range || '30d'}
            onChange={(e) => updateFilter('range', e.target.value as AnalyticsFiltersQuery['range'])}
          >
            <option value="today">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="all">All retention</option>
          </select>
        </div>

        <div className="analytics-ws-filter-item">
          <label htmlFor="aws-path">Page path</label>
          <select
            id="aws-path"
            value={filters.path || 'all'}
            onChange={(e) => updateFilter('path', e.target.value)}
          >
            <option value="all">All pages</option>
            {(data?.filterOptions?.paths ?? []).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="analytics-ws-filter-item">
          <label htmlFor="aws-capability">Capability</label>
          <select
            id="aws-capability"
            value={filters.capability || 'all'}
            onChange={(e) => updateFilter('capability', e.target.value)}
          >
            {CAPABILITY_OPTIONS.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="analytics-ws-filter-item">
          <label htmlFor="aws-device">Device</label>
          <select
            id="aws-device"
            value={filters.device || 'all'}
            onChange={(e) => updateFilter('device', e.target.value)}
          >
            <option value="all">All devices</option>
            <option value="desktop">Desktop</option>
            <option value="mobile">Mobile</option>
            <option value="tablet">Tablet</option>
          </select>
        </div>

        <div className="analytics-ws-filter-item">
          <label htmlFor="aws-country">Country / Region</label>
          <select
            id="aws-country"
            value={filters.country || 'all'}
            onChange={(e) => updateFilter('country', e.target.value)}
          >
            <option value="all">All countries</option>
            {(data?.filterOptions?.countries ?? []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="analytics-ws-filter-item">
          <label htmlFor="aws-channel">Acquisition</label>
          <select
            id="aws-channel"
            value={filters.channel || 'all'}
            onChange={(e) => updateFilter('channel', e.target.value)}
          >
            <option value="all">All channels</option>
            {(data?.filterOptions?.channels ?? []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {errorMsg && <div className="admin-alert error">{errorMsg}</div>}
      {notice && <div className="admin-alert success">{notice}</div>}

      {/* Workspace Sub-Navigation */}
      <div className="analytics-ws-subtabs" role="tablist" aria-label="Analytics workspace sections">
        {(
          [
            ['overview', 'Overview & Insights', Activity],
            ['visitors', 'Visitor & Geo', Globe],
            ['behaviour', 'Behaviour & Heatmaps', Flame],
            ['capabilities', 'Capability Demand', Layers],
            ['insights', 'Insights Content', BookOpen],
            ['conversions', 'Conversion Funnel', TrendingUp],
            ['replays', 'Replays & Governance', Video],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={subTab === id}
            className={subTab === id ? 'analytics-ws-subtab active' : 'analytics-ws-subtab'}
            onClick={() => setSubTab(id)}
          >
            <Icon size={15} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB A: OVERVIEW & INTELLIGENT RECOMMENDATIONS */}
      {subTab === 'overview' && (
        <div className="analytics-ws-stack">
          <div className="analytics-ws-kpi-grid">
            <div className="analytics-ws-kpi is-live">
              <span className="mono-text">LIVE ACTIVE (5M)</span>
              <strong>{ov?.liveActive5m ?? 0}</strong>
              <small>Active consented sessions</small>
            </div>
            <div className="analytics-ws-kpi">
              <span className="mono-text">VISITORS TODAY</span>
              <strong>{ov?.visitorsToday ?? 0}</strong>
              <small>{ov?.sessionsToday ?? 0} sessions in last 24h</small>
            </div>
            <div className="analytics-ws-kpi">
              <span className="mono-text">UNIQUE VISITORS</span>
              <strong>{ov?.uniqueVisitors ?? 0}</strong>
              <small>
                {ov?.newVisitors ?? 0} new / {ov?.returningVisitors ?? 0} returning
              </small>
            </div>
            <div className="analytics-ws-kpi">
              <span className="mono-text">TOTAL SESSIONS</span>
              <strong>{ov?.totalSessions ?? 0}</strong>
              <small>{ov?.filteredEventsCount ?? 0} captured events</small>
            </div>
            <div className="analytics-ws-kpi">
              <span className="mono-text">ENGAGEMENT RATE</span>
              <strong>{ov?.engagementRate ?? 0}%</strong>
              <small>Active time &gt;=10s, &gt;=50% scroll, or 2+ views</small>
            </div>
            <div className="analytics-ws-kpi">
              <span className="mono-text">AVG ENGAGED TIME</span>
              <strong>{formatDuration(ov?.avgEngagedSeconds)}</strong>
              <small>Mean active tab focus duration</small>
            </div>
            <div className="analytics-ws-kpi">
              <span className="mono-text">ENQUIRY CONVERSION</span>
              <strong>{ov?.conversionRate ?? 0}%</strong>
              <small>
                {ov?.convertedSessions ?? 0} converted / {ov?.abandonedSessions ?? 0} abandoned
              </small>
            </div>
            <div className="analytics-ws-kpi">
              <span className="mono-text">AVG PEAK SCROLL</span>
              <strong>{ov?.avgScrollPct ?? 0}%</strong>
              <small>All-time raw events: {data?.totalEvents ?? 0}</small>
            </div>
          </div>

          {/* Traffic Trends SVG Chart */}
          <div className="analytics-ws-card">
            <div className="analytics-ws-card-head">
              <div>
                <h3>Traffic & Conversion Trend</h3>
                <p>Daily sessions vs enquiry conversions across the selected date window.</p>
              </div>
              <span className="mono-badge">{(ov?.trendsDaily ?? []).length} days</span>
            </div>
            {(ov?.trendsDaily ?? []).length > 0 ? (
              <div className="analytics-ws-chart-wrap">
                <svg
                  className="analytics-ws-svg-chart"
                  viewBox={`0 0 ${Math.max(400, (ov?.trendsDaily.length ?? 1) * 34)} 150`}
                  role="img"
                  aria-label="Daily sessions and conversions chart"
                >
                  {(ov?.trendsDaily ?? []).map((pt, idx) => {
                    const barW = 20
                    const x = idx * 34 + 10
                    const barH = Math.max(4, Math.round((pt.sessions / maxTrendSessions) * 108))
                    const convH = pt.conversions > 0 ? Math.max(6, Math.round((pt.conversions / maxTrendSessions) * 108)) : 0
                    return (
                      <g key={pt.day}>
                        <title>
                          {pt.day}: {pt.sessions} sessions, {pt.visitors} visitors, {pt.conversions} conversions
                        </title>
                        <rect
                          x={x}
                          y={124 - barH}
                          width={barW}
                          height={barH}
                          rx="4"
                          className="aws-chart-bar-sessions"
                        />
                        {convH > 0 && (
                          <rect
                            x={x + 4}
                            y={124 - convH}
                            width={barW - 8}
                            height={convH}
                            rx="3"
                            className="aws-chart-bar-conv"
                          />
                        )}
                        <text x={x + barW / 2} y="142" textAnchor="middle" className="aws-chart-label">
                          {pt.day.slice(5)}
                        </text>
                      </g>
                    )
                  })}
                </svg>
                <div className="analytics-ws-legend">
                  <span>
                    <i className="aws-dot sessions" /> Sessions
                  </span>
                  <span>
                    <i className="aws-dot conversions" /> Enquiry Conversions
                  </span>
                </div>
              </div>
            ) : (
              <p className="analytics-ws-empty">
                No consented sessions recorded yet for the active filters. Once visitors accept analytics cookies,
                real trends populate automatically.
              </p>
            )}
          </div>

          {/* Evidence-Based Intelligence & Recommendations */}
          <div className="analytics-ws-card">
            <div className="analytics-ws-card-head">
              <div>
                <h3>
                  <Sparkles size={17} aria-hidden="true" /> Intelligent Insights & Actionable Recommendations
                </h3>
                <p>
                  Every insight strictly separates directly measured metrics from inferred behavioural patterns. Zero
                  assumptions are fabricated.
                </p>
              </div>
            </div>
            <div className="analytics-ws-intel-grid">
              {recs.map((rec) => (
                <article key={rec.id} className={`analytics-ws-intel-card is-${rec.severity}`}>
                  <div className="analytics-ws-intel-meta">
                    <span className="mono-badge">{rec.category}</span>
                    <span className={`analytics-ws-basis is-${rec.basis}`}>
                      {rec.basis === 'measured' ? 'Measured Fact' : 'Inferred Pattern'}
                    </span>
                  </div>
                  <h4>{rec.title}</h4>
                  <p className="analytics-ws-finding">{rec.finding}</p>
                  <p className="analytics-ws-rec">
                    <strong>Action:</strong> {rec.recommendation}
                  </p>
                </article>
              ))}
            </div>
          </div>

          {/* Page Performance + Entry/Exit + Raw Events */}
          <div className="analytics-ws-two-col">
            <div className="analytics-ws-card">
              <h3>Top Pages & Dwell Time</h3>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Path</th>
                      <th>Views</th>
                      <th>Sessions</th>
                      <th>Avg Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.topPaths ?? []).map((row) => (
                      <tr key={row.path}>
                        <td className="mono-text">{row.path}</td>
                        <td>{row.count}</td>
                        <td>{row.sessions ?? '-'}</td>
                        <td className="mono-text">{formatDuration(row.avgSeconds)}</td>
                      </tr>
                    ))}
                    {(data?.topPaths ?? []).length === 0 && (
                      <tr>
                        <td colSpan={4} className="admin-empty-cell">
                          No page telemetry collected in this window.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="analytics-ws-card">
              <h3>Entry vs Exit Pages</h3>
              <div className="analytics-ws-split-lists">
                <div>
                  <span className="mono-text">TOP ENTRY PAGES</span>
                  <ul className="analytics-ws-kv-list">
                    {(ov?.entryPages ?? []).map((p) => (
                      <li key={`entry-${p.path}`}>
                        <span className="mono-text">{p.path}</span>
                        <strong>{p.count}</strong>
                      </li>
                    ))}
                    {(ov?.entryPages ?? []).length === 0 && <li className="muted">No data yet</li>}
                  </ul>
                </div>
                <div>
                  <span className="mono-text">TOP EXIT PAGES</span>
                  <ul className="analytics-ws-kv-list">
                    {(ov?.exitPages ?? []).map((p) => (
                      <li key={`exit-${p.path}`}>
                        <span className="mono-text">{p.path}</span>
                        <strong>{p.count}</strong>
                      </li>
                    ))}
                    {(ov?.exitPages ?? []).length === 0 && <li className="muted">No data yet</li>}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div className="analytics-ws-card">
            <h3>Captured Event Breakdown ({data?.totalEvents ?? 0} total stored)</h3>
            <div className="analytics-ws-event-pills">
              {(data?.byEvent ?? []).map((ev) => (
                <div key={ev.event} className="analytics-ws-event-pill">
                  <span className="mono-text">{ev.event}</span>
                  <strong>{ev.count}</strong>
                </div>
              ))}
              {(data?.byEvent ?? []).length === 0 && <p className="analytics-ws-empty">No events captured yet.</p>}
            </div>
          </div>
        </div>
      )}

      {/* TAB B: VISITOR & GEO INTELLIGENCE */}
      {subTab === 'visitors' && (
        <div className="analytics-ws-stack">
          <div className="analytics-ws-privacy-banner">
            <ShieldCheck size={18} aria-hidden="true" />
            <div>
              <strong>Privacy-Preserving Geolocation Notice:</strong> Visitor IP addresses are never stored in raw form or
              displayed in this dashboard. Geographic columns explicitly show whether location comes from reverse-proxy
              headers (approximate country/city) or non-identifying timezone inference.
            </div>
          </div>

          <div className="analytics-ws-card">
            <h3>Geographic Distribution (Approximate Location)</h3>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Country</th>
                    <th>Region / Province</th>
                    <th>City</th>
                    <th>Accuracy Basis</th>
                    <th>Sessions</th>
                    <th>Visitors</th>
                  </tr>
                </thead>
                <tbody>
                  {(vis?.countries ?? []).map((g, idx) => (
                    <tr key={`${g.country}-${g.region}-${g.city}-${idx}`}>
                      <td>
                        <strong>{g.country}</strong>
                      </td>
                      <td>{g.region || '-'}</td>
                      <td>{g.city || '-'}</td>
                      <td>
                        <span className={`analytics-ws-geo-badge is-${g.geoSource}`}>{geoBadgeLabel(g.geoSource)}</span>
                      </td>
                      <td>{g.sessions}</td>
                      <td>{g.visitors}</td>
                    </tr>
                  ))}
                  {(vis?.countries ?? []).length === 0 && (
                    <tr>
                      <td colSpan={6} className="admin-empty-cell">
                        No geographic data recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="analytics-ws-two-col">
            <div className="analytics-ws-card">
              <h3>Device & Engagement</h3>
              <ul className="analytics-ws-kv-list">
                {(vis?.devices ?? []).map((d) => (
                  <li key={d.label}>
                    <span>{d.label}</span>
                    <span className="mono-text">
                      {d.count} sessions ({formatDuration(d.avgSeconds)} avg, {d.conversions} enquiries)
                    </span>
                  </li>
                ))}
                {(vis?.devices ?? []).length === 0 && <li className="muted">No device records yet</li>}
              </ul>

              <h3 className="mt-sub">Browsers & Operating Systems</h3>
              <div className="analytics-ws-split-lists">
                <ul className="analytics-ws-kv-list">
                  {(vis?.browsers ?? []).map((b) => (
                    <li key={b.label}>
                      <span>{b.label}</span>
                      <strong>{b.count}</strong>
                    </li>
                  ))}
                </ul>
                <ul className="analytics-ws-kv-list">
                  {(vis?.operatingSystems ?? []).map((o) => (
                    <li key={o.label}>
                      <span>{o.label}</span>
                      <strong>{o.count}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="analytics-ws-card">
              <h3>Screen Resolutions, Languages & Network</h3>
              <div className="analytics-ws-split-lists">
                <div>
                  <span className="mono-text">TOP SCREEN SIZES</span>
                  <ul className="analytics-ws-kv-list">
                    {(vis?.screens ?? []).map((s) => (
                      <li key={s.label}>
                        <span className="mono-text">{s.label}</span>
                        <strong>{s.count}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <span className="mono-text">LANGUAGES & CONNECTION</span>
                  <ul className="analytics-ws-kv-list">
                    {(vis?.languages ?? []).map((l) => (
                      <li key={l.label}>
                        <span>{l.label}</span>
                        <strong>{l.count}</strong>
                      </li>
                    ))}
                    {(vis?.networks ?? []).map((n) => (
                      <li key={`net-${n.label}`}>
                        <span className="mono-text">net: {n.label}</span>
                        <strong>{n.count}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div className="analytics-ws-two-col">
            <div className="analytics-ws-card">
              <h3>Traffic Acquisition Channels</h3>
              <ul className="analytics-ws-kv-list">
                {(vis?.channels ?? []).map((ch) => (
                  <li key={ch.label}>
                    <strong>{ch.label}</strong>
                    <span className="mono-text">
                      {ch.sessions} sessions ({ch.visitors} visitors, {ch.conversions} conv)
                    </span>
                  </li>
                ))}
                {(vis?.channels ?? []).length === 0 && <li className="muted">No channel attribution yet</li>}
              </ul>
            </div>

            <div className="analytics-ws-card">
              <h3>Referring Domains & UTM Campaigns</h3>
              <ul className="analytics-ws-kv-list">
                {(vis?.referrers ?? []).map((r) => (
                  <li key={r.domain}>
                    <span className="mono-text">{r.domain}</span>
                    <strong>{r.sessions} sessions</strong>
                  </li>
                ))}
                {(vis?.campaigns ?? []).map((c, i) => (
                  <li key={`${c.source}-${c.campaign}-${i}`}>
                    <span className="mono-text">
                      {c.source} / {c.medium || '-'} ({c.campaign || 'none'})
                    </span>
                    <strong>
                      {c.sessions} ({c.conversions} conv)
                    </strong>
                  </li>
                ))}
                {(vis?.referrers ?? []).length === 0 && (vis?.campaigns ?? []).length === 0 && (
                  <li className="muted">Direct traffic only so far</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB C: BEHAVIOUR & HEATMAPS */}
      {subTab === 'behaviour' && (
        <div className="analytics-ws-stack">
          <div className="analytics-ws-two-col">
            {/* Aggregated Click / Scroll Heatmap */}
            <div className="analytics-ws-card">
              <div className="analytics-ws-card-head">
                <div>
                  <h3>Aggregated Interaction Heatmap</h3>
                  <p>
                    Page: <span className="mono-text">{beh?.heatmap?.path || '/'}</span> (20 x 40 normalized bucket
                    density, zero raw mouse spam)
                  </p>
                </div>
                <div className="analytics-ws-chip-row">
                  {(['all', 'click', 'rage', 'dead', 'hover'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      className={heatmapKind === k ? 'analytics-ws-chip active' : 'analytics-ws-chip'}
                      onClick={() => setHeatmapKind(k)}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>

              <div className="analytics-ws-heatmap-stage" role="img" aria-label="Aggregated click and rage heatmap grid">
                <div className="analytics-ws-heatmap-bands" aria-hidden="true">
                  <span>0% Top / Hero</span>
                  <span>25% Fold / Story</span>
                  <span>50% Capabilities</span>
                  <span>75% FAQ / Insights</span>
                  <span>100% Contact / Footer</span>
                </div>
                <svg viewBox="0 0 200 400" className="analytics-ws-heatmap-svg">
                  {filteredHeatmapCells.list.map((c) => {
                    const ratio = c.hits / filteredHeatmapCells.maxHits
                    const isRageOrDead = c.kinds.has('rage') || c.kinds.has('dead')
                    const fill = isRageOrDead
                      ? `rgba(217, 45, 32, ${Math.min(0.92, 0.28 + ratio * 0.64)})`
                      : `rgba(52, 87, 213, ${Math.min(0.9, 0.22 + ratio * 0.68)})`
                    return (
                      <g key={`${c.gx}-${c.gy}`}>
                        <title>
                          Grid ({c.gx}, {c.gy}): {c.hits} hits [{Array.from(c.kinds).join(', ')}]
                        </title>
                        <rect
                          x={c.gx * 10 + 1}
                          y={c.gy * 10 + 1}
                          width="8"
                          height="8"
                          rx="2"
                          fill={fill}
                        />
                      </g>
                    )
                  })}
                </svg>
                {filteredHeatmapCells.list.length === 0 && (
                  <div className="analytics-ws-heatmap-empty">
                    No {heatmapKind === 'all' ? '' : `${heatmapKind} `}heatmap cells recorded for{' '}
                    {beh?.heatmap?.path || '/'}. Interact with the site after granting analytics consent.
                  </div>
                )}
              </div>
            </div>

            <div className="analytics-ws-card">
              <h3>Scroll Depth & Section Engagement</h3>
              <span className="mono-text">SCROLL MILESTONES REACHED</span>
              <div className="analytics-ws-bars">
                {(beh?.scrollDepthDistribution ?? []).map((b) => {
                  const maxB = Math.max(1, ...(beh?.scrollDepthDistribution ?? []).map((x) => x.count))
                  return (
                    <div key={b.bucket} className="analytics-ws-bar-row">
                      <span className="mono-text">{b.bucket}% depth</span>
                      <div className="analytics-ws-bar-track">
                        <div className="analytics-ws-bar-fill" style={{ width: `${Math.round((b.count / maxB) * 100)}%` }} />
                      </div>
                      <strong>{b.count}</strong>
                    </div>
                  )
                })}
                {(beh?.scrollDepthDistribution ?? []).length === 0 && (
                  <p className="analytics-ws-empty">No scroll milestones recorded yet.</p>
                )}
              </div>

              <h3 className="mt-sub">Top Sections by Dwell Time</h3>
              <ul className="analytics-ws-kv-list">
                {(beh?.topSections ?? []).map((sec) => (
                  <li key={sec.section}>
                    <span className="mono-text">#{sec.section}</span>
                    <span className="mono-text">
                      {sec.views} views, {sec.avgSeconds}s avg ({sec.totalSeconds}s total)
                    </span>
                  </li>
                ))}
                {(beh?.topSections ?? []).length === 0 && <li className="muted">No section dwell events yet</li>}
              </ul>
            </div>
          </div>

          <div className="analytics-ws-two-col">
            <div className="analytics-ws-card">
              <h3>
                <AlertTriangle size={16} aria-hidden="true" /> UX Friction: Dead & Rage Clicks
              </h3>
              <ul className="analytics-ws-kv-list">
                {(beh?.frictionElements ?? []).map((el, i) => (
                  <li key={`${el.element}-${i}`}>
                    <span>
                      <span className="mono-text">{el.path}</span>: {el.element}
                    </span>
                    <span className="analytics-ws-friction-badges">
                      {el.rageClicks > 0 && <b className="badge-rage">{el.rageClicks} rage</b>}
                      {el.deadClicks > 0 && <b className="badge-dead">{el.deadClicks} dead</b>}
                    </span>
                  </li>
                ))}
                {(beh?.frictionElements ?? []).length === 0 && (
                  <li className="muted">No dead or rage clicks detected yet.</li>
                )}
              </ul>

              <h3 className="mt-sub">CTA Hesitation Patterns (&gt;=950ms hover)</h3>
              <ul className="analytics-ws-kv-list">
                {(beh?.hesitantCtas ?? []).map((h, i) => (
                  <li key={`${h.element}-${i}`}>
                    <span>{h.element}</span>
                    <span className="mono-text">
                      {h.count}x ({h.avgHoverSec ?? 0}s hover)
                    </span>
                  </li>
                ))}
                {(beh?.hesitantCtas ?? []).length === 0 && <li className="muted">No CTA hesitation patterns yet</li>}
              </ul>
            </div>

            <div className="analytics-ws-card">
              <h3>
                <MousePointerClick size={16} aria-hidden="true" /> Most Clicked Elements & Search Queries
              </h3>
              <ul className="analytics-ws-kv-list">
                {(beh?.clickedElements ?? []).slice(0, 8).map((el, i) => (
                  <li key={`${el.element}-${i}`}>
                    <span>
                      <span className="mono-text">{el.path}</span>: {el.element}
                    </span>
                    <strong>{el.clicks}</strong>
                  </li>
                ))}
                {(beh?.clickedElements ?? []).length === 0 && <li className="muted">No clicks recorded yet</li>}
              </ul>

              <h3 className="mt-sub">
                <Compass size={16} aria-hidden="true" /> Internal Searches & Transitions
              </h3>
              <ul className="analytics-ws-kv-list">
                {(beh?.searchQueries ?? []).map((sq) => (
                  <li key={sq.query}>
                    <span>Search: "{sq.query}"</span>
                    <strong>{sq.count}</strong>
                  </li>
                ))}
                {(beh?.navTransitions ?? []).slice(0, 5).map((tr) => (
                  <li key={tr.transition}>
                    <span className="mono-text">{tr.transition}</span>
                    <strong>{tr.count}</strong>
                  </li>
                ))}
                {(beh?.externalAndDownloads ?? []).slice(0, 5).map((ed, idx) => (
                  <li key={`${ed.target}-${idx}`}>
                    <span className="mono-text">
                      {ed.event}: {ed.target}
                    </span>
                    <strong>{ed.count}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB D: 7-CAPABILITY INTELLIGENCE */}
      {subTab === 'capabilities' && (
        <div className="analytics-ws-stack">
          <div className="analytics-ws-card">
            <div className="analytics-ws-card-head">
              <div>
                <h3>Capability Demand & Conversion Intelligence</h3>
                <p>
                  Tracks reader attention, interactive tab exploration, repeat interest, and enquiry attribution across
                  all 7 Zentaro consulting practices.
                </p>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Capability Practice</th>
                    <th>Page Views</th>
                    <th>Tab Explorations</th>
                    <th>CTA Clicks</th>
                    <th>Avg Dwell</th>
                    <th>Repeat Interest</th>
                    <th>Enquiries</th>
                    <th>Demand Share</th>
                  </tr>
                </thead>
                <tbody>
                  {caps.map((cap) => {
                    const score = cap.pageViews + cap.explorations * 2 + cap.enquiriesCount * 5
                    const pct = Math.min(100, Math.round((score / maxCapScore) * 100))
                    return (
                      <tr key={cap.slug}>
                        <td>
                          <strong>{cap.name}</strong>
                          <br />
                          <small className="mono-text">/services/{cap.slug}</small>
                        </td>
                        <td>{cap.pageViews}</td>
                        <td>{cap.explorations}</td>
                        <td>{cap.ctaClicks}</td>
                        <td className="mono-text">{formatDuration(cap.avgDwellSec)}</td>
                        <td>{cap.repeatVisitors}</td>
                        <td>
                          <strong>{cap.enquiriesCount}</strong>
                        </td>
                        <td style={{ minWidth: 120 }}>
                          <div className="analytics-ws-bar-track">
                            <div className="analytics-ws-bar-fill" style={{ width: `${pct}%` }} />
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB E: INSIGHTS CONTENT, AUTHORS & CATEGORIES */}
      {subTab === 'insights' && (
        <div className="analytics-ws-stack">
          <div className="analytics-ws-card">
            <h3>Published Article Performance & Completion</h3>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Article</th>
                    <th>Author</th>
                    <th>Category</th>
                    <th>Views</th>
                    <th>Completions</th>
                    <th>Completion Rate</th>
                    <th>Avg Read</th>
                    <th>Related Clicks</th>
                  </tr>
                </thead>
                <tbody>
                  {(ins?.articles ?? []).map((art) => {
                    const rate = art.views > 0 ? Math.round((art.completions / art.views) * 100) : 0
                    return (
                      <tr key={art.id}>
                        <td>
                          <strong>{art.title}</strong>
                          <br />
                          <small className="mono-text">/insights/{art.slug}</small>
                        </td>
                        <td>{art.authorName}</td>
                        <td>{art.categoryName}</td>
                        <td>{art.views}</td>
                        <td>{art.completions}</td>
                        <td>
                          <span className={rate >= 50 ? 'status-pill status-published' : 'status-pill'}>
                            {rate}%
                          </span>
                        </td>
                        <td className="mono-text">{formatDuration(art.avgReadSec)}</td>
                        <td>{art.relatedClicks}</td>
                      </tr>
                    )
                  })}
                  {(ins?.articles ?? []).length === 0 && (
                    <tr>
                      <td colSpan={8} className="admin-empty-cell">
                        No published insights found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="analytics-ws-two-col">
            <div className="analytics-ws-card">
              <h3>Author Performance</h3>
              <ul className="analytics-ws-kv-list">
                {(ins?.authors ?? []).map((a) => (
                  <li key={a.author}>
                    <span>
                      <strong>{a.author}</strong> ({a.articles} posts)
                    </span>
                    <span className="mono-text">
                      {a.views} views / {a.completions} completed
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="analytics-ws-card">
              <h3>Category Performance</h3>
              <ul className="analytics-ws-kv-list">
                {(ins?.categories ?? []).map((c) => (
                  <li key={c.category}>
                    <span>
                      <strong>{c.category}</strong> ({c.articles} posts)
                    </span>
                    <span className="mono-text">
                      {c.views} views / {c.completions} completed
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB F: CONVERSION & FORM ABANDONMENT FUNNEL */}
      {subTab === 'conversions' && (
        <div className="analytics-ws-stack">
          <div className="analytics-ws-card">
            <h3>Enquiry Conversion Funnel</h3>
            <div className="analytics-ws-bars">
              {[
                { label: 'CTA Clicks (Intent)', value: conv?.ctaClicks ?? 0, tone: 'cobalt' },
                { label: 'Contact Form Started', value: conv?.formStarts ?? 0, tone: 'cobalt' },
                { label: 'Validation Errors Triggered', value: conv?.validationErrors ?? 0, tone: 'amber' },
                { label: 'Abandoned Before Submit', value: conv?.formAbandons ?? 0, tone: 'danger' },
                { label: 'Completed Enquiry Submissions', value: conv?.formSubmissions ?? 0, tone: 'success' },
              ].map((step) => (
                <div key={step.label} className="analytics-ws-bar-row">
                  <span>{step.label}</span>
                  <div className="analytics-ws-bar-track">
                    <div
                      className={`analytics-ws-bar-fill is-${step.tone}`}
                      style={{ width: `${Math.min(100, Math.round((step.value / funnelMax) * 100))}%` }}
                    />
                  </div>
                  <strong>{step.value}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="analytics-ws-two-col">
            <div className="analytics-ws-card">
              <h3>Validation Friction by Field & Enquiry Mix</h3>
              <ul className="analytics-ws-kv-list">
                {(conv?.validationByField ?? []).map((f) => (
                  <li key={f.field}>
                    <span className="mono-text">field: {f.field}</span>
                    <strong>{f.count} errors</strong>
                  </li>
                ))}
                {(conv?.validationByField ?? []).length === 0 && (
                  <li className="muted">No form validation errors recorded</li>
                )}
              </ul>

              <h3 className="mt-sub">Enquiries by Service Interest</h3>
              <ul className="analytics-ws-kv-list">
                {(conv?.enquiryByService ?? []).map((s) => (
                  <li key={s.service}>
                    <span>{s.service}</span>
                    <strong>{s.count}</strong>
                  </li>
                ))}
                {(conv?.enquiryByService ?? []).length === 0 && <li className="muted">No service enquiries in period</li>}
              </ul>
            </div>

            <div className="analytics-ws-card">
              <h3>Observed Conversion Journeys</h3>
              <ul className="analytics-ws-kv-list">
                {(conv?.conversionPaths ?? []).map((cp, i) => (
                  <li key={i}>
                    <span className="mono-text">{cp.journey}</span>
                    <small>
                      {cp.channel} / {cp.country}
                    </small>
                  </li>
                ))}
                {(conv?.conversionPaths ?? []).length === 0 && (
                  <li className="muted">No completed conversion paths captured in this window.</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB G: SESSION REPLAYS & PRIVACY GOVERNANCE */}
      {subTab === 'replays' && (
        <div className="analytics-ws-stack">
          <div className="analytics-ws-privacy-banner">
            <ShieldCheck size={18} aria-hidden="true" />
            <div>
              <strong>Strict Replay Masking Active:</strong> Session playback reconstructs navigation, viewport scroll
              depth, normalized click/rage/dead coordinates, and form stages only. Passwords, text inputs, clipboard
              events, and PII are never transmitted or stored.
            </div>
          </div>

          <div className="analytics-ws-replay-layout">
            {/* Session list */}
            <div className="analytics-ws-card">
              <h3>Consented Session Timelines ({replays.length})</h3>
              <div className="analytics-ws-replay-list">
                {replays.map((rp) => (
                  <button
                    key={rp.sessionId}
                    type="button"
                    className={
                      selectedSessionId === rp.sessionId ? 'analytics-ws-replay-item active' : 'analytics-ws-replay-item'
                    }
                    onClick={() => void loadReplay(rp.sessionId)}
                  >
                    <div className="analytics-ws-replay-item-top">
                      <span className="mono-text">{rp.sessionId.slice(0, 12)}</span>
                      <span className="mono-badge">{rp.frameCount} frames</span>
                    </div>
                    <small>
                      {rp.entryPath} &rarr; {rp.exitPath}
                    </small>
                    <small className="mono-text">
                      {rp.deviceType} / {rp.browser} / {rp.country} / {formatDuration(Math.round(rp.engagedMs / 1000))}
                    </small>
                    <div className="analytics-ws-replay-flags">
                      <span>{rp.maxScrollPct}% scroll</span>
                      {rp.converted > 0 && <b className="flag-conv">Enquiry</b>}
                      {rp.abandonedEnquiry > 0 && <b className="flag-abn">Abandoned</b>}
                    </div>
                  </button>
                ))}
                {replays.length === 0 && (
                  <p className="analytics-ws-empty">No consented replay timelines recorded yet.</p>
                )}
              </div>
            </div>

            {/* Structured Timeline Stage Player */}
            <div className="analytics-ws-card">
              <h3>Structured Privacy-Safe Replay Stage</h3>
              {!selectedSessionId && (
                <p className="analytics-ws-empty">Select a session on the left to inspect its masked interaction flow.</p>
              )}
              {replayLoading && <p className="admin-loading">Loading session timeline...</p>}
              {selectedSessionId && !replayLoading && replayFrames.length > 0 && (
                <div className="analytics-ws-player">
                  <div className="analytics-ws-player-controls">
                    <button
                      type="button"
                      className="ent-pill-primary"
                      onClick={() => setReplayPlaying((p) => !p)}
                    >
                      {replayPlaying ? <Pause size={15} /> : <Play size={15} />}
                      {replayPlaying ? 'Pause' : 'Play'}
                    </button>
                    <button
                      type="button"
                      className="ent-pill-outline-dark"
                      onClick={() => {
                        setReplayPlaying(false)
                        setReplayIndex(0)
                      }}
                    >
                      <RotateCcw size={14} /> Restart
                    </button>
                    <input
                      type="range"
                      aria-label="Replay frame scrubber"
                      min={0}
                      max={Math.max(0, replayFrames.length - 1)}
                      value={replayIndex}
                      onChange={(e) => {
                        setReplayPlaying(false)
                        setReplayIndex(Number(e.target.value))
                      }}
                    />
                    <span className="mono-text">
                      Frame {replayIndex + 1} / {replayFrames.length} (+
                      {Math.round((activeFrame?.t ?? 0) / 1000)}s)
                    </span>
                  </div>

                  {activeFrame && (
                    <div className="analytics-ws-stage-box">
                      <div className="analytics-ws-stage-hud mono-text">
                        <span>PATH: {activeFrame.path}</span>
                        <span>
                          VIEWPORT: {activeFrame.viewportW}x{activeFrame.viewportH}
                        </span>
                        <span>
                          SCROLL: {activeFrame.scrollY}px / {activeFrame.maxScrollY}px
                        </span>
                        <span>EVENT: {activeFrame.type}</span>
                      </div>
                      <div className="analytics-ws-stage-canvas">
                        <div className="analytics-ws-stage-band">
                          <strong>Active Section:</strong> {activeFrame.section || 'top'}
                          {activeFrame.label && <span> &middot; Element: {activeFrame.label}</span>}
                        </div>
                        <div
                          className="analytics-ws-stage-scrollline"
                          style={{
                            top: `${Math.min(95, Math.round((activeFrame.scrollY / Math.max(1, activeFrame.maxScrollY)) * 100))}%`,
                          }}
                        />
                        {trailFrames.map((fr, idx) => {
                          if (fr.xPct === null || fr.yPct === null) return null
                          const isCurrent = idx === trailFrames.length - 1
                          const cls =
                            fr.type === 'rage_click'
                              ? 'is-rage'
                              : fr.type === 'dead_click'
                                ? 'is-dead'
                                : 'is-click'
                          return (
                            <span
                              key={`${fr.t}-${idx}`}
                              className={`analytics-ws-stage-dot ${cls} ${isCurrent ? 'is-now' : ''}`}
                              style={{ left: `${fr.xPct}%`, top: `${fr.yPct}%` }}
                              title={`${fr.type} @ (${fr.xPct}%, ${fr.yPct}%) ${fr.label}`}
                            />
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {replaySessionMeta && (
                    <div className="analytics-ws-stage-meta mono-text">
                      Channel: {String(replaySessionMeta.acquisition_channel ?? 'Direct')} &middot; Device:{' '}
                      {String(replaySessionMeta.device_type ?? 'unknown')} &middot; Country:{' '}
                      {String(replaySessionMeta.country ?? 'Unknown')} ({String(replaySessionMeta.geo_source ?? 'unknown')})
                    </div>
                  )}

                  <div className="analytics-ws-timeline-log">
                    {replayFrames.map((fr, idx) => (
                      <button
                        key={`${fr.t}-${idx}`}
                        type="button"
                        className={idx === replayIndex ? 'active' : undefined}
                        onClick={() => {
                          setReplayPlaying(false)
                          setReplayIndex(idx)
                        }}
                      >
                        <span className="mono-text">{Math.round(fr.t / 1000)}s</span>
                        <b>{fr.type}</b>
                        <span>{fr.label || fr.path}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {selectedSessionId && !replayLoading && replayFrames.length === 0 && (
                <p className="analytics-ws-empty">This session has no replay frames recorded.</p>
              )}
            </div>
          </div>

          {/* Governance Settings & Admin Audit Log */}
          <div className="analytics-ws-two-col">
            <div className="analytics-ws-card">
              <h3>Telemetry Governance & Retention</h3>
              <div className="analytics-ws-gov-form">
                <label className="admin-checkbox-row">
                  <input
                    type="checkbox"
                    checked={settingsDraft.sessionReplayEnabled}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, sessionReplayEnabled: e.target.checked }))
                    }
                  />
                  <span>Enable privacy-masked session replay (consent-gated)</span>
                </label>

                <label className="admin-checkbox-row">
                  <input
                    type="checkbox"
                    checked={settingsDraft.collectHeatmaps}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, collectHeatmaps: e.target.checked }))}
                  />
                  <span>Enable aggregated click, rage & dead heatmap buckets</span>
                </label>

                <label className="analytics-ws-retention-field">
                  <span>Data Retention Window (30 to 730 days)</span>
                  <input
                    type="number"
                    min={30}
                    max={730}
                    value={settingsDraft.retentionDays}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({
                        ...s,
                        retentionDays: Math.min(730, Math.max(30, Number(e.target.value) || 180)),
                      }))
                    }
                  />
                </label>

                <div className="analytics-ws-gov-actions">
                  <button
                    type="button"
                    className="ent-pill-primary"
                    disabled={savingSettings}
                    onClick={() => void handleSaveSettings()}
                  >
                    {savingSettings ? 'Saving...' : 'Save Policy & Prune Expired'}
                  </button>
                  <button
                    type="button"
                    className="ent-pill-outline-dark"
                    onClick={() => void handlePurge('expired')}
                  >
                    Prune Expired Now
                  </button>
                  <button
                    type="button"
                    className="ent-pill-outline-dark is-danger"
                    onClick={() => void handlePurge('replays')}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Clear Replays
                  </button>
                  <button
                    type="button"
                    className="ent-pill-outline-dark is-danger"
                    onClick={() => void handlePurge('all')}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Wipe All Telemetry
                  </button>
                </div>
              </div>
            </div>

            <div className="analytics-ws-card">
              <div className="analytics-ws-card-head">
                <h3>Administrative Security Audit Log</h3>
                <button type="button" className="analytics-ws-chip" onClick={() => void loadAuditLogs()}>
                  Reload
                </button>
              </div>
              <div className="admin-table-wrap" style={{ maxHeight: 320, overflowY: 'auto' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>User</th>
                      <th>Action</th>
                      <th>Resource</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="mono-text">{new Date(log.created_at).toLocaleString()}</td>
                        <td className="mono-text">{log.user_email || '-'}</td>
                        <td>
                          <span className="mono-badge">{log.action}</span>
                        </td>
                        <td className="mono-text">
                          {log.resource_type}
                          {log.resource_id ? `#${log.resource_id}` : ''}
                        </td>
                      </tr>
                    ))}
                    {auditLogs.length === 0 && (
                      <tr>
                        <td colSpan={4} className="admin-empty-cell">
                          No audit log entries recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
