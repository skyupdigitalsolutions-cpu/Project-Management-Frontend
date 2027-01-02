/**
 * components/common/TaskDraftModal.jsx
 * Add or edit a task of a project that is still being filled in
 * (Create / Edit Project). Nothing is sent to the server here.
 * For tasks that are already saved see TaskFormModal.jsx.
 *
 * Props
 *   task             form data (utils/assignmentForm.js)
 *   isNew            true when adding
 *   date             tentative date shown until one is chosen
 *   people, deptPeople, matchesRole, unassignedLabel
 *   onClose, onSave(task)
 */
import { useState } from 'react'
import toast from 'react-hot-toast'
import { FormField, Modal } from './UI'
import Select from './Select'

const PRIORITIES = ['low', 'medium', 'high', 'critical']
const personOption = (p) => <option key={p._id} value={p._id}>{p.name}{p.designation ? ` · ${p.designation}` : ''}</option>

export default function TaskDraftModal({ task, isNew, date, people, deptPeople, matchesRole, unassignedLabel, onClose, onSave }) {
  const [form, setForm] = useState(task)
  const set   = (patch) => setForm(f => ({ ...f, ...patch }))
  const field = (k) => ({ className: 'input', value: form[k] ?? '', onChange: e => set({ [k]: e.target.value }) })

  // People who fit the role first, otherwise the assignment's department
  const byRole    = form.required_role && matchesRole ? people.filter(p => matchesRole(p.designation, form.required_role)) : []
  const suggested = byRole.length ? byRole : deptPeople
  const others    = people.filter(p => !suggested.includes(p))

  const save = () => {
    if (!form.title.trim()) { toast.error('Please enter a task title'); return }
    onSave({ ...form, title: form.title.trim() })
  }

  return (
    <Modal
      open onClose={onClose} closeOnOverlay={false} title={isNew ? 'Add Task' : 'Edit Task'}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={save}>Save</button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Task title *">
          <input {...field('title')} autoFocus aria-label="Task title" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save() } }} />
        </FormField>
        <FormField label="Description"><textarea {...field('description')} className="input resize-none" rows={3} aria-label="Description" /></FormField>
        <FormField label="Assign To">
          <Select {...field('assignee_id')} aria-label="Assign To">
            <option value="">{unassignedLabel}</option>
            {suggested.length > 0 && others.length > 0 ? (
              <>
                <optgroup label={byRole.length ? 'Matching role' : 'This department'}>{suggested.map(personOption)}</optgroup>
                <optgroup label="Everyone else">{others.map(personOption)}</optgroup>
              </>
            ) : people.map(personOption)}
          </Select>
        </FormField>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Priority">
            <Select {...field('priority')} aria-label="Priority">
              {PRIORITIES.map(p => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
            </Select>
          </FormField>
          <FormField label="Tentative Date">
            <input {...field('due_date')} value={form.due_date || date} type="date" aria-label="Tentative Date" />
          </FormField>
          <FormField label="Required role"><input {...field('required_role')} placeholder="e.g. Frontend Developer" aria-label="Required role" /></FormField>
          <FormField label="Estimated hours"><input {...field('estimated_hours')} type="number" min="0" aria-label="Estimated hours" /></FormField>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
          <input type="checkbox" className="w-4 h-4 accent-violet-600" checked={form.requires_permission} onChange={e => set({ requires_permission: e.target.checked })} />
          Needs admin approval before it can start
        </label>
        {form.requires_permission && (
          <FormField label="What needs approval?"><input {...field('permission_description')} aria-label="What needs approval?" /></FormField>
        )}
        {/* SUBTASKS (disabled for now) — only assignments and tasks are used.
            To bring them back: add subTasks to emptyTask() in utils/assignmentForm.js,
            list them here, and turn on the routes in backend routes/Taskroutes.js. */}
      </div>
    </Modal>
  )
}