/**
 * components/common/ProjectAssignments.jsx
 * The work of a project in one place: its assignments, each with its tasks.
 * Admins and managers can add, edit and delete both; employees can read.
 *
 * Props: project, canEdit, reloadKey (change it to reload), onCount({ assignments, tasks })
 */
import { useCallback, useEffect, useState } from 'react'
import { format } from 'date-fns'
import { ChevronDown, ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../api/axios'
import { useLiveUpdates, useLatestRequest } from '../../utils/liveUpdates'
import { isPastDue } from '../../utils/taskTime'
import { ConfirmModal, EmptyState, FormField, Modal, SearchInput, Spinner } from './UI'
import { TaskTime } from './TaskTime'
import { Priority, StatusPill } from './TaskCardParts'
import TaskFormModal from './TaskFormModal'

const OTHER = 'other'   // tasks that are not in any assignment
const ICON  = 'p-1.5 rounded-lg text-gray-400 transition-colors'
const day   = (d) => format(new Date(d), 'd MMM yyyy')
const peopleOf = (a) => {
  const names = new Map()
  ;[...(a.members ?? []).map(m => m.user_id), ...a.tasks.map(t => t.assigned_to)].forEach(u => u?._id && names.set(u._id, u.name))
  return [...names.values()]
}

function AssignmentFormModal({ assignment, project, departments, onClose, onSaved }) {
  const [form, setForm] = useState({
    title:       assignment?.title ?? '',
    department:  assignment?.department ?? '',
    description: assignment?.description ?? '',
    start_date:  (assignment ? assignment.start_date : project.start_date)?.slice(0, 10) ?? '',
    end_date:    (assignment ? assignment.end_date : project.end_date)?.slice(0, 10) ?? '',
  })
  const [saving, setSaving] = useState(false)
  const field = (k) => ({ className: 'input', value: form[k], onChange: e => setForm(f => ({ ...f, [k]: e.target.value })) })

  const save = async () => {
    const problem =
      !form.title.trim()      ? 'Please enter an assignment title' :
      !form.department.trim() ? 'Please select a department' :
      form.start_date && form.end_date && form.end_date < form.start_date ? 'The end date is before the start date' : null
    if (problem) { toast.error(problem); return }
    setSaving(true)
    const body = { ...form, start_date: form.start_date || null, end_date: form.end_date || null }
    try {
      if (assignment) await api.patch(`/assignments/${assignment._id}`, body)
      else            await api.post('/assignments', { ...body, project_id: project._id })
      toast.success(assignment ? 'Assignment updated' : 'Assignment added')
      onSaved()
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to save the assignment')
      setSaving(false)
    }
  }

  return (
    <Modal
      open onClose={onClose} title={assignment ? 'Edit Assignment' : 'New Assignment'}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving ? <Spinner size="sm" /> : assignment ? 'Save Changes' : 'Add Assignment'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Assignment title *"><input {...field('title')} placeholder="e.g. Website design" /></FormField>
        <FormField label="Department *">
          <input {...field('department')} list="project-departments" placeholder="Select or type" />
          <datalist id="project-departments">{departments.map(d => <option key={d} value={d} />)}</datalist>
        </FormField>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Start date"><input {...field('start_date')} type="date" /></FormField>
          <FormField label="End date"><input {...field('end_date')} type="date" /></FormField>
        </div>
        <FormField label="Description"><textarea {...field('description')} className="input resize-none" rows={2} /></FormField>
      </div>
    </Modal>
  )
}

function TaskTable({ tasks, canEdit, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] table-fixed text-sm">
        <colgroup>
          <col /><col className="w-[150px]" /><col className="w-[100px]" /><col className="w-[120px]" /><col className="w-[190px]" /><col className="w-[110px]" />
          {canEdit && <col className="w-[84px]" />}
        </colgroup>
        <thead>
          <tr className="border-y border-gray-100 bg-gray-50 text-left text-xs text-gray-500">
            {['Task', 'Assigned to', 'Priority', 'Tentative date', 'Time', 'Status', ...(canEdit ? [''] : [])].map(h => (
              <th key={h} className="px-4 py-2 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {tasks.map(t => (
            <tr key={t._id} className="align-top">
              <td className="px-4 py-3">
                <p className="font-medium text-gray-900 break-words">{t.title}</p>
                {t.description && <p className="mt-0.5 text-xs text-gray-500 line-clamp-2">{t.description}</p>}
              </td>
              <td className="px-4 py-3 text-gray-700">{t.assigned_to?.name ?? <span className="text-gray-400">Unassigned</span>}</td>
              <td className="px-4 py-3 text-gray-700"><Priority value={t.priority} /></td>
              <td className={`px-4 py-3 ${isPastDue(t) ? 'text-red-600' : 'text-gray-700'}`}>
                {t.due_date ? day(t.due_date) : '—'}{isPastDue(t) && <span className="block text-xs">Overdue</span>}
              </td>
              <td className="px-4 py-3"><TaskTime task={t} /></td>
              <td className="px-4 py-3"><StatusPill status={t.status} /></td>
              {canEdit && (
                <td className="px-2 py-2 text-right whitespace-nowrap">
                  <button onClick={() => onEdit(t)} aria-label={`Edit ${t.title}`} title="Edit task" className={`${ICON} hover:text-gray-700 hover:bg-gray-100`}><Pencil size={14} /></button>
                  <button onClick={() => onDelete(t)} aria-label={`Delete ${t.title}`} title="Delete task" className={`${ICON} hover:text-red-600 hover:bg-red-50`}><Trash2 size={14} /></button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function ProjectAssignments({ project, canEdit = false, reloadKey = 0, onCount }) {
  const projectId = project._id
  const [groups, setGroups] = useState(null)     // null = loading
  const [users,  setUsers]  = useState([])
  const [closed, setClosed] = useState({})       // assignment id → collapsed
  const [search, setSearch] = useState('')
  const [form,   setForm]   = useState(null)     // { kind: 'task' | 'assignment', item?, assignmentId? }
  const [remove, setRemove] = useState(null)     // { kind, item }
  const [removing, setRemoving] = useState(false)

  const newRequest = useLatestRequest()
  const load = useCallback(async (quiet) => {
    const isLatest = newRequest()
    try {
      const [a, t] = await Promise.all([
        api.get('/assignments', { params: { project_id: projectId, with_tasks: true } }),
        api.get('/tasks', { params: { project_id: projectId, limit: 500 } }),
      ])
      if (!isLatest()) return
      const list  = (a.data.data ?? []).map(x => ({ ...x, tasks: x.tasks ?? [] }))
      const known = new Set(list.map(x => x._id))
      const loose = (t.data.data ?? []).filter(x => !known.has(x.assignment_id?._id ?? x.assignment_id))
      if (loose.length) list.push({ _id: OTHER, title: 'Tasks without an assignment', tasks: loose })
      setGroups(list)
      onCount?.({ assignments: list.filter(g => g._id !== OTHER).length, tasks: list.reduce((n, g) => n + g.tasks.length, 0) })
    } catch {
      if (quiet !== true) { toast.error('Failed to load the assignments'); setGroups(g => g ?? []) }
    }
  }, [projectId, newRequest, onCount])

  useEffect(() => { load() }, [load, reloadKey])
  useLiveUpdates(['projects', 'tasks'], () => load(true))
  useEffect(() => {
    if (!canEdit) return
    api.get('/users', { params: { active: true, limit: 500 } })
      .then(r => setUsers((r.data.data ?? []).filter(u => u && u.status !== 'inactive')))
      .catch(() => toast.error('Failed to load the people list'))
  }, [canEdit])

  const saved = () => { setForm(null); load(true) }
  const handleRemove = async () => {
    setRemoving(true)
    try {
      await api.delete(`/${remove.kind}s/${remove.item._id}`)
      toast.success(remove.kind === 'task' ? 'Task deleted' : 'Assignment deleted')
      setRemove(null); load(true)
    } catch (e) { toast.error(e.response?.data?.message || 'Delete failed') }
    finally { setRemoving(false) }
  }

  const q = search.trim().toLowerCase()
  const shown = (groups ?? [])
    .map(g => ({ ...g, visible: q ? g.tasks.filter(t => `${t.title} ${t.assigned_to?.name ?? ''}`.toLowerCase().includes(q)) : g.tasks }))
    .filter(g => !q || g.visible.length > 0 || g.title.toLowerCase().includes(q))
  const taskTotal = (groups ?? []).reduce((n, g) => n + g.tasks.length, 0)

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="text-base font-bold text-gray-800">Assignments &amp; Tasks</h2>
        <div className="flex items-center gap-3">
          {taskTotal > 5 && <div className="w-56"><SearchInput value={search} onChange={setSearch} placeholder="Search task or person…" /></div>}
          {canEdit && (
            <button className="btn-primary text-sm" onClick={() => setForm({ kind: 'assignment' })}><Plus size={15} /> Add Assignment</button>
          )}
        </div>
      </div>

      {!groups ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : groups.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No assignments yet"
          description={canEdit ? 'Add an assignment, then add its tasks.' : 'Nothing has been assigned in this project yet.'} />
      ) : shown.length === 0 ? (
        <p className="rounded-xl border border-gray-200 bg-white py-8 text-center text-sm text-gray-500">No task matches “{search}”.</p>
      ) : (
        <div className="space-y-3">
          {shown.map(g => {
            const isOther = g._id === OTHER
            const open    = q ? true : !closed[g._id]
            const done    = g.tasks.filter(t => t.status === 'completed').length
            const people  = isOther ? [] : peopleOf(g)
            return (
              <article key={g._id} className="rounded-xl border border-gray-200 bg-white overflow-hidden">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <button type="button" aria-expanded={open} onClick={() => setClosed(c => ({ ...c, [g._id]: !c[g._id] }))}
                    className="flex flex-1 min-w-[220px] items-center gap-3 text-left">
                    <ChevronDown size={16} className={`shrink-0 text-gray-400 transition-transform ${open ? '' : '-rotate-90'}`} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-gray-900 break-words">{g.title}</span>
                      {!isOther && (
                        <span className="block mt-0.5 text-xs text-gray-500">
                          {[g.department, g.start_date && g.end_date && `${day(g.start_date)} – ${day(g.end_date)}`, people.join(', ')].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </span>
                  </button>
                  {g.tasks.length > 0 && (
                    <div className="w-32">
                      <p className="text-xs text-gray-600 tabular-nums">{done} of {g.tasks.length} completed</p>
                      <div className="mt-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <div className="h-full rounded-full bg-green-500" style={{ width: `${(done / g.tasks.length) * 100}%` }} />
                      </div>
                    </div>
                  )}
                  {canEdit && !isOther && (
                    <div className="flex items-center gap-1">
                      <button onClick={() => setForm({ kind: 'task', assignmentId: g._id })}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium text-primary hover:bg-gray-100"><Plus size={14} /> Add Task</button>
                      <button onClick={() => setForm({ kind: 'assignment', item: g })} aria-label={`Edit ${g.title}`} title="Edit assignment"
                        className={`${ICON} hover:text-gray-700 hover:bg-gray-100`}><Pencil size={15} /></button>
                      <button onClick={() => setRemove({ kind: 'assignment', item: g })} aria-label={`Delete ${g.title}`} title="Delete assignment"
                        className={`${ICON} hover:text-red-600 hover:bg-red-50`}><Trash2 size={15} /></button>
                    </div>
                  )}
                </div>
                {open && g.description && <p className="px-4 pb-3 pl-11 text-sm text-gray-600 whitespace-pre-wrap">{g.description}</p>}
                {open && (g.visible.length > 0
                  ? <TaskTable tasks={g.visible} canEdit={canEdit}
                      onEdit={item => setForm({ kind: 'task', item })} onDelete={item => setRemove({ kind: 'task', item })} />
                  : <p className="border-t border-gray-100 px-4 py-4 text-sm text-gray-500">{q ? 'No matching tasks.' : 'No tasks yet.'}</p>)}
              </article>
            )
          })}
        </div>
      )}

      {form?.kind === 'assignment' && (
        <AssignmentFormModal
          assignment={form.item} project={project} onClose={() => setForm(null)} onSaved={saved}
          departments={[...new Set(users.map(u => u.department?.trim()).filter(Boolean))].sort()}
        />
      )}
      {form?.kind === 'task' && (
        <TaskFormModal
          task={form.item} defaults={{ project_id: projectId, assignment_id: form.assignmentId }} lockProject
          projects={[project]} users={users} onClose={() => setForm(null)} onSaved={saved}
        />
      )}
      <ConfirmModal
        open={!!remove} onClose={() => setRemove(null)} onConfirm={handleRemove} loading={removing}
        title={remove?.kind === 'task' ? 'Delete Task' : 'Delete Assignment'}
        message={remove && (remove.kind === 'task' || !remove.item.tasks.length
          ? `Delete "${remove.item.title}"? This cannot be undone.`
          : `Delete "${remove.item.title}" and its ${remove.item.tasks.length} task${remove.item.tasks.length === 1 ? '' : 's'}? This cannot be undone.`)}
      />
    </section>
  )
}