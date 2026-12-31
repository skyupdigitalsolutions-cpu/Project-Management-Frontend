/**
 * utils/assignmentForm.js
 * Form data for "Assignments & Tasks" when a project is created or edited.
 *
 *   Project → Assignment (title, department, lead, dates) → Task
 *
 * Dates that are left alone follow the level above:
 *   assignment dates = project dates · task date = assignment end date
 */
const uid = () => `${Date.now()}-${Math.floor(Math.random() * 1e6)}`

export const emptyTask = () => ({
  id: uid(), title: '', description: '', priority: 'medium',
  due_date: '', estimated_hours: '', required_role: '', assignee_id: '',
  requires_permission: false, permission_description: '',
  // subTasks: [],   // SUBTASKS (disabled for now)
})

export const emptyAssignment = () => ({
  id: uid(), department: '', title: '', description: '',
  start_date: '', end_date: '', estimated_hours: '', assignee_id: '',
  tasks: [emptyTask()],
})

export const assignmentDates = (a, project) => ({
  start_date: a.start_date || project.start_date || '',
  end_date:   a.end_date   || project.end_date   || '',
})
export const taskDate = (t, a, project) => t.due_date || assignmentDates(a, project).end_date

/** Nothing typed in yet: ignored on save. */
export const isBlankAssignment = (a) => !a.title.trim() && !a.tasks.some(t => t.title.trim())

/** First problem as text, or null. */
export function checkAssignments(assignments, project) {
  for (const [ai, a] of assignments.entries()) {
    const name = a.title.trim() ? `"${a.title.trim()}"` : `Assignment ${ai + 1}`
    if (!a.title.trim())      return `${name}: title is required.`
    if (!a.department.trim()) return `${name}: department is required.`
    const { start_date, end_date } = assignmentDates(a, project)
    if (start_date && end_date && end_date < start_date) return `${name}: end date is before the start date.`
    for (const [ti, t] of a.tasks.entries()) {
      if (!t.title.trim()) return `${name}, task ${ti + 1}: title is required.`
    }
  }
  return null
}

/** Form → what the API expects. A task without its own person goes to the assignment lead. */
export function toAssignmentPayload(a, project) {
  const dates = assignmentDates(a, project)
  const tasks = a.tasks.filter(t => t.title.trim()).map(({ id: _id, assignee_id, subTasks: _subs, ...t }) => ({
    ...t,
    title:           t.title.trim(),
    assigned_to:     assignee_id || a.assignee_id || null,
    due_date:        taskDate(t, a, project),
    estimated_hours: t.estimated_hours !== '' && t.estimated_hours != null ? Number(t.estimated_hours) : null,
  }))
  return {
    title:           a.title.trim() || project.title,
    department:      a.department.trim() || 'General',
    description:     a.description || '',
    ...dates,
    estimated_hours: a.estimated_hours || '',
    members:         [...new Set([a.assignee_id, ...tasks.map(t => t.assigned_to)].filter(Boolean))],
    tasks,
  }
}