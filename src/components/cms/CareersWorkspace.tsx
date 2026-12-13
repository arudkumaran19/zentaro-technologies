import { useEffect, useState, type FormEvent } from 'react'
import {
  Briefcase,
  CheckCircle2,
  Download,
  Handshake,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react'
import {
  cmsApi,
  type CareerApplicationRow,
  type CareerOpportunity,
  type CollaborationEnquiryRow,
} from '../../lib/api'

type SubTab = 'applications' | 'collaborations' | 'opportunities'

function safeExternalHttpUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null
  } catch {
    return null
  }
}

export default function CareersWorkspace({ isAdmin }: { isAdmin: boolean }) {
  const [subTab, setSubTab] = useState<SubTab>('applications')
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [feedback, setFeedback] = useState('')

  const [opportunities, setOpportunities] = useState<CareerOpportunity[]>([])
  const [applications, setApplications] = useState<CareerApplicationRow[]>([])
  const [collaborations, setCollaborations] = useState<CollaborationEnquiryRow[]>([])

  // Opportunity editor state
  const [editingOppId, setEditingOppId] = useState<number | null>(null)
  const [oppTitle, setOppTitle] = useState('')
  const [oppDepartment, setOppDepartment] = useState('Software Engineering')
  const [oppType, setOppType] = useState('Full-time')
  const [oppLocation, setOppLocation] = useState('Remote · Sri Lanka / Global')
  const [oppExperience, setOppExperience] = useState('Mid to Senior')
  const [oppSummary, setOppSummary] = useState('')
  const [oppStatus, setOppStatus] = useState<'draft' | 'open' | 'closed'>('draft')
  const [oppOrder, setOppOrder] = useState(100)

  const loadAll = async () => {
    if (!isAdmin) return
    setLoading(true)
    setErrorMsg('')
    try {
      const [oppRes, appRes, colRes] = await Promise.all([
        cmsApi.adminGetOpportunities(),
        cmsApi.adminGetCareerApplications(),
        cmsApi.adminGetCollaborations(),
      ])
      setOpportunities(oppRes.opportunities)
      setApplications(appRes.applications)
      setCollaborations(colRes.collaborations)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load careers & collaboration records.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadAll()
  }, [isAdmin])

  if (!isAdmin) {
    return (
      <div className="cms-empty-note">
        <ShieldAlert size={16} aria-hidden="true" /> Administrator role is required to manage career
        applications, opportunities, and collaboration enquiries.
      </div>
    )
  }

  const resetOppForm = () => {
    setEditingOppId(null)
    setOppTitle('')
    setOppDepartment('Software Engineering')
    setOppType('Full-time')
    setOppLocation('Remote · Sri Lanka / Global')
    setOppExperience('Mid to Senior')
    setOppSummary('')
    setOppStatus('draft')
    setOppOrder(100)
  }

  const handleSaveOpportunity = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setFeedback('')
    try {
      const payload = {
        title: oppTitle.trim(),
        department: oppDepartment.trim(),
        employmentType: oppType.trim(),
        location: oppLocation.trim(),
        experienceLevel: oppExperience.trim(),
        summary: oppSummary.trim(),
        responsibilities: [],
        requirements: [],
        status: oppStatus,
        displayOrder: Number(oppOrder) || 100,
      }
      if (editingOppId) {
        await cmsApi.adminUpdateOpportunity(editingOppId, payload)
        setFeedback(`Updated opportunity "${payload.title}".`)
      } else {
        await cmsApi.adminCreateOpportunity(payload)
        setFeedback(`Created opportunity "${payload.title}".`)
      }
      resetOppForm()
      await loadAll()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save opportunity.')
    }
  }

  const handleDeleteOpportunity = async (id: number) => {
    setErrorMsg('')
    setFeedback('')
    try {
      await cmsApi.adminDeleteOpportunity(id)
      setOpportunities((prev) => prev.filter((o) => o.id !== id))
      setFeedback(`Deleted opportunity #${id}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete opportunity.')
    }
  }

  const handleUpdateApplication = async (
    id: number,
    status: CareerApplicationRow['status'],
    internalNotes: string,
  ) => {
    setErrorMsg('')
    setFeedback('')
    try {
      await cmsApi.adminUpdateCareerApplication(id, { status, internalNotes })
      setApplications((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status, internal_notes: internalNotes } : a)),
      )
      setFeedback(`Updated application #${id} status to ${status}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update application.')
    }
  }

  const handleDeleteApplication = async (id: number) => {
    setErrorMsg('')
    setFeedback('')
    try {
      await cmsApi.adminDeleteCareerApplication(id)
      setApplications((prev) => prev.filter((a) => a.id !== id))
      setFeedback(`Deleted application #${id}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete application.')
    }
  }

  const handleUpdateCollab = async (
    id: number,
    status: CollaborationEnquiryRow['status'],
    internalNotes: string,
  ) => {
    setErrorMsg('')
    setFeedback('')
    try {
      await cmsApi.adminUpdateCollaboration(id, { status, internalNotes })
      setCollaborations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status, internal_notes: internalNotes } : c)),
      )
      setFeedback(`Updated collaboration #${id} status to ${status}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update collaboration.')
    }
  }

  const handleDeleteCollab = async (id: number) => {
    setErrorMsg('')
    setFeedback('')
    try {
      await cmsApi.adminDeleteCollaboration(id)
      setCollaborations((prev) => prev.filter((c) => c.id !== id))
      setFeedback(`Deleted collaboration #${id}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete collaboration.')
    }
  }

  return (
    <div className="cms-workspace-stack">
      <div className="cms-panel-head">
        <div>
          <h2>Careers &amp; Collaborations Management</h2>
          <p>
            Review candidate applications (with secure CV downloads), manage partnership proposals, and
            publish approved roles.
          </p>
        </div>
        <button type="button" className="cms-btn-secondary" onClick={() => void loadAll()} disabled={loading}>
          <RefreshCw size={14} aria-hidden="true" /> Refresh
        </button>
      </div>

      {errorMsg && (
        <div className="ent-form-feedback is-error" role="alert">
          <ShieldAlert size={15} aria-hidden="true" /> {errorMsg}
        </div>
      )}
      {feedback && (
        <div className="ent-form-feedback is-success" role="status">
          <CheckCircle2 size={15} aria-hidden="true" /> {feedback}
        </div>
      )}

      <div className="cms-subtab-row">
        <button
          type="button"
          className={`cms-subtab-btn${subTab === 'applications' ? ' is-active' : ''}`}
          onClick={() => setSubTab('applications')}
        >
          <Users size={15} aria-hidden="true" /> Applications ({applications.length})
        </button>
        <button
          type="button"
          className={`cms-subtab-btn${subTab === 'collaborations' ? ' is-active' : ''}`}
          onClick={() => setSubTab('collaborations')}
        >
          <Handshake size={15} aria-hidden="true" /> Collaborations ({collaborations.length})
        </button>
        <button
          type="button"
          className={`cms-subtab-btn${subTab === 'opportunities' ? ' is-active' : ''}`}
          onClick={() => setSubTab('opportunities')}
        >
          <Briefcase size={15} aria-hidden="true" /> Open Roles ({opportunities.length})
        </button>
      </div>

      {subTab === 'applications' && (
        <div className="cms-table-wrap">
          <table className="cms-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Applicant</th>
                <th>Area / Role</th>
                <th>Experience</th>
                <th>CV &amp; Links</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {applications.map((app) => (
                <tr key={app.id}>
                  <td className="mono-text">{app.reference_code}</td>
                  <td>
                    <strong>{app.full_name}</strong>
                    <div className="cms-muted">{app.email}</div>
                    {app.phone && <div className="cms-muted">{app.phone}</div>}
                  </td>
                  <td>
                    {app.area_of_interest}
                    <div className="cms-muted">Email: {app.email_delivery_status}</div>
                  </td>
                  <td>{app.experience_level}</td>
                  <td>
                    {app.cv_original_name && (
                      <a
                        className="cms-inline-link"
                        href={`/api/admin/careers/applications/${app.id}/cv`}
                      >
                        <Download size={13} aria-hidden="true" /> {app.cv_original_name}
                      </a>
                    )}
                    {(() => {
                      const safeLinkedin = app.linkedin_url ? safeExternalHttpUrl(app.linkedin_url) : null
                      return safeLinkedin ? (
                        <div className="cms-muted">
                          <a href={safeLinkedin} target="_blank" rel="noopener noreferrer">
                            Profile
                          </a>
                        </div>
                      ) : null
                    })()}
                  </td>
                  <td>
                    <select
                      aria-label={`Status for ${app.full_name}`}
                      value={app.status}
                      onChange={(e) =>
                        void handleUpdateApplication(
                          app.id,
                          e.target.value as CareerApplicationRow['status'],
                          app.internal_notes,
                        )
                      }
                    >
                      <option value="new">New</option>
                      <option value="reviewing">Reviewing</option>
                      <option value="shortlisted">Shortlisted</option>
                      <option value="archived">Archived</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="cms-icon-danger"
                      onClick={() => void handleDeleteApplication(app.id)}
                      aria-label={`Delete application ${app.reference_code}`}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
              {applications.length === 0 && (
                <tr>
                  <td colSpan={7} className="cms-empty-cell">
                    No career applications submitted yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'collaborations' && (
        <div className="cms-table-wrap">
          <table className="cms-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Contact &amp; Organisation</th>
                <th>Category</th>
                <th>Proposal</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {collaborations.map((col) => (
                <tr key={col.id}>
                  <td className="mono-text">{col.reference_code}</td>
                  <td>
                    <strong>{col.contact_name}</strong>
                    <div className="cms-muted">{col.organisation}</div>
                    <div className="cms-muted">{col.business_email}</div>
                  </td>
                  <td>
                    {col.category}
                    <div className="cms-muted">Email: {col.email_delivery_status}</div>
                  </td>
                  <td style={{ maxWidth: 320 }}>
                    <div>{col.proposal}</div>
                    {(() => {
                      const safeUrl = col.website_or_profile ? safeExternalHttpUrl(col.website_or_profile) : null
                      return safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="cms-inline-link">
                          {safeUrl}
                        </a>
                      ) : null
                    })()}
                  </td>
                  <td>
                    <select
                      aria-label={`Status for ${col.organisation}`}
                      value={col.status}
                      onChange={(e) =>
                        void handleUpdateCollab(
                          col.id,
                          e.target.value as CollaborationEnquiryRow['status'],
                          col.internal_notes,
                        )
                      }
                    >
                      <option value="new">New</option>
                      <option value="reviewing">Reviewing</option>
                      <option value="active">Active</option>
                      <option value="archived">Archived</option>
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="cms-icon-danger"
                      onClick={() => void handleDeleteCollab(col.id)}
                      aria-label={`Delete collaboration ${col.reference_code}`}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
              {collaborations.length === 0 && (
                <tr>
                  <td colSpan={6} className="cms-empty-cell">
                    No collaboration proposals received yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'opportunities' && (
        <div className="cms-split-grid">
          <form className="cms-card-form" onSubmit={handleSaveOpportunity}>
            <h3>
              <Plus size={15} aria-hidden="true" /> {editingOppId ? 'Edit Opportunity' : 'Publish Approved Role'}
            </h3>
            <label>
              Role Title
              <input
                type="text"
                required
                value={oppTitle}
                onChange={(e) => setOppTitle(e.target.value)}
                placeholder="e.g. Senior Full-Stack Engineer"
              />
            </label>
            <div className="cms-form-row">
              <label>
                Department
                <input
                  type="text"
                  required
                  value={oppDepartment}
                  onChange={(e) => setOppDepartment(e.target.value)}
                />
              </label>
              <label>
                Employment Type
                <input type="text" required value={oppType} onChange={(e) => setOppType(e.target.value)} />
              </label>
            </div>
            <div className="cms-form-row">
              <label>
                Location
                <input
                  type="text"
                  required
                  value={oppLocation}
                  onChange={(e) => setOppLocation(e.target.value)}
                />
              </label>
              <label>
                Experience Level
                <input
                  type="text"
                  required
                  value={oppExperience}
                  onChange={(e) => setOppExperience(e.target.value)}
                />
              </label>
            </div>
            <div className="cms-form-row">
              <label>
                Status
                <select
                  value={oppStatus}
                  onChange={(e) => setOppStatus(e.target.value as 'draft' | 'open' | 'closed')}
                >
                  <option value="draft">Draft (hidden)</option>
                  <option value="open">Open (visible on /careers)</option>
                  <option value="closed">Closed (hidden)</option>
                </select>
              </label>
              <label>
                Display Order
                <input
                  type="number"
                  value={oppOrder}
                  onChange={(e) => setOppOrder(Number(e.target.value))}
                />
              </label>
            </div>
            <label>
              Role Summary
              <textarea
                rows={4}
                required
                value={oppSummary}
                onChange={(e) => setOppSummary(e.target.value)}
                placeholder="Concise, accurate role description..."
              />
            </label>
            <div className="cms-form-actions">
              <button type="submit" className="cms-btn-primary">
                <Save size={14} aria-hidden="true" /> {editingOppId ? 'Update Role' : 'Create Role'}
              </button>
              {editingOppId && (
                <button type="button" className="cms-btn-secondary" onClick={resetOppForm}>
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          <div className="cms-table-wrap">
            <table className="cms-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {opportunities.map((opp) => (
                  <tr key={opp.id}>
                    <td>
                      <strong>{opp.title}</strong>
                      <div className="cms-muted">
                        {opp.employmentType} &middot; {opp.location}
                      </div>
                    </td>
                    <td>{opp.department}</td>
                    <td>
                      <span className="cms-status-pill">{opp.status}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="cms-btn-secondary"
                        onClick={() => {
                          setEditingOppId(opp.id)
                          setOppTitle(opp.title)
                          setOppDepartment(opp.department)
                          setOppType(opp.employmentType)
                          setOppLocation(opp.location)
                          setOppExperience(opp.experienceLevel)
                          setOppSummary(opp.summary)
                          setOppStatus(opp.status ?? 'draft')
                          setOppOrder(opp.displayOrder ?? 100)
                        }}
                      >
                        Edit
                      </button>{' '}
                      <button
                        type="button"
                        className="cms-icon-danger"
                        onClick={() => void handleDeleteOpportunity(opp.id)}
                        aria-label={`Delete ${opp.title}`}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
                {opportunities.length === 0 && (
                  <tr>
                    <td colSpan={4} className="cms-empty-cell">
                      No roles created yet. Create and set status to &ldquo;open&rdquo; to publish on /careers.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
