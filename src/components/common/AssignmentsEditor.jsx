/**
 * components/common/AssignmentsEditor.jsx
 * Add assignments and their tasks while creating or editing a project.
 * One card per assignment, one row per task; less used fields are behind
 * "More details". Form data and rules live in utils/assignmentForm.js.
 */
import { useState } from 'react'
import { ChevronDown, Plus, SlidersHorizontal, Trash2 } from 'lucide-react'
import { emptyAssignment, emptyTask, assignmentDates, taskDate } from '../../utils/assignmentForm'
import { departmentOptions } from '../../utils/departments'
import { normDept } from '../../utils/projectTypeDepartments'
import Select from './Select'

const PRIORITIES = ['low', 'medium', 'high', 'critical']
const ROW = 'grid grid-cols-2 md:grid-cols-[minmax(0,1fr)_165px_122px_140px_64px] gap-2 items-center'
const ICON = 'p-1.5 rounded-lg text-gray-400 transition-colors'
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

const Field = ({ label, className = '', children }) => (
  <label className={`block ${className}`}>
    <span className="block mb-1 text-xs font-medium text-gray-600">{label}</span>
    {children}
  </label>
)

function PersonSelect({ value, onChange, people, suggested, suggestedLabel, empty, label }) {
  const first = new Set(suggested.map(p => p._id))
  const rest  = people.filter(p => !first.has(p._id))
  const options = (list) => list.map(p => (
    <option key={p._id} value={p._id}>{p.name}{p.designation ? ` · ${p.designation}` : ''}</option>
  ))
  return (
    <Select className="input" aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      <option value="">{empty}</option>
      {first.size > 0
        ? <><optgroup label={suggestedLabel}>{options(suggested)}</optgroup><optgroup label="Everyone else">{options(rest)}</optgroup></>
        : options(rest)}
    </Select>
  )
}

function TaskRow({ task, date, lead, people, deptPeople, matchesRole, noLead, onChange, onRemove }) {
  const [open, setOpen] = useState(false)
  const rolePeople = task.required_role && matchesRole
    ? people.filter(p => matchesRole(p.designation, task.required_role)) : []

  return (
    <li className="py-2.5">
      <div className={ROW}>
        <input className="input col-span-2 md:col-span-1" aria-label="Task title" placeholder="Task title"
          value={task.title} onChange={e => onChange({ title: e.target.value })} />
        <PersonSelect
          label="Assign to" value={task.assignee_id} onChange={v => onChange({ assignee_id: v })}
          people={people} suggested={rolePeople.length ? rolePeople : deptPeople}
          suggestedLabel={rolePeople.length ? 'Matching role' : 'This department'}
          empty={lead ? `${lead.name} (lead)` : noLead}
        />
        <Select className="input" aria-label="Priority" value={task.priority} onChange={e => onChange({ priority: e.target.value })}>
          {PRIORITIES.map(p => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
        </Select>
        <input className="input" type="date" aria-label="Tentative date" title="Tentative date"
          value={date} onChange={e => onChange({ due_date: e.target.value })} />
        <div className="flex justify-end">
          <button type="button" aria-label="More details" title="More details" aria-expanded={open} onClick={() => setOpen(o => !o)}
            className={`${ICON} hover:text-primary hover:bg-gray-100 ${open ? '!text-primary' : ''}`}><SlidersHorizontal size={15} /></button>
          <button type="button" aria-label="Remove task" title="Remove task" onClick={onRemove}
            className={`${ICON} hover:text-red-600 hover:bg-red-50`}><Trash2 size={15} /></button>
        </div>
      </div>

      {open && (
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg bg-gray-50 p-3">
          <Field label="Description" className="sm:col-span-2">
            <textarea className="input resize-none" rows={2} value={task.description} onChange={e => onChange({ description: e.target.value })} />
          </Field>
          <Field label="Required role">
            <input className="input" placeholder="e.g. Frontend Developer" value={task.required_role} onChange={e => onChange({ required_role: e.target.value })} />
          </Field>
          <Field label="Estimated hours">
            <input className="input" type="number" min="0" value={task.estimated_hours} onChange={e => onChange({ estimated_hours: e.target.value })} />
          </Field>
          <label className="sm:col-span-2 flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" className="w-4 h-4 accent-blue-500" checked={task.requires_permission}
              onChange={e => onChange({ requires_permission: e.target.checked })} />
            Needs admin approval before it can start
          </label>
          {task.requires_permission && (
            <Field label="What needs approval?" className="sm:col-span-2">
              <input className="input" value={task.permission_description} onChange={e => onChange({ permission_description: e.target.value })} />
            </Field>
          )}
        </div>
      )}

      {/* SUBTASKS (disabled for now) — only assignments and tasks are used.
          To bring them back: add subTasks to emptyTask() in utils/assignmentForm.js,
          list them here, and turn on the routes in backend routes/Taskroutes.js.
      <SubTaskList subTasks={task.subTasks} onChange={subTasks => onChange({ subTasks })} />
      */}
    </li>
  )
}

function AssignmentCard({ item, index, project, people, matchesRole, noLead, onChange, onRemove }) {
  const [open, setOpen] = useState(true)
  const [more, setMore] = useState(false)
  const dates      = assignmentDates(item, project)
  const lead       = people.find(p => p._id === item.assignee_id)
  const deptPeople = item.department ? people.filter(p => normDept(p.department) === normDept(item.department)) : []
  const setTasks   = (tasks) => onChange({ tasks })

  return (
    <section className="rounded-xl border border-gray-200 bg-white">
      <div className="flex items-center gap-2 px-4 py-3">
        <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex flex-1 min-w-0 items-center gap-3 text-left">
          <ChevronDown size={16} className={`shrink-0 text-gray-400 transition-transform ${open ? '' : '-rotate-90'}`} />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-gray-900 truncate">{item.title || `Assignment ${index + 1}`}</span>
            <span className="block text-xs text-gray-500 truncate">
              {[item.department, plural(item.tasks.length, 'task'), lead && `Lead: ${lead.name}`].filter(Boolean).join(' · ')}
            </span>
          </span>
        </button>
        <button type="button" onClick={onRemove} aria-label="Remove assignment" title="Remove assignment"
          className={`${ICON} hover:text-red-600 hover:bg-red-50`}><Trash2 size={15} /></button>
      </div>

      {open && (
        <div className="border-t border-gray-100 p-4 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Assignment title *">
              <input className="input" placeholder="e.g. Website design" value={item.title} onChange={e => onChange({ title: e.target.value })} />
            </Field>
            <Field label="Department *">
              <Select aria-label="Department" value={item.department} onChange={e => onChange({ department: e.target.value })}>
                <option value="">Select department</option>
                {departmentOptions(item.department).map(d => <option key={d} value={d}>{d}</option>)}
              </Select>
            </Field>
            <Field label="Lead">
              <PersonSelect label="Lead" value={item.assignee_id} onChange={v => onChange({ assignee_id: v })}
                people={people} suggested={deptPeople} suggestedLabel="This department" empty="No lead" />
              <span className="block mt-1 text-xs text-gray-500">Gets every task below that has no person selected</span>
            </Field>
            {more && (
              <>
                <Field label="Start date">
                  <input className="input" type="date" value={dates.start_date} onChange={e => onChange({ start_date: e.target.value })} />
                </Field>
                <Field label="End date">
                  <input className="input" type="date" value={dates.end_date} onChange={e => onChange({ end_date: e.target.value })} />
                </Field>
                <Field label="Description" className="sm:col-span-3">
                  <textarea className="input resize-none" rows={2} value={item.description} onChange={e => onChange({ description: e.target.value })} />
                </Field>
              </>
            )}
          </div>
          <button type="button" onClick={() => setMore(m => !m)} className="!mt-2 text-xs font-medium text-primary hover:underline">
            {more ? 'Hide dates and description' : 'Change dates or add a description'}
          </button>

          <div>
            <div className={`${ROW} !hidden md:!grid pb-1.5 border-b border-gray-200 text-xs font-medium text-gray-500`}>
              <span>Task *</span><span>Assign to</span><span>Priority</span><span>Tentative date</span><span />
            </div>
            <ul className="divide-y divide-gray-100">
              {item.tasks.map((task, i) => (
                <TaskRow
                  key={task.id} task={task} date={taskDate(task, item, project)}
                  lead={lead} people={people} deptPeople={deptPeople} matchesRole={matchesRole} noLead={noLead}
                  onChange={patch => setTasks(item.tasks.map((t, ti) => ti === i ? { ...t, ...patch } : t))}
                  onRemove={() => setTasks(item.tasks.filter((_, ti) => ti !== i))}
                />
              ))}
            </ul>
            <button type="button" onClick={() => setTasks([...item.tasks, emptyTask()])}
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              <Plus size={14} /> Add task
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

/** project needs start_date and end_date; matchesRole(designation, role) is optional.
 *  noLead = what an empty "Assign to" means when the assignment has no lead. */
export default function AssignmentsEditor({ title = 'Assignments & Tasks', assignments, onChange, project, people = [], matchesRole, noLead = 'Unassigned' }) {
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
          key={item.id} item={item} index={i} project={project} people={people} matchesRole={matchesRole} noLead={noLead}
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