/**
 * pages/admin/Tasks.jsx  — UPDATED
 * Changes vs original:
 *  1. Subtask panel — add / update / delete subtasks inline
 *  2. Quick status update via dedicated PATCH /tasks/:id/status
 *  3. SubtaskPanel component embedded
 */
import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Pencil, Trash2, RefreshCw, CheckSquare,
  Circle, CheckCircle2
} from 'lucide-react'
import api from '../../api/axios'
import { useLiveUpdates, useLatestRequest } from '../../utils/liveUpdates'
import toast from 'react-hot-toast'
import ProjectAssigneeSelect from '../../components/common/ProjectAssigneeSelect'
import { format } from 'date-fns'
import {
  PageHeader, StatCard, SearchInput, SelectInput, Modal, ConfirmModal,
  FormField, PriorityBadge, Spinner, EmptyState
} from '../../components/common/UI'
import { TaskTimeDetails, HoldReasonModal, hasTimeHistory } from '../../components/common/TaskTime'
import { isPastDue } from '../../utils/taskTime'
import { TaskFacts, Priority, CardLink, statusLabel, statusTone } from '../../components/common/TaskCardParts'
import PeoplePicker from '../../components/common/PeoplePicker'

const STATUSES   = ['todo','in-progress','completed','on-hold','cancelled','blocked','unassigned']
const PRIORITIES = ['low','medium','high','critical']
const emptyForm  = { title:'', description:'', project_id:'', assigned_to:'', status:'todo', priority:'medium', due_date:'' }
const emptySubtask = { title:'', assigned_to:'', priority:'medium', due_date:'' }

// ── Subtask Panel ─────────────────────────────────────────────────────────────
function SubtaskPanel({ task, users, projects = [], onRefresh }) {
  const [form,     setForm]     = useState(emptySubtask)
  const [adding,   setAdding]   = useState(false)
  const [deleting, setDeleting] = useState(null)

  if (!task) return null

  const subtasks = task.subtasks ?? []

  const handleAddSubtask = async () => {
    if (!form.title.trim()) { toast.error('Subtask title is required'); return }
    setAdding(true)
    try {
      await api.post(`/tasks/${task._id}/subtasks`, form)
      toast.success('Subtask added')
      setForm(emptySubtask)
      onRefresh()
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to add subtask')
    } finally { setAdding(false) }
  }

  const handleToggleSubtask = async (subtask) => {
    const newStatus = subtask.status === 'completed' ? 'todo' : 'completed'
    try {
      await api.patch(`/tasks/${task._id}/subtasks/${subtask._id}`, { status: newStatus })
      onRefresh()
    } catch { toast.error('Failed to update subtask') }
  }

  const handleDeleteSubtask = async (subtaskId) => {
    setDeleting(subtaskId)
    try {
      await api.delete(`/tasks/${task._id}/subtasks/${subtaskId}`)
      toast.success('Subtask deleted')
      onRefresh()
    } catch { toast.error('Failed to delete subtask') }
    finally { setDeleting(null) }
  }

  return (
    <div className="space-y-3">
      {/* Existing subtasks */}
      {subtasks.length > 0 ? (
        <div className="space-y-1.5">
          {subtasks.map(s => (
            <div key={s._id} className="flex items-center gap-2 p-2 rounded-lg bg-gray-50 group">
              <button onClick={() => handleToggleSubtask(s)} className="shrink-0">
                {s.status === 'completed'
                  ? <CheckCircle2 size={15} className="text-green-500" />
                  : <Circle size={15} className="text-gray-300 hover:text-gray-400" />
                }
              </button>
              <span className={`flex-1 text-xs ${s.status === 'completed' ? 'line-through text-gray-400' : 'text-gray-700'}`}>
                {s.title}
              </span>
              <PriorityBadge priority={s.priority} />
              <button
                onClick={() => handleDeleteSubtask(s._id)}
                disabled={deleting === s._id}
                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 text-red-400 transition-all"
              >
                {deleting === s._id ? <Spinner size="sm" /> : <Trash2 size={11} />}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-gray-400 py-1">No subtasks yet.</p>
      )}

      {/* Add subtask form */}
      <div className="space-y-2 p-2 rounded-lg bg-blue-50/50 border border-blue-100">
        <input
          className="input text-xs py-1.5"
          placeholder="New subtask title…"
          value={form.title}
          onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
          onKeyDown={e => e.key === 'Enter' && handleAddSubtask()}
        />
        <div className="flex gap-2">
          <div className="flex-1 min-w-0">
            {/* Only people relevant to this task's project */}
            <ProjectAssigneeSelect
              compact
              className="input text-xs py-1.5 w-full"
              projectId={task.project_id?._id ?? task.project_id}
              projects={projects}
              users={users}
              value={form.assigned_to}
              onChange={v => setForm(p => ({ ...p, assigned_to: v }))}
            />
          </div>
          <select
            className="input text-xs py-1.5 w-28"
            value={form.priority}
            onChange={e => setForm(p => ({ ...p, priority: e.target.value }))}
          >
            {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <button className="btn-primary text-xs py-1.5 px-3 shrink-0" onClick={handleAddSubtask} disabled={adding}>
            {adding ? <Spinner size="sm" /> : <Plus size={12} />}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AdminTasks() {
  const [tasks,    setTasks]    = useState([])
  const [stats,    setStats]    = useState(null)
  const [projects, setProjects] = useState([])
  const [users,    setUsers]    = useState([])
  const [loading,  setLoading]  = useState(true)
  const [statusF,  setStatusF]  = useState('')
  const [priF,     setPriF]     = useState('')
  const [projF,    setProjF]    = useState('')
  const [personF,  setPersonF]  = useState('')     // show one person's tasks
  const [modal,    setModal]    = useState(null)
  const [delModal, setDelModal] = useState(null)
  const [form,     setForm]     = useState(emptyForm)
  const [target,   setTarget]   = useState(null)
  const [saving,   setSaving]   = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [openPanel, setOpenPanel] = useState('')   // `${taskId}:subtasks` or `${taskId}:history`
  const [holdTask, setHoldTask] = useState(null)   // waiting for a hold reason

  // quiet = refresh in the background: no spinner, no error toast
  const newRequest = useLatestRequest()
  const load = useCallback(async (quiet) => {
    const isLatest = newRequest()
    if (quiet !== true) setLoading(true)
    try {
      // The API returns only 20 tasks unless asked for more
      const params = { limit: 500 }
      if (statusF) params.status     = statusF
      if (priF)    params.priority   = priF
      if (projF)   params.project_id = projF
      if (personF) params.assigned_to = personF
      const [t, s, p, u] = await Promise.all([
        api.get('/tasks', { params }),
        api.get('/tasks/stats', { params: personF ? { assigned_to: personF } : {} }),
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
    } catch { if (quiet !== true) toast.error('Failed to load tasks') }
    finally { if (isLatest()) setLoading(false) }
  }, [statusF, priF, projF, personF, newRequest])

  useEffect(() => { load() }, [load] )
  useLiveUpdates(['tasks', 'projects'], () => load(true))

  const openCreate = () => { setForm(emptyForm); setTarget(null); setModal('form') }
  const openEdit   = (t) => {
    setForm({
      title: t.title, description: t.description ?? '',
      project_id:  t.project_id?._id ?? t.project_id,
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
    } catch (e) { toast.error(e.response?.data?.message || 'Save failed') }
    finally { setSaving(false) }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await api.delete(`/tasks/${delModal._id}`)
      toast.success('Task deleted'); setDelModal(null); load(true)
    } catch { toast.error('Delete failed') }
    finally { setDeleting(false) }
  }

  const saveStatus = async (task, status, hold_reason) => {
    try {
      await api.patch(`/tasks/${task._id}/status`, { status, hold_reason })
      toast.success(`Marked as ${status}`)
      setHoldTask(null)
      load(true)
    } catch (e) {
      toast.error(e.response?.data?.message || 'Update failed')
      throw e
    }
  }

  const handleQuickStatus = (task, status) => {
    if (status === 'on-hold') { setHoldTask(task); return }
    saveStatus(task, status).catch(() => {})
  }

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }))
  const s = stats || {}
  const total = s.total ?? 0
  const person = users.find(u => u._id === personF)
  const togglePanel = (key) => setOpenPanel(k => k === key ? '' : key)

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Tasks"
        subtitle="Create and manage tasks across all projects"
        action={<button className="btn-primary" onClick={openCreate}><Plus size={16}/> New Task</button>}
      />

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <StatCard label="Total"       value={total}                              icon={CheckSquare} color="primary" />
          <StatCard label="To Do"       value={s.by_status?.todo ?? 0}            icon={CheckSquare} color="info" />
          <StatCard label="In Progress" value={s.by_status?.['in-progress'] ?? 0} icon={CheckSquare} color="amber" />
          <StatCard label="Completed"   value={s.by_status?.completed ?? 0}       icon={CheckSquare} color="emerald" />
          <StatCard label="Delayed"     value={s.delayed ?? 0}                    icon={CheckSquare} color="red" />
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <PeoplePicker people={users} value={personF} onChange={setPersonF} placeholder="All employees" className="w-full sm:w-60" />
        <SelectInput value={statusF} onChange={setStatusF} placeholder="All statuses"  options={STATUSES.map(s => ({ value: s, label: s }))}   className="w-40" />
        <SelectInput value={priF}    onChange={setPriF}    placeholder="All priorities" options={PRIORITIES.map(p => ({ value: p, label: p }))} className="w-40" />
        <SelectInput value={projF}   onChange={setProjF}   placeholder="All projects"   options={projects.map(p => ({ value: p._id, label: p.title }))} className="w-52" />
        <button onClick={load} className="btn-secondary px-3"><RefreshCw size={15}/></button>
      </div>

      {/* Task Cards */}
      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : tasks.length === 0 ? (
        <EmptyState icon={CheckSquare} title="No tasks found" description={person ? `${person.name} has no tasks matching these filters` : 'Try adjusting your filters or create a new task'} />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            {tasks.length} task{tasks.length === 1 ? '' : 's'}{person ? ` assigned to ${person.name}` : ''}
          </p>
          {tasks.map(task => {
            const subtasks = task.subtasks ?? []
            const done     = subtasks.filter(s => s.status === 'completed').length
            const subKey   = `${task._id}:subtasks`
            const timeKey  = `${task._id}:history`
            return (
              <div key={task._id} className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                <div className="p-5">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-gray-900 leading-snug break-words">{task.title}</h3>
                      {task.description && <p className="mt-1 text-sm text-gray-500 line-clamp-2">{task.description}</p>}
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <select
                        aria-label="Task status" value={task.status}
                        onChange={e => handleQuickStatus(task, e.target.value)}
                        className={`mr-1 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer border-0 focus:outline-none focus:ring-2 focus:ring-primary ${statusTone(task.status)}`}
                      >
                        {STATUSES.map(s => <option key={s} value={s} className="bg-white text-gray-700">{statusLabel(s)}</option>)}
                      </select>
                      <button onClick={() => openEdit(task)} className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors" title="Edit">
                        <Pencil size={15} />
                      </button>
                      <button onClick={() => setDelModal(task)} className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors" title="Delete">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {task.is_locked && (
                    <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
                      {task.lock_reason || 'Locked until earlier phases are completed'}
                    </p>
                  )}

                  <div className="mt-4">
                    <TaskFacts
                      task={task} className="grid-cols-2 sm:grid-cols-3 xl:grid-cols-6"
                      facts={[
                        ['Assigned to', task.assigned_to?.name ?? 'Unassigned'],
                        ['Project',     [task.project_id?.title, task.phase_name].filter(Boolean).join(' · ') || '—'],
                        ['Priority',    <Priority value={task.priority} />],
                        ['Tentative date',    task.due_date ? `${format(new Date(task.due_date), 'd MMM yyyy')}${isPastDue(task) ? ' (overdue)' : ''}` : '—', isPastDue(task) ? 'text-red-600' : undefined],
                      ]}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-5 px-5 py-3 border-t border-gray-100">
                  <CardLink active={openPanel === subKey} aria-expanded={openPanel === subKey} onClick={() => togglePanel(subKey)}>
                    Subtasks{subtasks.length ? ` (${done}/${subtasks.length})` : ''}
                  </CardLink>
                  {hasTimeHistory(task) && (
                    <CardLink active={openPanel === timeKey} aria-expanded={openPanel === timeKey} onClick={() => togglePanel(timeKey)}>
                      Time history
                    </CardLink>
                  )}
                </div>
                {openPanel === subKey && (
                  <div className="px-5 pb-5">
                    <SubtaskPanel task={task} users={users} projects={projects} onRefresh={() => load(true)} />
                  </div>
                )}
                {openPanel === timeKey && <div className="px-5 pb-5"><TaskTimeDetails task={task} /></div>}
              </div>
            )
          })}
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <Modal
        open={modal === 'form'}
        onClose={() => setModal(null)}
        title={target ? 'Edit Task' : 'Create New Task'}
        footer={
          <div className="flex gap-3 justify-end">
            <button className="btn-secondary" onClick={() => setModal(null)}>Cancel</button>
            <button className="btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? <Spinner size="sm" /> : (target ? 'Save Changes' : 'Create Task')}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <FormField label="Title *">
            <input className="input" value={form.title} onChange={e => f('title', e.target.value)} placeholder="Task title" />
          </FormField>
          <FormField label="Description">
            <textarea className="input resize-none" rows={3} value={form.description} onChange={e => f('description', e.target.value)} placeholder="Task description…" />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Project">
              {/* Changing the project clears the assignee — the list below depends on it */}
              <select className="input" value={form.project_id} onChange={e => setForm(p => ({ ...p, project_id: e.target.value, assigned_to: '' }))}>
                <option value="">Select project</option>
                {projects.map(p => <option key={p._id} value={p._id}>{p.title}</option>)}
              </select>
            </FormField>
            <FormField label="Assign To">
              <ProjectAssigneeSelect
                projectId={form.project_id}
                projects={projects}
                users={users}
                value={form.assigned_to}
                onChange={v => f('assigned_to', v)}
                currentAssignee={target?.assigned_to}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Status">
              <select className="input" value={form.status} onChange={e => f('status', e.target.value)}>
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </FormField>
            <FormField label="Priority">
              <select className="input" value={form.priority} onChange={e => f('priority', e.target.value)}>
                {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </FormField>
            <FormField label="Tentative Date *">
              <input className="input" type="date" value={form.due_date} onChange={e => f('due_date', e.target.value)} />
            </FormField>
          </div>
          {form.status === 'on-hold' && target?.status !== 'on-hold' && (
            <FormField label="Reason for hold *">
              <input className="input" maxLength={500} value={form.hold_reason ?? ''} onChange={e => f('hold_reason', e.target.value)} placeholder="Why is this task on hold?" />
            </FormField>
          )}
        </div>
      </Modal>

      {holdTask && (
        <HoldReasonModal
          task={holdTask}
          onClose={() => setHoldTask(null)}
          onSubmit={(reason) => saveStatus(holdTask, 'on-hold', reason)}
        />
      )}

      {/* Delete Confirm */}
      <ConfirmModal
        open={!!delModal}
        onClose={() => setDelModal(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Task"
        message={`Delete "${delModal?.title}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />
    </div>
  )
}