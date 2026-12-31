/**
 * components/common/ProjectAssigneeSelect.jsx
 *
 * "Assign To" dropdown that only offers people relevant to the selected project:
 *
 *   ✓ Project team     — project members, saved team_members and the project manager
 *   ✓ <departments>    — employees from the departments that match the project's
 *                        type(s), e.g. Website Development → IT, Web Design & Development
 *   Everyone else      — hidden behind a "Show all employees" checkbox
 *
 * If the project has no team and no matching department (e.g. type "other"),
 * everyone is shown so the dropdown is never empty.
 *
 * Props
 *   projectId        selected project id ('' → dropdown disabled until a project is picked)
 *   projects         project list (needs project_types / project_type / team_members / manager_id)
 *   users            assignable users (already excludes inactive)
 *   value, onChange  selected user id / (id) => void
 *   currentAssignee  populated user already on the task (edit mode) so they stay visible
 *   className, compact
 */

import { useEffect, useMemo, useState } from 'react'
import api from '../../api/axios'
import { departmentsForTypes, normDept, projectTypesOf } from '../../utils/projectTypeDepartments'
import Select from './Select'

// ── Project members cache (shared by every dropdown on the page) ─────────────
const MEMBERS_TTL_MS = 60 * 1000
const membersCache = new Map() // projectId → { at, promise }

function fetchProjectMemberIds(projectId) {
  const hit = membersCache.get(projectId)
  if (hit && Date.now() - hit.at < MEMBERS_TTL_MS) return hit.promise
  const promise = api.get(`/projects/${projectId}/members`)
    .then(r => (r.data?.data || [])
      .map(m => m.user_id)
      .filter(u => u && u.status !== 'inactive')
      .map(u => String(u._id ?? u)))
    .catch(() => [])
  membersCache.set(projectId, { at: Date.now(), promise })
  return promise
}

const idOf = (v) => (v && typeof v === 'object' ? String(v._id ?? '') : v ? String(v) : '')

export default function ProjectAssigneeSelect({
  projectId, projects = [], users = [], value = '', onChange,
  currentAssignee = null, className = 'input', compact = false,
}) {
  const [memberIds, setMemberIds] = useState([])
  const [loading,   setLoading]   = useState(false)
  const [showAll,   setShowAll]   = useState(false)

  const pid = idOf(projectId)
  const project = useMemo(() => projects.find(p => String(p._id) === pid) || null, [projects, pid])

  useEffect(() => {
    let cancelled = false
    setMemberIds([])
    if (!pid) return
    setLoading(true)
    fetchProjectMemberIds(pid).then(ids => { if (!cancelled) setMemberIds(ids) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [pid])

  const { team, deptMatch, others, depts } = useMemo(() => {
    const depts = departmentsForTypes(projectTypesOf(project))
    const teamIds = new Set(memberIds)
    ;(project?.team_members || []).forEach(m => teamIds.add(idOf(m)))
    ;(project?.assignees || []).forEach(m => teamIds.add(idOf(m)))
    if (project?.manager_id) teamIds.add(idOf(project.manager_id))

    const deptSet = new Set(depts.map(normDept))
    const team = [], deptMatch = [], others = []
    users.forEach(u => {
      if (teamIds.has(String(u._id))) team.push(u)
      else if (deptSet.has(normDept(u.department))) deptMatch.push(u)
      else others.push(u)
    })
    return { team, deptMatch, others, depts }
  }, [project, memberIds, users])

  const nothingMatches = !!pid && !loading && team.length === 0 && deptMatch.length === 0
  const showOthers = showAll || nothingMatches

  // Keep the current selection visible even if it falls outside the filter
  // (older task, or an assignee who has since been deactivated).
  const val = idOf(value)
  const listed = new Set([...team, ...deptMatch, ...(showOthers ? others : [])].map(u => String(u._id)))
  const selectedUser = val && !listed.has(val)
    ? users.find(u => String(u._id) === val) || (idOf(currentAssignee) === val ? currentAssignee : null)
    : null
  const selectedIsInactive = selectedUser && !users.some(u => String(u._id) === val)

  const label = (u) => `${u.name}${u.designation ? ` · ${u.designation}` : ''}`
  const textSize = compact ? 'text-[10px]' : 'text-xs'

  if (!pid) {
    return (
      <div>
        <Select className={className} disabled value="">
          <option value="">Select a project first</option>
        </Select>
        {!compact && <p className={`${textSize} text-gray-400 mt-1`}>Employees are listed based on the selected project.</p>}
      </div>
    )
  }

  return (
    <div>
      <Select className={className} value={val} onChange={e => onChange(e.target.value)}>
        <option value="">{loading ? 'Loading…' : 'Unassigned'}</option>
        {selectedUser && (
          <option value={val} disabled={selectedIsInactive}>
            {selectedUser.name}{selectedIsInactive ? ' (inactive)' : ' (outside project)'}
          </option>
        )}
        {team.length > 0 && (
          <optgroup label="✓ Project team">
            {team.map(u => <option key={u._id} value={u._id}>{label(u)}</option>)}
          </optgroup>
        )}
        {deptMatch.length > 0 && (
          <optgroup label={`✓ ${depts.join(', ')}`}>
            {deptMatch.map(u => <option key={u._id} value={u._id}>{label(u)}</option>)}
          </optgroup>
        )}
        {showOthers && others.length > 0 && (
          <optgroup label="Other employees">
            {others.map(u => <option key={u._id} value={u._id}>{`${label(u)}${u.department ? ` (${u.department})` : ''}`}</option>)}
          </optgroup>
        )}
      </Select>
      <div className={`flex items-center justify-between gap-2 mt-1 ${textSize}`}>
        <span className="text-gray-400 truncate">
          {nothingMatches
            ? 'No team or matching department for this project — showing everyone'
            : depts.length ? `Matched by project type: ${depts.join(', ')}` : 'Showing the project team'}
        </span>
        {!nothingMatches && others.length > 0 && (
          <label className="flex items-center gap-1 text-gray-500 cursor-pointer select-none whitespace-nowrap">
            <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} className="w-3 h-3 accent-blue-500" />
            Show all
          </label>
        )}
      </div>
    </div>
  )
}