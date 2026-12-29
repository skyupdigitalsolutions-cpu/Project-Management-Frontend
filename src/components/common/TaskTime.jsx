/**
 * components/common/TaskTime.jsx
 * Everything on screen about the task clock, shared by employee, manager and admin:
 *   <TaskTime />        time taken + hold time, one line
 *   <TaskTimeDetails /> started / completed / every hold with its reason
 *   <TaskActions />     Start · Hold · Resume · Complete buttons
 *   <HoldReasonModal /> asks why the task goes on hold
 */
import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { Play, Pause, CheckCircle2, RotateCcw, Timer, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../api/axios'
import { Modal } from './UI'
import {
  timeSpent, totalHold, holdDuration, currentHold, formatDuration, statusFields,
} from '../../utils/taskTime'

/** Current time; ticks every second only while something is counting. */
function useNow(active) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return active ? now : Date.now()
}

const isCounting = (task) => !!task.timer_started_at || !!currentHold(task)
const when = (d) => format(new Date(d), 'dd MMM yyyy, h:mm a')

/** Live numbers of a task: { spent, held } in seconds, the open hold, is it running. */
export function useTaskClock(task) {
  const now = useNow(isCounting(task))
  return { spent: timeSpent(task, now), held: totalHold(task, now), hold: currentHold(task), running: !!task.timer_started_at }
}

export const hasTimeHistory = (task) => !!task.started_at || (task.hold_logs?.length ?? 0) > 0

// ─── One-line summary ─────────────────────────────────────────────────────────
export function TaskTime({ task, className = '' }) {
  const { spent, held, hold, running } = useTaskClock(task)

  let label = 'Not started'
  if (task.status === 'completed') label = spent ? `Time taken: ${formatDuration(spent)}` : 'Time not recorded'
  else if (task.started_at)        label = `Time spent: ${formatDuration(spent)}`
  else if (task.status === 'in-progress') label = 'Time not recorded'

  return (
    <div className={`text-xs space-y-0.5 ${className}`}>
      <p className="flex items-center gap-x-1.5 flex-wrap tabular-nums">
        <Timer size={12} className={running ? 'text-blue-600' : 'text-gray-400'} />
        <span className={`font-semibold ${running ? 'text-blue-600' : 'text-gray-700'}`}>{label}</span>
        {held > 0 && <span className="text-yellow-700">· On hold: {formatDuration(held)}</span>}
      </p>
      {hold && <p className="text-yellow-700 break-words">Hold reason: {hold.reason}</p>}
    </div>
  )
}

// ─── Full history ─────────────────────────────────────────────────────────────
export function TaskTimeDetails({ task }) {
  const now   = useNow(!!currentHold(task))
  const holds = task.hold_logs || []
  if (!hasTimeHistory(task)) return null

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-2 text-xs text-gray-600">
      <div className="flex flex-wrap gap-x-5 gap-y-1">
        {task.started_at   && <span>Started: <b className="font-semibold text-gray-800">{when(task.started_at)}</b></span>}
        {task.completed_at && <span>Completed: <b className="font-semibold text-gray-800">{when(task.completed_at)}</b></span>}
      </div>
      {holds.length > 0 && (
        <div className="space-y-1.5">
          <p className="font-semibold text-gray-700">Hold history ({holds.length})</p>
          <ul className="space-y-1.5">
            {holds.map(h => (
              <li key={h._id} className="border-l-2 border-yellow-400 pl-2.5">
                <p className="font-medium text-gray-800 break-words">{h.reason}</p>
                <p className="tabular-nums">
                  {when(h.held_at)} – {h.resumed_at ? when(h.resumed_at) : 'still on hold'}
                  {' '}({formatDuration(holdDuration(h, now))})
                  {h.held_by?.name && ` · by ${h.held_by.name}`}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// ─── Hold reason ──────────────────────────────────────────────────────────────
/** onSubmit(reason) should return a promise; the modal stays open if it rejects. */
export function HoldReasonModal({ task, onClose, onSubmit }) {
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const ready = reason.trim().length > 0

  const submit = async () => {
    if (!ready || saving) return
    setSaving(true)
    try { await onSubmit(reason.trim()) } catch { setSaving(false) }
  }

  return (
    <Modal
      open onClose={onClose} title="Put task on hold"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={!ready || saving}>
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Pause size={14} />} Put on hold
          </button>
        </>
      }
    >
      <p className="text-sm font-medium text-gray-800 mb-3">{task.title}</p>
      <label className="label" htmlFor="hold-reason">Reason for hold *</label>
      <textarea
        id="hold-reason" autoFocus rows={3} maxLength={500} className="input resize-none"
        placeholder="e.g. Waiting for content from the client"
        value={reason} onChange={e => setReason(e.target.value)}
      />
      <p className="text-xs text-gray-500 mt-1.5">The timer stops until the task is resumed.</p>
    </Modal>
  )
}

// ─── Buttons for the person doing the task ────────────────────────────────────
const BTN = 'inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap'
const BLUE   = 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
const GREEN  = 'bg-green-50 border-green-200 text-green-700 hover:bg-green-100'
const YELLOW = 'bg-yellow-50 border-yellow-300 text-yellow-700 hover:bg-yellow-100'
const PLAIN  = 'bg-white border-gray-200 text-gray-600 hover:border-gray-400'

const DONE_MESSAGE = {
  'in-progress': 'Timer started',
  'on-hold':     'Task put on hold',
  completed:     'Task completed',
}

/** onChange(fields) receives the changed fields to merge into the task. */
export function TaskActions({ task, onChange, disabled = false, title }) {
  const [busy, setBusy]       = useState(null)
  const [holding, setHolding] = useState(false)

  const change = async (status, hold_reason) => {
    setBusy(status)
    try {
      const { data } = await api.patch(`/tasks/${task._id}/status`, { status, hold_reason })
      toast.success(DONE_MESSAGE[status])
      setHolding(false)
      onChange(statusFields(data.data))
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to update the task')
      throw e
    } finally { setBusy(null) }
  }

  const button = (status, label, Icon, colour, onClick = () => change(status).catch(() => {})) => (
    <button type="button" className={`${BTN} ${colour}`} disabled={disabled || !!busy} title={title} onClick={onClick}>
      {busy === status ? <Loader2 size={12} className="animate-spin" /> : <Icon size={12} />} {label}
    </button>
  )

  const { status } = task
  // Already "in-progress" but no clock: the task is older than time tracking.
  const running = status === 'in-progress' && !!task.timer_started_at

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {(['todo', 'unassigned', 'blocked'].includes(status) || (status === 'in-progress' && !running)) &&
        button('in-progress', 'Start Task', Play, BLUE)}
      {status === 'on-hold' && button('in-progress', 'Resume', Play, BLUE)}
      {running && button('on-hold', 'Hold', Pause, YELLOW, () => setHolding(true))}
      {status === 'in-progress' && button('completed', 'Complete', CheckCircle2, GREEN)}
      {status === 'completed' && button('in-progress', 'Reopen', RotateCcw, PLAIN)}

      {holding && (
        <HoldReasonModal
          task={task}
          onClose={() => setHolding(false)}
          onSubmit={(reason) => change('on-hold', reason)}
        />
      )}
    </div>
  )
}