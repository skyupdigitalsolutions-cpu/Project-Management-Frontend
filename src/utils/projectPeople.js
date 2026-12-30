/** The project's supervisors (managers or employees). Older projects only have a manager. */
export const projectPeople = (project) =>
  project?.assignees?.length ? project.assignees : [project?.manager_id].filter(Boolean)

/** "Asha, Ravi" · "Asha, Ravi +2" */
export function projectPeopleLabel(project, max = 2) {
  const names = projectPeople(project).map(p => p.name).filter(Boolean)
  if (!names.length) return 'Not assigned'
  const extra = names.length - max
  return names.slice(0, max).join(', ') + (extra > 0 ? ` +${extra}` : '')
}