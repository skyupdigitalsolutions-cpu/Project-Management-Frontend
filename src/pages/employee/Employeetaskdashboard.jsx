/**
 * EmployeeTaskDashboard.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Employee view: today's tasks, upcoming schedule, and workload overview.
 *
 * ROUTE: /employee/my-tasks  (replaces or alongside MyTasksEnhanced.jsx)
 *
 * FEATURES:
 *  - Today's tasks with scheduled hours
 *  - Daily capacity bar (X / 8 hrs used)
 *  - Start / Hold / Resume / Complete with time tracking
 *  - Overdue tasks highlighted
 *  - Weekly schedule view
 */

import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../context/AuthContext'
import api from '../../api/axios'
import { useLiveUpdates, useLatestRequest } from '../../utils/liveUpdates'
import toast from 'react-hot-toast'
import {
  CheckCircle2, AlertTriangle, Loader2, RefreshCw, BarChart2,
} from 'lucide-react'
import { TaskTimeDetails, TaskActions, hasTimeHistory } from '../../components/common/TaskTime'
import { isPastDue } from '../../utils/taskTime'
import { TaskFacts, StatusPill, Priority, CardLink } from '../../components/common/TaskCardParts'

// ─── Constants ────────────────────────────────────────────────────────────────

function fmt(date) {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

function fmtFull(date) {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })
}

function isToday(date) {
  if (!date) return false
  const d = new Date(date)
  const t = new Date()
  return d.getDate() === t.getDate() && d.getMonth() === t.getMonth() && d.getFullYear() === t.getFullYear()
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function EmployeeTaskDashboard() {
  const { user } = useAuth()
  const [loading,  setLoading]  = useState(true)
  const [tasks,    setTasks]    = useState([])
  const [view,     setView]     = useState('today')   // 'today' | 'upcoming' | 'all'

  // quiet = refresh in the background: no spinner, no error toast
  const newRequest = useLatestRequest()
  const fetchTasks = useCallback(async (quiet) => {
    const isLatest = newRequest()
    if (quiet !== true) setLoading(true)
    try {
      const res = await api.get('/tasks', {
        params: { assigned_to: user._id, limit: 100 },
      })
      const allTasks = res.data?.data?.tasks || res.data?.data || []
      if (!isLatest()) return
      setTasks(allTasks)
    } catch {
      if (quiet !== true) toast.error('Failed to load tasks')
    } finally {
      if (isLatest()) setLoading(false)
    }
  }, [user._id, newRequest])

  useEffect(() => { fetchTasks() }, [fetchTasks])
  useLiveUpdates(['tasks', 'projects'], () => fetchTasks(true))

  // ─── Computed views ────────────────────────────────────────────────────────

  const todayTasks = tasks.filter(t =>
    (isToday(t.start_date) || t.status === 'in-progress') &&
    t.status !== 'completed' && t.status !== 'cancelled'
  )

  const upcomingTasks = tasks.filter(t => {
    if (!t.start_date) return false
    if (t.status === 'completed' || t.status === 'cancelled') return false
    const start = new Date(t.start_date)
    const today = new Date(); today.setHours(0,0,0,0)
    return start > today
  }).sort((a,b) => new Date(a.start_date) - new Date(b.start_date))

  const overdueTasks = tasks.filter(isPastDue)

  // ─── Daily capacity ────────────────────────────────────────────────────────
  const dailyCap = user.dailyWorkingHours || 8
  const todayHours = todayTasks.reduce((s, t) => s + (t.estimated_hours || 0), 0)
  const capacityPct = Math.min(100, Math.round((todayHours / dailyCap) * 100))

  // ─── Status update ─────────────────────────────────────────────────────────
  const applyChange = (taskId, fields) =>
    setTasks(prev => prev.map(t => t._id === taskId ? { ...t, ...fields } : t))

  // ─── Displayed tasks ───────────────────────────────────────────────────────
  const displayTasks =
    view === 'today'    ? todayTasks    :
    view === 'upcoming' ? upcomingTasks :
    tasks.filter(t => t.status !== 'cancelled')

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-3xl mx-auto p-4 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">My Tasks</h1>
          <p className="text-sm text-gray-500">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <button onClick={fetchTasks} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title="Refresh">
          <RefreshCw className="w-4 h-4 text-gray-500" />
        </button>
      </div>

      {/* ── Summary Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SummaryCard
          label="Today"
          value={todayTasks.length}
          sub={`${todayHours}h scheduled`}
          color="indigo"
          active={view === 'today'}
          onClick={() => setView('today')}
        />
        <SummaryCard
          label="Upcoming"
          value={upcomingTasks.length}
          sub="next tasks"
          color="info"
          active={view === 'upcoming'}
          onClick={() => setView('upcoming')}
        />
        <SummaryCard
          label="Overdue"
          value={overdueTasks.length}
          sub="need attention"
          color={overdueTasks.length > 0 ? 'red' : 'green'}
          active={false}
          onClick={() => setView('all')}
        />
      </div>

      {/* ── Daily Capacity Bar ── */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
            <BarChart2 className="w-4 h-4 text-indigo-500" />
            Today's Capacity
          </div>
          <span className="text-sm text-gray-500">
            {todayHours}h / {dailyCap}h used
          </span>
        </div>
        <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              capacityPct >= 100 ? 'bg-red-500' :
              capacityPct >= 75  ? 'bg-orange-500' :
              capacityPct >= 50  ? 'bg-yellow-500' : 'bg-indigo-500'
            }`}
            style={{ width: `${capacityPct}%` }}
          />
        </div>
        {capacityPct >= 100 && (
          <p className="text-[16px] text-red-600 mt-1.5 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Daily capacity exceeded — some tasks may be rescheduled
          </p>
        )}
      </div>

      {/* ── View Tabs ── */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
        {[['today','Today'], ['upcoming','Upcoming'], ['all','All Tasks']].map(([v, label]) => (
          <button key={v} onClick={() => setView(v)}
            className={`flex-1 text-sm py-1.5 rounded-md font-medium transition-colors ${
              view === v ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Task List ── */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
        </div>
      ) : displayTasks.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          <CheckCircle2 className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="font-medium">
            {view === 'today' ? 'No tasks scheduled for today!' : 'No tasks found'}
          </p>
          {view === 'today' && <p className="text-sm mt-1">Enjoy your free time 🎉</p>}
        </div>
      ) : (
        <div className="space-y-3">
          {displayTasks.map(task => (
            <TaskCard
              key={task._id}
              task={task}
              onChange={fields => applyChange(task._id, fields)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Summary Card ─────────────────────────────────────────────────────────────

function SummaryCard({ label, value, sub, color, active, onClick }) {
  const colors = {
    indigo: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    blue:   'border-blue-200 bg-blue-50 text-blue-700',
    red:    'border-red-200 bg-red-50 text-red-700',
    green:  'border-green-200 bg-green-50 text-green-700',
  }
  return (
    <button
      onClick={onClick}
      className={`rounded-xl border p-3 text-left transition-all ${
        active ? colors[color] + ' ring-2 ring-offset-1 ring-current' : 'border-gray-200 bg-white hover:border-gray-300'
      }`}
    >
      <div className={`text-2xl font-bold ${active ? '' : 'text-gray-800'}`}>{value}</div>
      <div className={`text-[16px] font-medium mt-0.5 ${active ? '' : 'text-gray-500'}`}>{label}</div>
      <div className={`text-[16px] mt-0.5 opacity-70`}>{sub}</div>
    </button>
  )
}

// ─── Task Card ────────────────────────────────────────────────────────────────

function TaskCard({ task, onChange }) {
  const [showHistory, setShowHistory] = useState(false)
  const overdue = isPastDue(task)
  const needsPermission = task.status === 'blocked' || (task.requires_permission && task.permission_status !== 'granted')

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-gray-900 leading-snug break-words">{task.title}</h3>
            <p className="mt-1 text-sm text-gray-500 truncate">
              {[task.project_id?.title, task.assignment_id?.title].filter(Boolean).join(' · ') || 'No project'}
            </p>
          </div>
          <StatusPill status={task.status} />
        </div>
        {task.description && <p className="mt-2 text-sm text-gray-600 line-clamp-2">{task.description}</p>}
        {task.is_locked && (
          <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {task.lock_reason || 'Locked until earlier phases are completed'}
          </p>
        )}

        <div className="mt-4">
          <TaskFacts
            task={task} className="grid-cols-2 sm:grid-cols-3"
            facts={[
              ['Priority',  <Priority value={task.priority} />],
              ['Schedule',  task.start_date || task.end_date ? `${fmt(task.start_date)} – ${fmt(task.end_date)}` : '—'],
              ['Tentative date',  task.due_date ? `${fmtFull(task.due_date)}${overdue ? ' (overdue)' : ''}` : '—', overdue ? 'text-red-600' : undefined],
              ['Estimated', task.estimated_hours ? `${task.estimated_hours}h` : '—'],
            ]}
          />
        </div>
      </div>

      {(!task.is_locked || hasTimeHistory(task)) && (
        <div className="flex items-center justify-between gap-3 flex-wrap px-5 py-3 border-t border-gray-100">
          {task.is_locked ? <span /> : (
            <TaskActions
              task={task}
              onChange={onChange}
              disabled={needsPermission}
              title={needsPermission ? 'Task is blocked — get permission first' : undefined}
            />
          )}
          {hasTimeHistory(task) && (
            <CardLink active={showHistory} aria-expanded={showHistory} onClick={() => setShowHistory(v => !v)}>
              {showHistory ? 'Hide time history' : 'Time history'}
            </CardLink>
          )}
        </div>
      )}
      {showHistory && <div className="px-5 pb-5"><TaskTimeDetails task={task} /></div>}
    </div>
  )
}