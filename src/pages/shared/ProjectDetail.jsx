import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import api from '../../api/axios'
import { useLiveUpdates } from '../../utils/liveUpdates'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import ExcelUpload    from '../../components/excel/ExcelUpload'
import ProjectAssignments from '../../components/common/ProjectAssignments'
import ProjectDocuments from '../../components/common/ProjectDocuments'
import { projectPeople } from '../../utils/projectPeople'
import {
  ArrowLeft, Users, Building2,
  Mail, Phone, Globe, DollarSign,
  FileText, Edit, Briefcase,
} from 'lucide-react'
import { StatusBadge, PriorityBadge, Spinner } from '../../components/common/UI'

export default function ProjectDetail() {
  const { id }   = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [project,       setProject]       = useState(null)
  const [counts,        setCounts]        = useState({ assignments: 0, tasks: 0 })
  const [loading,       setLoading]       = useState(true)
  const [taskRefreshKey,setTaskRefreshKey]= useState(0)
  const currentId = useRef(id)
  currentId.current = id

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const p = await api.get(`/projects/${id}`)
        setProject(p.data.data)
      } catch (e) {
        toast.error(e.response?.data?.message || 'Failed to load project')
        navigate(-1)
      } finally { setLoading(false) }
    }
    load()
  }, [id])

  // Background refresh; the assignments section refreshes itself
  useLiveUpdates(['projects'], async () => {
    const p = await api.get(`/projects/${id}`)
    if (p.data.data?._id !== currentId.current) return   // moved to another project meanwhile
    setProject(p.data.data)
  })

  if (loading) return (
    <div className="flex items-center justify-center h-64"><Spinner size="lg" /></div>
  )
  if (!project) return null

  // ── Resolve client — prefer populated clientId, fall back to legacy client_info ──
  const client    = project.client_id || null            // populated ObjectRef from backend
  const legacyCi  = project.client_info || {}           // backward-compat blob
  const hasClient = client || legacyCi.clientName || legacyCi.companyName || legacyCi.name || legacyCi.email

  const role = user?.role ?? ''

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      {/* Back + Edit */}
      <div className="flex items-center justify-between">
        <button onClick={() => navigate(-1)} className="btn-secondary">
          <ArrowLeft size={16} /> Back
        </button>
        {role && (role === 'admin' || role === 'manager') && (
          <Link to={`/${role}/projects/edit/${id}`} className="btn-secondary">
            <Edit size={15} /> Edit Project
          </Link>
        )}
      </div>

      {/* Project header */}
      <div className="card">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap mb-2">
              <StatusBadge status={project.status} />
              <PriorityBadge priority={project.priority} />
            </div>
            <h1 className="text-2xl font-bold text-gray-800">{project.title}</h1>
            <p className="text-neutral text-sm mt-2 leading-relaxed">{project.description}</p>

            {/* Inline client chip beneath title */}
            {hasClient && (
              <div className="flex items-center gap-2 mt-3">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium"
                  style={{ backgroundColor: 'rgba(59,130,246,0.07)', border: '1px solid rgba(59,130,246,0.18)', color: '#3b82f6' }}>
                  <Building2 size={13} />
                  <span>{client?.companyName ?? legacyCi.companyName ?? legacyCi.company ?? legacyCi.name}</span>
                  {client?.industry && (
                    <span className="text-blue-400 text-xs">· {client.industry}</span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mt-5 pt-5 border-t border-gray-100">
          <div>
            <p className="text-xs text-neutral uppercase tracking-wider font-semibold mb-1">Supervisor</p>
            {projectPeople(project).map(u => (
              <p key={u._id} className="text-sm font-medium text-gray-800">
                {u.name}{u.designation && <span className="text-xs font-normal text-neutral"> · {u.designation}</span>}
              </p>
            ))}
          </div>
          <div>
            <p className="text-xs text-neutral uppercase tracking-wider font-semibold mb-1">Timeline</p>
            <p className="text-sm text-gray-800 font-mono">
              {project.start_date ? format(new Date(project.start_date), 'MMM d') : '—'}
              {' → '}
              {project.end_date ? format(new Date(project.end_date), 'MMM d, yyyy') : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral uppercase tracking-wider font-semibold mb-1">Assignments</p>
            <p className="text-2xl font-bold text-gray-800">{counts.assignments}</p>
          </div>
          <div>
            <p className="text-xs text-neutral uppercase tracking-wider font-semibold mb-1">Tasks</p>
            <p className="text-2xl font-bold text-gray-800">{counts.tasks}</p>
          </div>
        </div>
      </div>

      {/* ── Project → Assignments → Tasks ── */}
      <ProjectAssignments
        key={project._id} project={project} canEdit={role === 'admin' || role === 'manager'}
        reloadKey={taskRefreshKey} onCount={setCounts}
      />

      {/* ── Reference documents (admin / manager only) ── */}
      {(role === 'admin' || role === 'manager') && (
        <ProjectDocuments project={project} onChange={changes => setProject(p => ({ ...p, ...changes }))} />
      )}

      {/* Excel upload — imported tasks appear under "Excel import" above */}
      {(role === 'admin' || role === 'manager') && (
        <ExcelUpload projectId={id} projectName={project.title} onImported={() => setTaskRefreshKey(k => k + 1)} />
      )}

      {/* ── Client info ─────────────────────────────────────────────────────── */}
      {hasClient && (
        <div className="card">
          <h3 className="text-sm font-bold text-gray-800 mb-4 flex items-center gap-2">
            <Building2 size={16} className="text-primary" /> Client Information
          </h3>

          {client ? (
            /* ── New: populated clientId ── */
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg text-blue-600 flex-shrink-0"
                  style={{ backgroundColor: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)' }}>
                  {(client.companyName || '?').charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-bold text-gray-900 text-base">{client.companyName}</p>
                  {client.industry && <p className="text-sm text-blue-500 mt-0.5">{client.industry}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-2 border-t border-gray-100">
                {client.name    && <InfoItem icon={Users}    label="Contact" value={client.name} />}
                {client.email   && <InfoItem icon={Mail}     label="Email"   value={client.email} />}
                {client.phone   && <InfoItem icon={Phone}    label="Phone"   value={client.phone} />}
                {client.website && <InfoItem icon={Globe}    label="Website" value={client.website} />}
                {client.budget  && <InfoItem icon={DollarSign} label="Budget" value={client.budget} />}
                {client.address && <InfoItem icon={Building2} label="Address" value={client.address} />}
              </div>

              {client.requirements && (
                <div className="pt-4 border-t border-gray-100">
                  <p className="text-xs text-neutral uppercase tracking-wider font-semibold mb-2 flex items-center gap-1.5">
                    <FileText size={12} /> Requirements / Brief
                  </p>
                  <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">{client.requirements}</p>
                </div>
              )}

              {(role === 'admin' || role === 'manager') && (
                <div className="pt-2">
                  <Link to={`/${role}/clients/${client._id}`}
                    className="inline-flex items-center gap-1.5 text-xs text-blue-500 hover:text-blue-700 transition-colors">
                    <Briefcase size={12} /> View full client record →
                  </Link>
                </div>
              )}
            </div>
          ) : (
            /* ── Legacy: client_info blob fallback ── */
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {(legacyCi.clientName || legacyCi.name)    && <InfoItem icon={Users}    label="Client"  value={legacyCi.clientName ?? legacyCi.name} />}
              {(legacyCi.companyName || legacyCi.company) && <InfoItem icon={Building2} label="Company" value={legacyCi.companyName ?? legacyCi.company} />}
              {legacyCi.email   && <InfoItem icon={Mail}     label="Email"   value={legacyCi.email} />}
              {legacyCi.phone   && <InfoItem icon={Phone}    label="Phone"   value={legacyCi.phone} />}
              {legacyCi.website && <InfoItem icon={Globe}    label="Website" value={legacyCi.website} />}
              {legacyCi.budget  && <InfoItem icon={DollarSign} label="Budget" value={legacyCi.budget} />}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2">
      <Icon size={14} className="text-neutral flex-shrink-0 mt-0.5" />
      <div>
        <p className="text-xs text-neutral">{label}</p>
        <p className="text-sm text-gray-800 font-medium break-all">{value}</p>
      </div>
    </div>
  )
}