/**
 * components/common/TaskFormModal.jsx
 * The one form for creating and editing a task (admin Tasks, manager Tasks,
 * project page). Project → Assignment → Task: the assignment list follows the
 * selected project.
 *
 * Props
 *   task         task to edit; leave out to create one
 *   defaults     { project_id, assignment_id } for a new task
 *   lockProject  hide the project field (opened from a project)
 *   projects, users, onClose, onSaved
 */
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import api from '../../api/axios'
import { FormField, Modal, Spinner } from './UI'
import AssignmentFormModal from './AssignmentFormModal'
import ProjectAssigneeSelect from './ProjectAssigneeSelect'
import { statusLabel } from './TaskCardParts'
import Select from './Select'

const STATUSES   = ['todo', 'in-progress', 'completed', 'on-hold', 'cancelled', 'blocked', 'unassigned']
const PRIORITIES = ['low', 'medium', 'high', 'critical']
const idOf = (v) => v?._id ?? v ?? ''

export default function TaskFormModal({ task, defaults = {}, lockProject = false, projects, users, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    title:         task?.title ?? '',
    description:   task?.description ?? '',
    project_id:    idOf(task ? task.project_id : defaults.project_id),
    assignment_id: idOf(task ? task.assignment_id : defaults.assignment_id),
    assigned_to:   idOf(task?.assigned_to),
    status:        task?.status ?? 'todo',
    priority:      task?.priority ?? 'medium',
    due_date:      task?.due_date?.slice(0, 10) ?? '',
    hold_reason:   '',
  }))
  const [assignments, setAssignments] = useState(null)   // null = loading
  const [addingAssignment, setAddingAssignment] = useState(false)
  const [saving, setSaving] = useState(false)
  const set = (patch) => setForm(f => ({ ...f, ...patch }))

  useEffect(() => {
    if (!form.project_id) return
    let cancelled = false
    setAssignments(null)
    api.get('/assignments', { params: { project_id: form.project_id } })
      .then(r => {
        if (cancelled) return
        const list = r.data.data ?? []
        setAssignments(list)
        // Only one to choose from: choose it
        if (!task && list.length === 1) setForm(f => ({ ...f, assignment_id: f.assignment_id || list[0]._id }))
      })
      .catch(() => { if (!cancelled) { setAssignments([]); toast.error('Failed to load the assignments') } })
    return () => { cancelled = true }
  }, [form.project_id, task])

  const askReason = form.status === 'on-hold' && task?.status !== 'on-hold'

  const save = async () => {
    const problem =
      !form.title.trim()  ? 'Please enter a task title' :
      !form.project_id    ? 'Please select a project' :
      !task && assignments?.length > 0 && !form.assignment_id ? 'Please select an assignment' :
      !form.due_date      ? 'Please select a tentative date' :
      askReason && !form.hold_reason.trim() ? 'Please enter a reason for the hold' : null
    if (problem) { toast.error(problem); return }

    setSaving(true)
    const body = { ...form, assignment_id: form.assignment_id || null, assigned_to: form.assigned_to || null }
    try {
      if (task) await api.patch(`/tasks/${task._id}`, body)
      else      await api.post('/tasks', body)
      toast.success(task ? 'Task updated' : 'Task created')
      onSaved()
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to save the task')
      setSaving(false)
    }
  }

  return (
    <>
    <Modal
      open onClose={onClose} title={task ? 'Edit Task' : 'New Task'}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving ? <Spinner size="sm" /> : task ? 'Save Changes' : 'Create Task'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className={`grid grid-cols-1 gap-4 ${lockProject ? '' : 'sm:grid-cols-2'}`}>
          {!lockProject && (
            <FormField label="Project *">
              <Select className="input" value={form.project_id} onChange={e => set({ project_id: e.target.value, assignment_id: '', assigned_to: '' })}>
                <option value="">Select project</option>
                {projects.map(p => <option key={p._id} value={p._id}>{p.title}</option>)}
              </Select>
            </FormField>
          )}
          <FormField label={!task && assignments?.length > 0 ? 'Assignment *' : 'Assignment'}>
            <Select className="input" value={assignments ? form.assignment_id : ''} disabled={!assignments?.length} onChange={e => set({ assignment_id: e.target.value })}>
              <option value="">
                {!form.project_id ? 'Select a project first' : !assignments ? 'Loading…'
                  : !assignments.length ? 'No assignments in this project' : task ? 'No assignment' : 'Select assignment'}
              </option>
              {(assignments ?? []).map(a => <option key={a._id} value={a._id}>{a.title}</option>)}
            </Select>
            {form.project_id && (
              <button type="button" onClick={() => setAddingAssignment(true)} className="mt-1.5 text-xs font-medium text-primary hover:underline">+ New assignment</button>
            )}
          </FormField>
        </div>
        <FormField label="Task title *">
          <input className="input" value={form.title} onChange={e => set({ title: e.target.value })} />
        </FormField>
        <FormField label="Description">
          <textarea className="input resize-none" rows={2} value={form.description} onChange={e => set({ description: e.target.value })} />
        </FormField>
        <FormField label="Assign To">
          <ProjectAssigneeSelect
            projectId={form.project_id} projects={projects} users={users}
            value={form.assigned_to} onChange={v => set({ assigned_to: v })} currentAssignee={task?.assigned_to}
          />
        </FormField>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField label="Tentative Date *">
            <input className="input" type="date" value={form.due_date} onChange={e => set({ due_date: e.target.value })} />
          </FormField>
          <FormField label="Priority">
            <Select className="input" value={form.priority} onChange={e => set({ priority: e.target.value })}>
              {PRIORITIES.map(p => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
            </Select>
          </FormField>
          <FormField label="Status">
            <Select className="input" value={form.status} onChange={e => set({ status: e.target.value })}>
              {STATUSES.map(s => <option key={s} value={s}>{statusLabel(s)}</option>)}
            </Select>
          </FormField>
        </div>
        {askReason && (
          <FormField label="Reason for hold *">
            <input className="input" maxLength={500} value={form.hold_reason} onChange={e => set({ hold_reason: e.target.value })} placeholder="Why is this task on hold?" />
          </FormField>
        )}
      </div>
    </Modal>
    {addingAssignment && (
      <AssignmentFormModal
        projectId={form.project_id} projects={projects} lockProject
        onClose={() => setAddingAssignment(false)}
        onSaved={created => {
          setAssignments(list => [...(list ?? []), created])
          set({ assignment_id: created._id })
          setAddingAssignment(false)
        }}
      />
    )}
    </>
  )
}