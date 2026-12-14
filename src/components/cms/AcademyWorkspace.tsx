import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, GraduationCap, Megaphone, Plus, Trash2, Users } from 'lucide-react'
import { ApiError, cmsApi, type AcademyLaunchInterestRow } from '../../lib/api'

interface AcademyWorkspaceProps {
  isAdmin: boolean
}

type AdminOverviewData = Awaited<ReturnType<typeof cmsApi.adminGetAcademyOverview>>

export default function AcademyWorkspace({ isAdmin }: AcademyWorkspaceProps) {
  const [subTab, setSubTab] = useState<'courses' | 'categories' | 'announcements' | 'interest'>('courses')
  const [data, setData] = useState<AdminOverviewData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // New/edit course form
  const [editingCourseId, setEditingCourseId] = useState<number | null>(null)
  const [courseCategoryId, setCourseCategoryId] = useState<number>(1)
  const [courseSlug, setCourseSlug] = useState('')
  const [courseTitle, setCourseTitle] = useState('')
  const [courseDesc, setCourseDesc] = useState('')
  const [courseLevel, setCourseLevel] = useState('Foundational')
  const [courseAudience, setCourseAudience] = useState('')
  const [courseTopics, setCourseTopics] = useState('')
  const [courseStatus, setCourseStatus] = useState<'coming_soon' | 'draft' | 'archived'>('coming_soon')
  const [courseVisible, setCourseVisible] = useState(true)
  const [courseSortOrder, setCourseSortOrder] = useState(10)

  // Announcement form
  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  const [annBadge, setAnnBadge] = useState('Pre-Launch Update')
  const [annPublished, setAnnPublished] = useState(true)

  const loadOverview = async () => {
    setLoading(true)
    try {
      const res = await cmsApi.adminGetAcademyOverview()
      setData(res)
      if (res.categories.length > 0 && !editingCourseId) {
        setCourseCategoryId(res.categories[0].id)
      }
      setError('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load Academy workspace.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadOverview()
  }, [])

  const resetCourseForm = () => {
    setEditingCourseId(null)
    setCourseSlug('')
    setCourseTitle('')
    setCourseDesc('')
    setCourseLevel('Foundational')
    setCourseAudience('')
    setCourseTopics('')
    setCourseStatus('coming_soon')
    setCourseVisible(true)
    setCourseSortOrder(10)
  }

  const handleSaveCourse = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setNotice('')
    const topicsArray = courseTopics
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)

    try {
      if (editingCourseId) {
        await cmsApi.adminUpdateAcademyCourse(editingCourseId, {
          categoryId: courseCategoryId,
          slug: courseSlug.trim(),
          title: courseTitle.trim(),
          shortDescription: courseDesc.trim(),
          skillLevel: courseLevel.trim(),
          intendedAudience: courseAudience.trim(),
          learningTopics: topicsArray,
          deliveryModes: ['self_paced', 'instructor_paced'],
          status: courseStatus,
          isVisible: courseVisible,
          sortOrder: Number(courseSortOrder) || 10,
        })
        setNotice('Planned course updated.')
      } else {
        await cmsApi.adminCreateAcademyCourse({
          categoryId: courseCategoryId,
          slug: courseSlug.trim(),
          title: courseTitle.trim(),
          shortDescription: courseDesc.trim(),
          skillLevel: courseLevel.trim(),
          intendedAudience: courseAudience.trim(),
          learningTopics: topicsArray,
          deliveryModes: ['self_paced', 'instructor_paced'],
          status: courseStatus,
          isVisible: courseVisible,
          sortOrder: Number(courseSortOrder) || 10,
        })
        setNotice('Planned course created.')
      }
      resetCourseForm()
      await loadOverview()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save course.')
    }
  }

  const handleToggleCourseVisibility = async (c: AdminOverviewData['courses'][number]) => {
    try {
      await cmsApi.adminUpdateAcademyCourse(c.id, {
        categoryId: c.category_id,
        slug: c.slug,
        title: c.title,
        shortDescription: c.short_description,
        skillLevel: c.skill_level,
        intendedAudience: c.intended_audience,
        learningTopics: c.learningTopics,
        deliveryModes: ['self_paced', 'instructor_paced'],
        syllabusNote: c.syllabus_note,
        status: c.status,
        isVisible: c.is_visible === 0,
        sortOrder: c.sort_order,
      })
      await loadOverview()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to toggle visibility.')
    }
  }

  const handleDeleteCourse = async (id: number) => {
    if (!isAdmin) return
    try {
      await cmsApi.adminDeleteAcademyCourse(id)
      setNotice('Planned course deleted.')
      await loadOverview()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete course.')
    }
  }

  const handleToggleCategoryVisibility = async (cat: AdminOverviewData['categories'][number]) => {
    try {
      await cmsApi.adminUpdateAcademyCategory(cat.id, {
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        iconName: cat.icon_name,
        sortOrder: cat.sort_order,
        isVisible: cat.is_visible === 0,
      })
      await loadOverview()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update category.')
    }
  }

  const handleCreateAnnouncement = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setNotice('')
    try {
      await cmsApi.adminCreateAcademyAnnouncement({
        title: annTitle.trim(),
        body: annBody.trim(),
        badgeLabel: annBadge.trim() || 'Pre-Launch Update',
        isPublished: annPublished,
      })
      setAnnTitle('')
      setAnnBody('')
      setNotice('Announcement saved.')
      await loadOverview()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save announcement.')
    }
  }

  const handleUpdateInterestStatus = async (id: number, status: AcademyLaunchInterestRow['status']) => {
    if (!isAdmin) return
    try {
      await cmsApi.adminUpdateAcademyLaunchInterestStatus(id, status)
      await loadOverview()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update launch-interest status.')
    }
  }

  return (
    <div className="cms-workspace-stack">
      <div className="cms-section-head">
        <div>
          <h2>Zentaro Academy (Pre-Launch CMS)</h2>
          <p>
            Manage planned courses, Coming Soon visibility, categories, launch announcements, and launch-interest
            submissions. Commercial enrolment and pricing remain disabled in pre-launch.
          </p>
        </div>
        <div className="cms-subtabs">
          <button
            type="button"
            className={`cms-subtab-btn${subTab === 'courses' ? ' active' : ''}`}
            onClick={() => setSubTab('courses')}
          >
            <GraduationCap size={14} /> Planned Courses ({data?.courses.length ?? 0})
          </button>
          <button
            type="button"
            className={`cms-subtab-btn${subTab === 'categories' ? ' active' : ''}`}
            onClick={() => setSubTab('categories')}
          >
            Categories ({data?.categories.length ?? 0})
          </button>
          <button
            type="button"
            className={`cms-subtab-btn${subTab === 'announcements' ? ' active' : ''}`}
            onClick={() => setSubTab('announcements')}
          >
            <Megaphone size={14} /> Announcements ({data?.announcements.length ?? 0})
          </button>
          {isAdmin && (
            <button
              type="button"
              className={`cms-subtab-btn${subTab === 'interest' ? ' active' : ''}`}
              onClick={() => setSubTab('interest')}
            >
              <Users size={14} /> Launch Interest ({data?.interestSummary?.total ?? 0})
            </button>
          )}
        </div>
      </div>

      {error && <div className="cms-alert error">{error}</div>}
      {notice && <div className="cms-alert success">{notice}</div>}
      {loading && <div className="cms-alert">Loading Zentaro Academy workspace...</div>}

      {!loading && data && subTab === 'courses' && (
        <div className="cms-split-grid">
          <form className="cms-card-panel" onSubmit={handleSaveCourse}>
            <h3>{editingCourseId ? 'Edit Planned Course' : 'Add Planned Course'}</h3>
            <label>
              Category
              <select value={courseCategoryId} onChange={(e) => setCourseCategoryId(Number(e.target.value))}>
                {data.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Course Title
              <input
                type="text"
                required
                value={courseTitle}
                onChange={(e) => {
                  setCourseTitle(e.target.value)
                  if (!editingCourseId) {
                    setCourseSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, ''),
                    )
                  }
                }}
              />
            </label>
            <label>
              Slug
              <input type="text" required value={courseSlug} onChange={(e) => setCourseSlug(e.target.value)} />
            </label>
            <label>
              Short Description
              <textarea rows={3} required value={courseDesc} onChange={(e) => setCourseDesc(e.target.value)} />
            </label>
            <div className="cms-form-row">
              <label>
                Skill Level
                <select value={courseLevel} onChange={(e) => setCourseLevel(e.target.value)}>
                  <option value="Foundational">Foundational</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Applied">Applied</option>
                </select>
              </label>
              <label>
                Status
                <select
                  value={courseStatus}
                  onChange={(e) => setCourseStatus(e.target.value as 'coming_soon' | 'draft' | 'archived')}
                >
                  <option value="coming_soon">Coming Soon</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
            <label>
              Intended Audience
              <input type="text" value={courseAudience} onChange={(e) => setCourseAudience(e.target.value)} />
            </label>
            <label>
              Key Topics (comma-separated)
              <input type="text" value={courseTopics} onChange={(e) => setCourseTopics(e.target.value)} />
            </label>
            <div className="cms-form-row">
              <label>
                Sort Order
                <input
                  type="number"
                  value={courseSortOrder}
                  onChange={(e) => setCourseSortOrder(Number(e.target.value))}
                />
              </label>
              <label className="cms-checkbox-inline">
                <input type="checkbox" checked={courseVisible} onChange={(e) => setCourseVisible(e.target.checked)} />
                Visible on /academy
              </label>
            </div>
            <div className="cms-form-actions">
              <button type="submit" className="cms-primary-btn">
                <Plus size={14} /> {editingCourseId ? 'Save Changes' : 'Create Planned Course'}
              </button>
              {editingCourseId && (
                <button type="button" className="cms-secondary-btn" onClick={resetCourseForm}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="cms-card-panel">
            <h3>Planned Courses ({data.courses.length})</h3>
            <div className="cms-list-scroll">
              {data.courses.map((course) => (
                <div key={course.id} className="cms-list-row">
                  <div>
                    <strong>{course.title}</strong>
                    <div className="cms-muted-line">
                      {course.category_name} · {course.skill_level} · {course.status.toUpperCase()}
                    </div>
                  </div>
                  <div className="cms-row-actions">
                    <button
                      type="button"
                      className="cms-icon-btn"
                      title={course.is_visible ? 'Hide course' : 'Show course'}
                      onClick={() => handleToggleCourseVisibility(course)}
                    >
                      {course.is_visible ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button
                      type="button"
                      className="cms-secondary-btn"
                      onClick={() => {
                        setEditingCourseId(course.id)
                        setCourseCategoryId(course.category_id)
                        setCourseSlug(course.slug)
                        setCourseTitle(course.title)
                        setCourseDesc(course.short_description)
                        setCourseLevel(course.skill_level)
                        setCourseAudience(course.intended_audience)
                        setCourseTopics(course.learningTopics.join(', '))
                        setCourseStatus(course.status)
                        setCourseVisible(course.is_visible === 1)
                        setCourseSortOrder(course.sort_order)
                      }}
                    >
                      Edit
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        className="cms-danger-btn"
                        aria-label={`Delete ${course.title}`}
                        onClick={() => handleDeleteCourse(course.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!loading && data && subTab === 'categories' && (
        <div className="cms-card-panel">
          <h3>Academy Categories ({data.categories.length})</h3>
          <div className="cms-list-scroll">
            {data.categories.map((cat) => (
              <div key={cat.id} className="cms-list-row">
                <div>
                  <strong>{cat.name}</strong>
                  <div className="cms-muted-line">{cat.description}</div>
                </div>
                <button
                  type="button"
                  className="cms-secondary-btn"
                  onClick={() => handleToggleCategoryVisibility(cat)}
                >
                  {cat.is_visible ? 'Visible' : 'Hidden'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && data && subTab === 'announcements' && (
        <div className="cms-split-grid">
          <form className="cms-card-panel" onSubmit={handleCreateAnnouncement}>
            <h3>Create Launch Announcement</h3>
            <label>
              Badge Label
              <input type="text" value={annBadge} onChange={(e) => setAnnBadge(e.target.value)} required />
            </label>
            <label>
              Headline
              <input type="text" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} required />
            </label>
            <label>
              Announcement Text
              <textarea rows={3} value={annBody} onChange={(e) => setAnnBody(e.target.value)} required />
            </label>
            <label className="cms-checkbox-inline">
              <input type="checkbox" checked={annPublished} onChange={(e) => setAnnPublished(e.target.checked)} />
              Publish on /academy
            </label>
            <button type="submit" className="cms-primary-btn">
              <Plus size={14} /> Save Announcement
            </button>
          </form>

          <div className="cms-card-panel">
            <h3>Published &amp; Draft Announcements</h3>
            {data.announcements.length === 0 ? (
              <p className="cms-muted-line">No announcements yet.</p>
            ) : (
              data.announcements.map((a) => (
                <div key={a.id} className="cms-list-row">
                  <div>
                    <strong>{a.title}</strong>
                    <div className="cms-muted-line">
                      {a.badge_label} · {a.is_published ? 'Published' : 'Draft'}
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      className="cms-danger-btn"
                      onClick={async () => {
                        await cmsApi.adminDeleteAcademyAnnouncement(a.id)
                        await loadOverview()
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {!loading && data && isAdmin && subTab === 'interest' && (
        <div className="cms-card-panel">
          <h3>Launch-Interest Submissions ({data.launchInterest.length})</h3>
          {data.launchInterest.length === 0 ? (
            <p className="cms-muted-line">No launch-interest submissions recorded yet.</p>
          ) : (
            <div className="cms-list-scroll">
              {data.launchInterest.map((row) => (
                <div key={row.id} className="cms-list-row">
                  <div>
                    <strong>
                      {row.full_name} ({row.learner_category})
                    </strong>
                    <div className="cms-muted-line">
                      {row.email} · {row.area_of_interest} · Ref: {row.reference_code} · Email:{' '}
                      {row.email_delivery_status}
                    </div>
                  </div>
                  <select
                    aria-label={`Status for ${row.full_name}`}
                    value={row.status}
                    onChange={(e) =>
                      handleUpdateInterestStatus(row.id, e.target.value as AcademyLaunchInterestRow['status'])
                    }
                  >
                    <option value="new">New</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
