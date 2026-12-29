/**
 * utils/taskTime.js
 * Helpers for the task clock. The numbers come from the backend
 * (services/taskTimer.js); this file only adds the running stretch and formats.
 */

const seconds = (from, to) => Math.max(0, Math.floor((new Date(to) - new Date(from)) / 1000))

/** Seconds worked so far, hold time excluded. */
export const timeSpent = (task, now = Date.now()) =>
  (task.time_spent_seconds || 0) + (task.timer_started_at ? seconds(task.timer_started_at, now) : 0)

/** Seconds one hold lasted (or has lasted so far). */
export const holdDuration = (hold, now = Date.now()) => seconds(hold.held_at, hold.resumed_at || now)

export const totalHold = (task, now = Date.now()) =>
  (task.hold_logs || []).reduce((sum, h) => sum + holdDuration(h, now), 0)

/** The hold that is still open, if any. */
export const currentHold = (task) =>
  task.status === 'on-hold' ? (task.hold_logs || []).filter(h => !h.resumed_at).pop() ?? null : null

/** 45s · 12m 05s · 3h 07m */
export function formatDuration(total) {
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = Math.floor(total % 60)
  const pad = (n) => String(n).padStart(2, '0')
  if (h) return `${h}h ${pad(m)}m`
  if (m) return `${m}m ${pad(s)}s`
  return `${s}s`
}

/** Only the fields a status change touches, to merge into a task already on screen. */
export const statusFields = (t) => ({
  status:             t.status,
  started_at:         t.started_at,
  timer_started_at:   t.timer_started_at,
  time_spent_seconds: t.time_spent_seconds,
  hold_logs:          t.hold_logs,
  completed_at:       t.completed_at,
  actual_hours:       t.actual_hours,
  progress_percent:   t.progress_percent,
})
/** Past the due date shown on the card (a task due today is not overdue yet). */
export const isPastDue = (task) =>
  !!task.due_date && !task.is_locked && !['completed', 'cancelled'].includes(task.status) &&
  new Date(task.due_date).setHours(23, 59, 59, 999) < Date.now()