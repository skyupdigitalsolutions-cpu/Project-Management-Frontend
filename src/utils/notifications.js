/** Name, icon and colour of each notification type, and helpers for its text. */
import {
  AlertTriangle, Bell, CalendarClock, CalendarDays, CalendarOff, CheckCircle2, ClipboardList, Clock,
  FileText, FolderKanban, ShieldCheck, UserPlus, Video,
} from 'lucide-react'

const TONE = {
  purple: 'bg-purple-50 text-primary',
  green:  'bg-green-50 text-green-700',
  red:    'bg-red-50 text-red-600',
  amber:  'bg-amber-50 text-amber-700',
  gray:   'bg-gray-100 text-gray-600',
}

const TYPES = {
  task_assigned:          ['Task assigned', ClipboardList, 'purple'],
  task_updated:           ['Task updated', ClipboardList, 'purple'],
  task_completed:         ['Task completed', CheckCircle2, 'green'],
  task_delayed:           ['Task delayed', AlertTriangle, 'red'],
  task_reassigned:        ['Task reassigned', ClipboardList, 'purple'],
  task_blocked:           ['Task blocked', AlertTriangle, 'red'],
  task_reminder:          ['Task reminder', CalendarClock, 'amber'],
  auto_assign:            ['Task assigned', ClipboardList, 'purple'],
  project_assigned:       ['Project assigned', FolderKanban, 'purple'],
  project_updated:        ['Project updated', FolderKanban, 'purple'],
  member_added:           ['Added to a project', UserPlus, 'purple'],
  member_removed:         ['Removed from a project', UserPlus, 'gray'],
  deadline_reminder:      ['Deadline reminder', CalendarClock, 'amber'],
  permission_requested:   ['Permission requested', ShieldCheck, 'amber'],
  permission_granted:     ['Permission granted', ShieldCheck, 'green'],
  permission_denied:      ['Permission denied', ShieldCheck, 'red'],
  approval_requested:     ['Approval requested', ShieldCheck, 'amber'],
  leave_requested:        ['Leave request', CalendarOff, 'amber'],
  leave_cover_assigned:   ['Leave cover', CalendarOff, 'purple'],
  wfh_requested:          ['Work from home request', CalendarOff, 'amber'],
  daily_report_submitted: ['Daily report', FileText, 'gray'],
  daily_plan_reminder:    ["Today's plan", CalendarClock, 'purple'],
  holiday_list:           ['Holiday list', CalendarDays, 'green'],
  meeting_invite:         ['Meeting invite', Video, 'purple'],
  system_alert:           ['System alert', AlertTriangle, 'amber'],
  general:                ['Message', Bell, 'gray'],
}

export const notificationLabel = (type) =>
  TYPES[type]?.[0] ?? String(type ?? 'general').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())

const LINK = /https?:\/\/\S+/

/** { title, text, link, page, Icon, tone } ready to show; page = { to, label } inside the app */
export function describeNotification(n) {
  let [title, Icon, tone] = TYPES[n.type] ?? [notificationLabel(n.type), Bell, 'gray']
  // The icon already says it: drop the emoji in front of the text
  let text = (n.message ?? '').replace(/^(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)+/u, '').trim()

  if (/^Overtime:/i.test(text)) {
    [title, Icon, tone] = ['Overtime', Clock, 'amber']
    text = text.replace(/^Overtime:\s*/i, '')
  }
  let link = null
  if (n.type === 'meeting_invite') {
    link = text.match(LINK)?.[0] ?? null
    if (link) text = text.replace(/(?:Join:\s*)?https?:\/\/\S+/, '').trim()
  }
  const page = n.type === 'holiday_list' && !n.is_sent
    ? { to: '/employee/attendance?tab=holidays', label: 'View holidays' } : null
  return { title, text, link, page, Icon, tone: TONE[tone] }
}