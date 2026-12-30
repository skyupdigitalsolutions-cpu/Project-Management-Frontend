import { Fragment, useEffect, useState, useCallback } from 'react'
import { Plus, Pencil, Trash2, RefreshCw, CheckSquare } from 'lucide-react'
import api from '../../api/axios'
import { useLiveUpdates, useLatestRequest } from '../../utils/liveUpdates'
import toast from 'react-hot-toast'
import ProjectAssigneeSelect from '../../components/common/ProjectAssigneeSelect'
import { format } from 'date-fns'
import {
  PageHeader, SearchInput, SelectInput, Modal, ConfirmModal,
  FormField, StatusBadge, PriorityBadge, Spinner, EmptyState, StatCard
} from '../../components/common/UI'
import { TaskTime, TaskTimeDetails, TaskActions } from '../../components/common/TaskTime'
import { useAuth } from '../../context/AuthContext'

const STATUSES   = ['todo','in-progress','completed','on-hold','cancelled']
const PRIORITIES = ['low','medium','high','critical']
const emptyForm  = { title:'', description:'', project_id:'', assigned_to:'', status:'todo', priority:'medium', due_date:'' }

export default function ManagerTasks() {
  const { user } = useAuth()
  const [openTask, setOpenTask] = useState(null)   // row showing its time details
  const [tasks,    setTasks]    = useState([])
  const [stats,    setStats]    = useState(null)
  const [projects, setProjects] = useState([])
  const [users,    setUsers]    = useState([])
  const [loading,  setLoading]  = useState(true)
  const [statusF,  setStatusF]  = useState('')
  const [priF,     setPriF]     = useState('')
  const [projF,    setProjF]    = useState('')
  const [modal,    setModal]    = useState(null)
  const [delModal, setDelModal] = useState(null)
  const [form,     setForm]     = useState(emptyForm)
  const [target,   setTarget]   = useState(null)
  const [saving,   setSaving]   = useState(false)
  const [deleting, setDeleting] = useState(false)

  // quiet = refresh in the background: no spinner, no error toast
  const newRequest = useLatestRequest()
  const load = useCallback(async (quiet) => {
    const isLatest = newRequest()
    if (quiet !== true) setLoading(true)
    try {
      const params = { limit: 500 }   // the API returns only 20 unless asked for more
      if (statusF) params.status     = statusF
      if (priF)    params.priority   = priF
      if (projF)   params.project_id = projF
      const [t, s, p, u] = await Promise.all([
        api.get('/tasks', { params }),
        api.get('/tasks/stats'),
        api.get('/projects'),
        // Assignable people only (no deactivated users). limit=500 because
        // /users returns just 20 by default.
        api.get('/users', { params: { active: true, limit: 500 } }),
      ])
      if (!isLatest()) return
      setTasks(t.data.data ?? [])
      setStats(s.data.data)
      setProjects(p.data.data ?? [])
      setUsers((u.data.data ?? []).filter(u => u && u.status !== 'inactive'))
    } catch { if (quiet !== true) toast.error('Failed') }
    finally { if (isLatest()) setLoading(false) }
  }, [statusF, priF, projF, newRequest])

  useEffect(() => { load() }, [load])
  useLiveUpdates(['tasks', 'projects'], () => load(true))

  const openCreate = () => { setForm(emptyForm); setTarget(null); setModal('form') }
  const openEdit   = (t) => {
    setForm({
      title: t.title, description: t.description ?? '',
      project_id: t.project_id?._id ?? t.project_id,
      assigned_to: t.assigned_to?._id ?? t.assigned_to,
      status: t.status, priority: t.priority,
      due_date: t.due_date?.slice(0,10) ?? '',
    })
    setTarget(t); setModal('form')
  }

  const handleSave = async () => {
    if (form.status === 'on-hold' && target?.status !== 'on-hold' && !form.hold_reason?.trim()) {
      toast.error('Please enter a reason for the hold'); return
    }
    setSaving(true)
    try {
      if (target) await api.patch(`/tasks/${target._id}`, form)
      else        await api.post('/tasks', form)
      toast.success(target ? 'Task updated' : 'Task created')
      setModal(null); load(true)
    } catch (e) { toast.error(e.response?.data?.message || 'Failed') }
    finally { setSaving(false) }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await api.delete(`/tasks/${delModal._id}`)
      toast.success('Task deleted'); setDelModal(null); load(true)
    } catch { toast.error('Failed') }
    finally { setDeleting(false) }
  }

  const f = (k,v) => setForm(p => ({ ...p, [k]: v }))
  const s = stats || {}

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Tasks"
        subtitle="Assign and track tasks across your projects"
        action={<button className="btn-primary" onClick={openCreate}><Plus size={16}/> New Task</button>}
      />

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total"       value={s.total}               icon={CheckSquare} color="primary" />
          <StatCard label="In Progress" value={s.by_status?.['in-progress'] ?? 0} icon={CheckSquare} color="amber" />
          <StatCard label="Completed"   value={s.by_status?.completed ?? 0}      icon={CheckSquare} color="emerald" />
          <StatCard label="On Hold"     value={s.by_status?.['on-hold'] ?? 0}     icon={CheckSquare} color="red" />
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <SelectInput value={projF}   onChange={setProjF}   placeholder="All projects"  options={projects.map(p => ({ value:p._id, label:p.title }))} className="w-48" />
        <SelectInput value={statusF} onChange={setStatusF} placeholder="All statuses"  options={STATUSES.map(s => ({ value:s, label:s }))} className="w-40" />
        <SelectInput value={priF}    onChange={setPriF}    placeholder="All priorities" options={PRIORITIES.map(p => ({ value:p, label:p }))} className="w-40" />
        <button onClick={load} className="btn-secondary px-3"><RefreshCw size={15}/></button>
      </div>

      <div className="card !p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-100/50">
              <tr>
                {['Task','Project','Assigned To','Priority','Status','Time','Tentative Date','Actions'].map(h => (
                  <th key={h} className="table-header text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="py-16 text-center"><Spinner/></td></tr>
              ) : tasks.length === 0 ? (
                <tr><td colSpan={8}><EmptyState icon={CheckSquare} title="No tasks found" /></td></tr>
              ) : tasks.map(t => {
                const overdue = t.due_date && new Date(t.due_date) < new Date() && t.status !== 'completed'
                const isMine = (t.assigned_to?._id ?? t.assigned_to) === user?._id
                return (
                  <Fragment key={t._id}>
                  <tr className="hover:bg-white/[0.02] transition-colors">
                    <td className="table-cell">
                      <p className="font-medium text-gray-800 text-sm line-clamp-1">{t.title}</p>
                    </td>
                    <td className="table-cell text-neutral text-[16px]">{t.project_id?.title ?? '—'}</td>
                    <td className="table-cell">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-md bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-[16px]">
                          {(t.assigned_to?.name ?? '?').charAt(0).toUpperCase()}
                        </div>
                        <span className="text-sm text-gray-600">{t.assigned_to?.name ?? '—'}</span>
                      </div>
                    </td>
                    <td className="table-cell"><PriorityBadge priority={t.priority}/></td>
                    <td className="table-cell">
                      <StatusBadge status={t.status}/>
                      {/* Tasks assigned to the manager are worked from here */}
                      {isMine && t.status !== 'cancelled' && (
                        <div className="mt-2">
                          <TaskActions
                            task={t}
                            disabled={t.is_locked || t.status === 'blocked'}
                            title={t.is_locked ? t.lock_reason : undefined}
                            onChange={() => load(true)}
                          />
                        </div>
                      )}
                    </td>
                    <td className="table-cell min-w-[180px] max-w-[260px]">
                      <TaskTime task={t} />
                      {(t.started_at || t.hold_logs?.length > 0) && (
                        <button onClick={() => setOpenTask(openTask === t._id ? null : t._id)} className="mt-1 text-xs text-primary hover:underline">
                          {openTask === t._id ? 'Hide details' : 'View details'}
                        </button>
                      )}
                    </td>
                    <td className="table-cell">
                      <span className={`text-[16px] font-mono ${overdue ? 'text-red-400' : 'text-neutral'}`}>
                        {t.due_date ? format(new Date(t.due_date), 'dd MMM yyyy') : '—'}
                        {overdue && ' ⚠'}
                      </span>
                    </td>
                    <td className="table-cell">
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(t)} className="p-1.5 rounded-lg text-neutral hover:text-gray-800 hover:bg-white/10"><Pencil size={13}/></button>
                        <button onClick={() => setDelModal(t)} className="p-1.5 rounded-lg text-neutral hover:text-red-400 hover:bg-red-500/10"><Trash2 size={13}/></button>
                      </div>
                    </td>
                  </tr>
                  {openTask === t._id && (
                    <tr><td colSpan={8} className="px-4 pb-4"><TaskTimeDetails task={t} /></td></tr>
                  )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modal === 'form'} onClose={() => setModal(null)}
        title={target ? 'Edit Task' : 'Create Task'}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setModal(null)} disabled={saving}>Cancel</button>
            <button className="btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? <Spinner size="sm"/> : null}{target ? 'Save' : 'Create'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Title"><input className="input" value={form.title} onChange={e => f('title', e.target.value)} placeholder="Task title" /></FormField>
          <FormField label="Description"><textarea className="input resize-none" rows={2} value={form.description} onChange={e => f('description', e.target.value)} /></FormField>
          <FormField label="Project"><SelectInput value={form.project_id} onChange={v => setForm(p => ({ ...p, project_id: v, assigned_to: '' }))} placeholder="Select project" options={projects.map(p => ({ value:p._id, label:p.title }))} /></FormField>
          <FormField label="Assign To">
            {/* Only people relevant to the selected project (team + matching departments) */}
            <ProjectAssigneeSelect
              projectId={form.project_id}
              projects={projects}
              users={users}
              value={form.assigned_to}
              onChange={v => f('assigned_to', v)}
              currentAssignee={target?.assigned_to}
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Status"><SelectInput value={form.status} onChange={v => f('status', v)} options={STATUSES.map(s => ({ value:s, label:s }))} /></FormField>
            <FormField label="Priority"><SelectInput value={form.priority} onChange={v => f('priority', v)} options={PRIORITIES.map(p => ({ value:p, label:p }))} /></FormField>
          </div>
          {form.status === 'on-hold' && target?.status !== 'on-hold' && (
            <FormField label="Reason for hold *">
              <input className="input" maxLength={500} value={form.hold_reason ?? ''} onChange={e => f('hold_reason', e.target.value)} placeholder="Why is this task on hold?" />
            </FormField>
          )}
          <FormField label="Tentative Date"><input className="input" type="date" value={form.due_date} onChange={e => f('due_date', e.target.value)} /></FormField>
        </div>
      </Modal>

      <ConfirmModal
        open={!!delModal} onClose={() => setDelModal(null)} onConfirm={handleDelete} loading={deleting}
        title="Delete Task" message={`Delete "${delModal?.title}"?`}
      />
    </div>
  )
}