import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, Cookie, ExternalLink, FileCheck2, Inbox, Plus, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react'
import {
  cmsApi,
  type AdminEnquiryRow,
  type AdminLegalPolicy,
  type AdminPrivacyRequestRow,
  type CookieInventoryApiItem,
  type LegalPolicyRevision,
  type LegalPolicySection,
} from '../../lib/api'

type SubSection = 'policies' | 'cookies' | 'requests' | 'enquiries'

const CATEGORY_OPTIONS: CookieInventoryApiItem['category'][] = [
  'Strictly Necessary',
  'Functional',
  'Analytics & Performance',
  'Advertising & Targeting',
]

export default function PoliciesWorkspace({ userRole }: { userRole: string }) {
  const isAdmin = userRole === 'admin'
  const [subTab, setSubTab] = useState<SubSection>('policies')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [feedback, setFeedback] = useState('')

  const [policies, setPolicies] = useState<AdminLegalPolicy[]>([])
  const [selectedSlug, setSelectedSlug] = useState<string>('privacy-policy')
  const [revisions, setRevisions] = useState<LegalPolicyRevision[]>([])

  const [draftTitle, setDraftTitle] = useState('')
  const [draftVersion, setDraftVersion] = useState('')
  const [draftEffectiveDate, setDraftEffectiveDate] = useState('')
  const [draftLastUpdatedDate, setDraftLastUpdatedDate] = useState('')
  const [draftSummaryNotice, setDraftSummaryNotice] = useState('')
  const [draftSectionsText, setDraftSectionsText] = useState('[]')
  const [publishNote, setPublishNote] = useState('')

  const [cookieItems, setCookieItems] = useState<CookieInventoryApiItem[]>([])
  const [editingCookieId, setEditingCookieId] = useState<number | null>(null)
  const [cookieForm, setCookieForm] = useState({
    name: '',
    provider: '',
    purpose: '',
    category: 'Analytics & Performance' as CookieInventoryApiItem['category'],
    storageType: 'Browser localStorage',
    duration: '',
    domain: 'First-party site origin',
    consentRequirement: 'Opt-in Analytics consent required',
    isFirstParty: true,
    isPersistent: true,
    isActive: true,
    sortOrder: 90,
  })

  const [privacyRequests, setPrivacyRequests] = useState<AdminPrivacyRequestRow[]>([])
  const [enquiries, setEnquiries] = useState<AdminEnquiryRow[]>([])

  const syncPolicyForm = useCallback((policy: AdminLegalPolicy) => {
    setDraftTitle(policy.draftTitle || policy.title)
    setDraftVersion(policy.draftVersion || policy.version)
    setDraftEffectiveDate(policy.draftEffectiveDate || policy.effectiveDate)
    setDraftLastUpdatedDate(policy.draftLastUpdatedDate || policy.lastUpdatedDate)
    setDraftSummaryNotice(policy.draftSummaryNotice ?? policy.summaryNotice ?? '')
    const sections = policy.draftSections?.length ? policy.draftSections : policy.publishedSections
    setDraftSectionsText(JSON.stringify(sections, null, 2))
  }, [])

  const loadWorkspace = useCallback(async () => {
    if (!isAdmin) return
    setLoading(true)
    setErrorMsg('')
    try {
      const [polRes, cookieRes, reqRes, enqRes] = await Promise.all([
        cmsApi.adminGetPolicies(),
        cmsApi.adminGetCookieInventory(),
        cmsApi.adminGetPrivacyRequests(),
        cmsApi.adminGetEnquiries(),
      ])
      setPolicies(polRes.policies)
      setCookieItems(cookieRes.items)
      setPrivacyRequests(reqRes.privacyRequests)
      setEnquiries(enqRes.enquiries)

      const current = polRes.policies.find((p) => p.slug === selectedSlug) ?? polRes.policies[0]
      if (current) {
        setSelectedSlug(current.slug)
        syncPolicyForm(current)
        const revRes = await cmsApi.adminGetPolicyRevisions(current.slug)
        setRevisions(revRes.revisions)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load privacy & policy workspace.')
    } finally {
      setLoading(false)
    }
  }, [isAdmin, selectedSlug, syncPolicyForm])

  useEffect(() => {
    void loadWorkspace()
  }, [loadWorkspace])

  const handleSelectPolicy = async (slug: string) => {
    setSelectedSlug(slug)
    setFeedback('')
    setErrorMsg('')
    const target = policies.find((p) => p.slug === slug)
    if (target) {
      syncPolicyForm(target)
    }
    try {
      const revRes = await cmsApi.adminGetPolicyRevisions(slug)
      setRevisions(revRes.revisions)
    } catch {
      setRevisions([])
    }
  }

  const parseSectionsJson = (): LegalPolicySection[] | null => {
    try {
      const parsed = JSON.parse(draftSectionsText)
      if (!Array.isArray(parsed) || parsed.length === 0) {
        setErrorMsg('Sections JSON must be a non-empty array of policy section objects.')
        return null
      }
      return parsed as LegalPolicySection[]
    } catch (err) {
      setErrorMsg(err instanceof Error ? `Invalid Sections JSON: ${err.message}` : 'Invalid Sections JSON.')
      return null
    }
  }

  const handleSaveDraft = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setFeedback('')
    const sections = parseSectionsJson()
    if (!sections) return
    try {
      await cmsApi.adminUpdatePolicy(selectedSlug, {
        title: draftTitle,
        version: draftVersion,
        effectiveDate: draftEffectiveDate,
        lastUpdatedDate: draftLastUpdatedDate,
        summaryNotice: draftSummaryNotice,
        sections,
      })
      setFeedback(`Saved unpublished draft for ${selectedSlug}. Public visitors still see the published revision.`)
      await loadWorkspace()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save policy draft.')
    }
  }

  const handlePublishPolicy = async () => {
    setErrorMsg('')
    setFeedback('')
    const sections = parseSectionsJson()
    if (!sections) return
    try {
      // Persist latest editor inputs into draft before publishing atomically
      await cmsApi.adminUpdatePolicy(selectedSlug, {
        title: draftTitle,
        version: draftVersion,
        effectiveDate: draftEffectiveDate,
        lastUpdatedDate: draftLastUpdatedDate,
        summaryNotice: draftSummaryNotice,
        sections,
      })
      const pubRes = await cmsApi.adminPublishPolicy(selectedSlug, publishNote || 'CMS policy publication')
      setPublishNote('')
      setFeedback(`Published ${selectedSlug} version ${pubRes.version} and recorded revision history.`)
      await loadWorkspace()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to publish policy.')
    }
  }

  const resetCookieForm = () => {
    setEditingCookieId(null)
    setCookieForm({
      name: '',
      provider: '',
      purpose: '',
      category: 'Analytics & Performance',
      storageType: 'Browser localStorage',
      duration: '',
      domain: 'First-party site origin',
      consentRequirement: 'Opt-in Analytics consent required',
      isFirstParty: true,
      isPersistent: true,
      isActive: true,
      sortOrder: 90,
    })
  }

  const handleSaveCookie = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setFeedback('')
    try {
      if (editingCookieId !== null) {
        await cmsApi.adminUpdateCookieItem(editingCookieId, cookieForm)
        setFeedback(`Updated cookie inventory item "${cookieForm.name}".`)
      } else {
        await cmsApi.adminCreateCookieItem(cookieForm)
        setFeedback(`Added cookie inventory item "${cookieForm.name}".`)
      }
      resetCookieForm()
      await loadWorkspace()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save cookie item.')
    }
  }

  const handleEditCookie = (item: CookieInventoryApiItem) => {
    setEditingCookieId(item.id)
    setCookieForm({
      name: item.name,
      provider: item.provider,
      purpose: item.purpose,
      category: item.category,
      storageType: item.storage_type,
      duration: item.duration,
      domain: item.domain,
      consentRequirement: item.consent_requirement,
      isFirstParty: Boolean(item.is_first_party),
      isPersistent: Boolean(item.is_persistent),
      isActive: Boolean(item.is_active),
      sortOrder: item.sort_order,
    })
  }

  const handleDeleteCookie = async (id: number, name: string) => {
    setErrorMsg('')
    setFeedback('')
    try {
      await cmsApi.adminDeleteCookieItem(id)
      setFeedback(`Removed "${name}" from the cookie inventory.`)
      await loadWorkspace()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove cookie item.')
    }
  }

  const handleUpdatePrivacyStatus = async (id: number, status: AdminPrivacyRequestRow['status']) => {
    setErrorMsg('')
    setFeedback('')
    try {
      await cmsApi.adminUpdatePrivacyRequest(id, status)
      setPrivacyRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)))
      setFeedback(`Updated privacy request ZPR-${String(id).padStart(5, '0')} to "${status}".`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update privacy request status.')
    }
  }

  const handleDeletePrivacyRequest = async (id: number) => {
    setErrorMsg('')
    setFeedback('')
    try {
      await cmsApi.adminDeletePrivacyRequest(id)
      setPrivacyRequests((prev) => prev.filter((r) => r.id !== id))
      setFeedback(`Deleted privacy request ZPR-${String(id).padStart(5, '0')}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete privacy request.')
    }
  }

  const handleDeleteEnquiry = async (id: number) => {
    setErrorMsg('')
    setFeedback('')
    try {
      await cmsApi.adminDeleteEnquiry(id)
      setEnquiries((prev) => prev.filter((e) => e.id !== id))
      setFeedback(`Deleted enquiry #${id}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete enquiry.')
    }
  }

  if (!isAdmin) {
    return (
      <section className="admin-panel">
        <div className="admin-alert error">
          <ShieldAlert size={16} /> Administrator role is required to manage legal policies, cookie inventory, privacy rights requests, and client enquiries.
        </div>
      </section>
    )
  }

  const activePolicy = policies.find((p) => p.slug === selectedSlug)

  return (
    <section className="admin-panel">
      <div className="admin-toolbar">
        <div>
          <h2 style={{ margin: '0 0 4px', fontSize: 20 }}>Policies, Cookie Governance &amp; Intake Controls</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-on-light-muted)' }}>
            Manage versioned public legal policies with draft preview, update the verified cookie inventory, and triage data rights or enquiry records.
          </p>
        </div>
        <button type="button" className="ent-pill-outline-dark" onClick={() => void loadWorkspace()} disabled={loading}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className="admin-filters" style={{ marginBottom: 20 }}>
        {(
          [
            ['policies', 'Legal Policies', FileCheck2],
            ['cookies', `Cookie Inventory (${cookieItems.length})`, Cookie],
            ['requests', `Privacy Requests (${privacyRequests.length})`, ShieldAlert],
            ['enquiries', `Project Enquiries (${enquiries.length})`, Inbox],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            className={subTab === key ? 'ent-pill-primary' : 'ent-pill-outline-dark'}
            style={{ padding: '8px 14px', fontSize: 13 }}
            onClick={() => setSubTab(key)}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {errorMsg && <div className="admin-alert error">{errorMsg}</div>}
      {feedback && (
        <div className="admin-alert success">
          <CheckCircle2 size={16} /> {feedback}
        </div>
      )}

      {subTab === 'policies' && (
        <div>
          <div className="admin-filters" style={{ marginBottom: 18 }}>
            {policies.map((pol) => (
              <button
                key={pol.slug}
                type="button"
                className={pol.slug === selectedSlug ? 'ent-pill-primary' : 'ent-pill-outline-dark'}
                style={{ padding: '8px 14px', fontSize: 13 }}
                onClick={() => void handleSelectPolicy(pol.slug)}
              >
                {pol.title} ({pol.version})
                {pol.hasUnpublishedDraft ? ' [Draft Modified]' : ''}
              </button>
            ))}
          </div>

          {activePolicy && (
            <form onSubmit={handleSaveDraft} className="admin-editor-main" style={{ display: 'grid', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
                <div className="admin-field-group">
                  <label htmlFor="pol-title">Policy Document Title</label>
                  <input id="pol-title" value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} required />
                </div>
                <div className="admin-field-group">
                  <label htmlFor="pol-version">Version Identifier</label>
                  <input id="pol-version" value={draftVersion} onChange={(e) => setDraftVersion(e.target.value)} required />
                </div>
                <div className="admin-field-group">
                  <label htmlFor="pol-effective">Effective Date</label>
                  <input id="pol-effective" value={draftEffectiveDate} onChange={(e) => setDraftEffectiveDate(e.target.value)} required />
                </div>
                <div className="admin-field-group">
                  <label htmlFor="pol-updated">Last Updated Date</label>
                  <input id="pol-updated" value={draftLastUpdatedDate} onChange={(e) => setDraftLastUpdatedDate(e.target.value)} required />
                </div>
              </div>

              <div className="admin-field-group">
                <label htmlFor="pol-summary">Top Legal Review Notice</label>
                <textarea id="pol-summary" rows={2} value={draftSummaryNotice} onChange={(e) => setDraftSummaryNotice(e.target.value)} />
              </div>

              <div className="admin-field-group">
                <label htmlFor="pol-sections">Structured Policy Sections (JSON)</label>
                <textarea
                  id="pol-sections"
                  rows={14}
                  value={draftSectionsText}
                  onChange={(e) => setDraftSectionsText(e.target.value)}
                  style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                <button type="submit" className="ent-pill-outline-dark">
                  Save Unpublished Draft
                </button>
                <a
                  href={`/${selectedSlug}?preview=1`}
                  target="_blank"
                  rel="noreferrer"
                  className="ent-pill-outline-dark"
                >
                  <ExternalLink size={14} /> Preview Draft
                </a>
                <input
                  type="text"
                  value={publishNote}
                  onChange={(e) => setPublishNote(e.target.value)}
                  placeholder="Revision change note (optional)"
                  style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border-light-strong)', minWidth: 230 }}
                />
                <button type="button" className="ent-pill-primary" onClick={() => void handlePublishPolicy()}>
                  Publish Revision &amp; Log Audit
                </button>
              </div>
            </form>
          )}

          {revisions.length > 0 && (
            <div style={{ marginTop: 28 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Revision History ({selectedSlug})</h3>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Version</th>
                      <th>Effective / Updated</th>
                      <th>Change Note</th>
                      <th>Published By</th>
                      <th>Recorded At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {revisions.map((rev) => (
                      <tr key={rev.id}>
                        <td><span className="status-pill status-published">{rev.version}</span></td>
                        <td>{rev.effective_date} / {rev.last_updated_date}</td>
                        <td>{rev.change_note}</td>
                        <td>{rev.published_by}</td>
                        <td className="mono-text">{rev.created_at}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'cookies' && (
        <div style={{ display: 'grid', gap: 22 }}>
          <form onSubmit={handleSaveCookie} className="admin-side-box" style={{ display: 'grid', gap: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>
              {editingCookieId !== null ? `Edit Cookie Entry #${editingCookieId}` : 'Add Verified Cookie or Storage Item'}
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
              <label>
                Name *
                <input value={cookieForm.name} onChange={(e) => setCookieForm((p) => ({ ...p, name: e.target.value }))} required />
              </label>
              <label>
                Provider *
                <input value={cookieForm.provider} onChange={(e) => setCookieForm((p) => ({ ...p, provider: e.target.value }))} required />
              </label>
              <label>
                Category *
                <select
                  value={cookieForm.category}
                  onChange={(e) =>
                    setCookieForm((p) => ({ ...p, category: e.target.value as CookieInventoryApiItem['category'] }))
                  }
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Storage Type *
                <input value={cookieForm.storageType} onChange={(e) => setCookieForm((p) => ({ ...p, storageType: e.target.value }))} required />
              </label>
              <label>
                Duration *
                <input value={cookieForm.duration} onChange={(e) => setCookieForm((p) => ({ ...p, duration: e.target.value }))} required />
              </label>
              <label>
                Domain
                <input value={cookieForm.domain} onChange={(e) => setCookieForm((p) => ({ ...p, domain: e.target.value }))} />
              </label>
              <label>
                Consent Requirement *
                <input value={cookieForm.consentRequirement} onChange={(e) => setCookieForm((p) => ({ ...p, consentRequirement: e.target.value }))} required />
              </label>
              <label>
                Sort Order
                <input
                  type="number"
                  value={cookieForm.sortOrder}
                  onChange={(e) => setCookieForm((p) => ({ ...p, sortOrder: Number(e.target.value) || 0 }))}
                />
              </label>
            </div>
            <label>
              Purpose *
              <textarea rows={2} value={cookieForm.purpose} onChange={(e) => setCookieForm((p) => ({ ...p, purpose: e.target.value }))} required />
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center' }}>
              <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                <input type="checkbox" checked={cookieForm.isFirstParty} onChange={(e) => setCookieForm((p) => ({ ...p, isFirstParty: e.target.checked }))} />
                First-Party
              </label>
              <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                <input type="checkbox" checked={cookieForm.isPersistent} onChange={(e) => setCookieForm((p) => ({ ...p, isPersistent: e.target.checked }))} />
                Persistent
              </label>
              <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                <input type="checkbox" checked={cookieForm.isActive} onChange={(e) => setCookieForm((p) => ({ ...p, isActive: e.target.checked }))} />
                Active in Inventory
              </label>
              <button type="submit" className="ent-pill-primary">
                <Plus size={14} /> {editingCookieId !== null ? 'Save Cookie Entry' : 'Add Cookie Entry'}
              </button>
              {editingCookieId !== null && (
                <button type="button" className="ent-pill-outline-dark" onClick={resetCookieForm}>
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name / Storage</th>
                  <th>Provider</th>
                  <th>Category</th>
                  <th>Duration</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {cookieItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <code>{item.name}</code>
                      <div style={{ fontSize: 12, color: 'var(--text-on-light-muted)' }}>{item.storage_type}</div>
                    </td>
                    <td>{item.provider}</td>
                    <td>{item.category}</td>
                    <td>{item.duration}</td>
                    <td>
                      <span className={item.is_active ? 'status-pill status-published' : 'status-pill status-draft'}>
                        {item.is_active ? 'Active' : 'Hidden'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button type="button" onClick={() => handleEditCookie(item)}>Edit</button>
                        <button type="button" className="danger" onClick={() => void handleDeleteCookie(item.id, item.name)} aria-label={`Delete ${item.name}`}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'requests' && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Ref</th>
                <th>Type / Jurisdiction</th>
                <th>Requester</th>
                <th>Details</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {privacyRequests.map((reqRow) => (
                <tr key={reqRow.id}>
                  <td className="mono-text">ZPR-{String(reqRow.id).padStart(5, '0')}</td>
                  <td>
                    <strong>{reqRow.request_type}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-on-light-muted)' }}>{reqRow.jurisdiction || 'Not stated'}</div>
                  </td>
                  <td>
                    <strong>{reqRow.name}</strong>
                    <div style={{ fontSize: 12 }}>{reqRow.email}</div>
                    {reqRow.company && <div style={{ fontSize: 12, color: 'var(--text-on-light-muted)' }}>{reqRow.company}</div>}
                  </td>
                  <td style={{ maxWidth: 320, fontSize: 13 }}>{reqRow.details}</td>
                  <td>
                    <select
                      aria-label={`Status for ZPR-${String(reqRow.id).padStart(5, '0')}`}
                      value={reqRow.status}
                      onChange={(e) =>
                        void handleUpdatePrivacyStatus(reqRow.id, e.target.value as AdminPrivacyRequestRow['status'])
                      }
                    >
                      <option value="open">open</option>
                      <option value="in_review">in_review</option>
                      <option value="completed">completed</option>
                      <option value="declined">declined</option>
                    </select>
                  </td>
                  <td>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="danger"
                        onClick={() => void handleDeletePrivacyRequest(reqRow.id)}
                        aria-label={`Delete privacy request ${reqRow.id}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {privacyRequests.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-on-light-muted)' }}>
                    No privacy rights requests logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'enquiries' && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Received</th>
                <th>Contact</th>
                <th>Organisation &amp; Capability</th>
                <th>Overview</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {enquiries.map((enq) => (
                <tr key={enq.id}>
                  <td className="mono-text">{enq.created_at}</td>
                  <td>
                    <strong>{enq.name}</strong>
                    <div style={{ fontSize: 12 }}>{enq.email}</div>
                    {enq.contact_number && <div style={{ fontSize: 12 }}>{enq.contact_number}</div>}
                    {enq.preferred_contact && (
                      <div style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)' }}>Via {enq.preferred_contact}</div>
                    )}
                  </td>
                  <td>
                    <strong>{enq.company}</strong>
                    <div style={{ fontSize: 12 }}>{enq.service}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-on-light-muted)' }}>
                      {[enq.budget, enq.timeline].filter(Boolean).join(' · ') || 'Details on follow-up'}
                    </div>
                  </td>
                  <td style={{ maxWidth: 340, fontSize: 13 }}>{enq.description}</td>
                  <td>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="danger"
                        onClick={() => void handleDeleteEnquiry(enq.id)}
                        aria-label={`Delete enquiry ${enq.id}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {enquiries.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-on-light-muted)' }}>
                    No project enquiries recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
