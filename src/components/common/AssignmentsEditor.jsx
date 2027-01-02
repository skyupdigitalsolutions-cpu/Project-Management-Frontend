/**
 * components/common/AssignmentsEditor.jsx
 * Add assignments and their tasks while creating or editing a project.
 * One card per assignment; its tasks are an accordion, and are added and
 * edited in a popup (TaskDraftModal). Data and rules: utils/assignmentForm.js.
 */
import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react'
import { emptyAssignment, emptyTask, assignmentDates, taskDate } from '../../utils/assignmentForm'
import { departmentOptions } from '../../utils/departments'
import { normDept } from '../../utils/projectTypeDepartments'
import Select from './Select'
import TaskDraftModal from './TaskDraftModal'
import { Priority } from './TaskCardParts'

const ICON = 'p-1.5 rounded-lg text-gray-400 transition-colors'
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

const Field = ({ label, className = '', children }) => (
  <label className={`block ${className}`}>
    <span className="block mb-1 text-xs font-medium text-gray-600">{label}</span>
    {children}
  </label>
)

const Detail = ({ label, children }) => (
  <div>
    <dt className="text-xs text-gray-500">{label}</dt>
    <dd className="mt-0.5 text-sm text-gray-800 break-words">{children}</dd>
  </div>
)

function TaskItem({ task, date, person, onEdit, onRemove }) {
  const [open, setOpen] = useState(false)
  const day = date ? format(parseISO(date), 'd MMM yyyy') : 'No date'
  return (
    <li>
      <div className="flex items-center gap-1 pr-2">
        <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="flex flex-1 min-w-0 items-center gap-3 px-3 py-3 text-left">
          <ChevronDown size={15} className={`shrink-0 text-gray-400 transition-transform ${open ? '' : '-rotate-90'}`} />
          <span className="flex-1 min-w-0">
            <span className={`block text-sm font-medium text-gray-900 ${open ? 'break-words' : 'truncate'}`}>{task.title}</span>
            {!open && <span className="block mt-0.5 text-xs text-gray-500 truncate">{person} · {day}</span>}
          </span>
          {!open && <span className="shrink-0 text-xs text-gray-600"><Priority value={task.priority} /></span>}
        </button>
        <button type="button" onClick={onEdit} aria-label={`Edit ${task.title}`} title="Edit task"
          className={`${ICON} hover:text-gray-700 hover:bg-gray-100`}><Pencil size={15} /></button>
        <button type="button" onClick={onRemove} aria-label={`Remove ${task.title}`} title="Remove task"
          className={`${ICON} hover:text-red-600 hover:bg-red-50`}><Trash2 size={15} /></button>
      </div>
      {open && (
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 border-t border-gray-100 bg-gray-50 px-4 py-3 sm:pl-10">
          <Detail label="Assigned to">{person}</Detail>
          <Detail label="Priority"><Priority value={task.priority} /></Detail>
          <Detail label="Tentative date">{day}</Detail>
          <Detail label="Required role">{task.required_role || '—'}</Detail>
          <Detail label="Estimated hours">{task.estimated_hours || '—'}</Detail>
          <Detail label="Admin approval">{task.requires_permission ? task.permission_description || 'Needed' : 'Not needed'}</Detail>
          <div className="col-span-2 sm:col-span-3"><Detail label="Description"><span className="whitespace-pre-wrap">{task.description || '—'}</span></Detail></div>
        </dl>
      )}
    </li>
  )
}

function AssignmentCard({ item, index, project, people, matchesRole, unassignedLabel, onChange, onRemove }) {
  const [open, setOpen] = useState(true)
  const [more, setMore] = useState(false)
  const [editing, setEditing] = useState(null)   // task open in the popup
  const dates      = assignmentDates(item, project)
  const deptPeople = item.department ? people.filter(p => normDept(p.department) === normDept(item.department)) : []
  const setTasks   = (tasks) => onChange({ tasks })
  const isNew      = editing && !item.tasks.some(t => t.id === editing.id)
  const personName = (id) => people.find(p => p._id === id)?.name ?? unassignedLabel

  const saveTask = (task) => {
    setTasks(isNew ? [...item.tasks, task] : item.tasks.map(t => t.id === task.id ? task : t))
    setEditing(null)
  }

  return (
    <section className="rounded-xl border border-gray-200 bg-white">
      <div className="flex items-center gap-2 px-4 py-3">
        <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex flex-1 min-w-0 items-center gap-3 text-left">
          <ChevronDown size={16} className={`shrink-0 text-gray-400 transition-transform ${open ? '' : '-rotate-90'}`} />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-gray-900 truncate">{item.title || `Assignment ${index + 1}`}</span>
            <span className="block text-xs text-gray-500 truncate">
              {[item.department, plural(item.tasks.length, 'task')].filter(Boolean).join(' · ')}
            </span>
          </span>
        </button>
        <button type="button" onClick={onRemove} aria-label="Remove assignment" title="Remove assignment"
          className={`${ICON} hover:text-red-600 hover:bg-red-50`}><Trash2 size={15} /></button>
      </div>

      {open && (
        <div className="border-t border-gray-100 p-4 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Assignment title *">
              <input className="input" placeholder="e.g. Website design" value={item.title} onChange={e => onChange({ title: e.target.value })} />
            </Field>
            <Field label="Department *">
              <Select aria-label="Department" value={item.department} onChange={e => onChange({ department: e.target.value })}>
                <option value="">Select department</option>
                {departmentOptions(item.department).map(d => <option key={d} value={d}>{d}</option>)}
              </Select>
            </Field>
            {more && (
              <>
                <Field label="Start date">
                  <input className="input" type="date" value={dates.start_date} onChange={e => onChange({ start_date: e.target.value })} />
                </Field>
                <Field label="End date">
                  <input className="input" type="date" value={dates.end_date} onChange={e => onChange({ end_date: e.target.value })} />
                </Field>
                <Field label="Description" className="sm:col-span-2">
                  <textarea className="input resize-none" rows={2} value={item.description} onChange={e => onChange({ description: e.target.value })} />
                </Field>
              </>
            )}
          </div>
          <button type="button" onClick={() => setMore(m => !m)} className="!mt-2 text-xs font-medium text-primary hover:underline">
            {more ? 'Hide dates and description' : 'Change dates or add a description'}
          </button>

          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <h3 className="text-xs font-medium text-gray-600">Tasks</h3>
              <button type="button" onClick={() => setEditing(emptyTask())}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                <Plus size={14} /> Add Task
              </button>
            </div>
            {item.tasks.length === 0 ? (
              <p className="rounded-lg border border-dashed border-gray-300 py-5 text-center text-sm text-gray-500">No tasks yet</p>
            ) : (
              <ul className="overflow-hidden rounded-lg border border-gray-200 divide-y divide-gray-100">
                {item.tasks.map(task => (
                  <TaskItem
                    key={task.id} task={task} date={taskDate(task, item, project)} person={personName(task.assignee_id)}
                    onEdit={() => setEditing(task)} onRemove={() => setTasks(item.tasks.filter(t => t.id !== task.id))}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {editing && (
        <TaskDraftModal
          task={editing} isNew={isNew} date={taskDate(editing, item, project)}
          people={people} deptPeople={deptPeople} matchesRole={matchesRole} unassignedLabel={unassignedLabel}
          onClose={() => setEditing(null)} onSave={saveTask}
        />
      )}
    </section>
  )
}

/** project needs start_date and end_date; matchesRole(designation, role) is optional.
 *  unassignedLabel = what an empty "Assign to" shows. */
export default function AssignmentsEditor({ title = 'Assignments & Tasks', assignments, onChange, project, people = [], matchesRole, unassignedLabel = 'Unassigned' }) {
  const taskCount   = assignments.reduce((n, a) => n + a.tasks.length, 0)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
          <p className="text-xs text-gray-500 mt-0.5">{plural(assignments.length, 'assignment')} · {plural(taskCount, 'task')}</p>
        </div>
        <button type="button" className="btn-secondary text-sm" onClick={() => onChange([...assignments, emptyAssignment()])}>
          <Plus size={14} /> Add Assignment
        </button>
      </div>
      {assignments.map((item, i) => (
        <AssignmentCard
          key={item.id} item={item} index={i} project={project} people={people} matchesRole={matchesRole} unassignedLabel={unassignedLabel}
          onChange={patch => onChange(assignments.map((a, ai) => ai === i ? { ...a, ...patch } : a))}
          onRemove={() => onChange(assignments.filter((_, ai) => ai !== i))}
        />
      ))}
      {assignments.length === 0 && (
        <p className="rounded-xl border border-dashed border-gray-300 py-8 text-center text-sm text-gray-500">
          No assignments. Click “Add Assignment” to start.
        </p>
      )}
    </div>
  )
}