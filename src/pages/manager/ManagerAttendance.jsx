import { useEffect, useState, useCallback } from 'react'
import {
  LogIn, LogOut, Clock, Users, CalendarOff,   CheckCircle2, XCircle, AlertCircle, RefreshCw, UserMinus,   Coffee, PlayCircle, Home, Lock,
} from 'lucide-react'
import api, { fetchMyLeaves } from '../../api/axios'
import toast from 'react-hot-toast'
import { format, parseISO } from 'date-fns'
import { PageHeader, SelectInput, Modal, StatusBadge, Spinner, EmptyState, StatCard } from '../../components/common/UI'
import WfhRequestModal from '../../components/common/WfhRequestModal'
import ApplyLeaveModal from '../../components/common/ApplyLeaveModal'
import { LEAVE_TYPES } from '../../utils/leaveTypes'

// ─── Constants ────────────────────────────────────────────────────────────────

const LEAVE_STATUS_CONFIG = {
  pending:  { color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',       icon: AlertCircle  },
  approved: { color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20', icon: CheckCircle2 },
  rejected: { color: 'text-red-400 bg-red-500/10 border-red-500/20',             icon: XCircle      },
}

/** Sum of all completed (ended) break durations in milliseconds */
function completedBreakMs(breaks) {
  return breaks.reduce((acc, b) => {
    if (b.start && b.end) return acc + (new Date(b.end) - new Date(b.start))
    return acc
  }, 0)
}

/** Format ms → "Xh Ym" or "Ym" */
function fmtDuration(ms) {
  const m = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(m / 60)
  return h > 0 ? `${h}h ${m % 60}m` : `${m}m`
}

/** Net working hours = (clockOut - clockIn) - totalBreakMs */
function calcNetHours(clockIn, clockOut, breakMs) {
  if (!clockIn || !clockOut) return null
  const gross = new Date(clockOut) - new Date(clockIn)
  const net   = Math.max(0, gross - breakMs)
  return (net / 3600000).toFixed(1)
}

// ─── Live tick hook ───────────────────────────────────────────────────────────

function useLiveTick(active) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setTick(t => t + 1), 1000)
    return () => clearInterval(id)
  }, [active])
}

// ─── Tab button ───────────────────────────────────────────────────────────────

function TabBtn({ active, onClick, children }) {
  return (
    <button onClick={onClick} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
      active ? 'bg-brand-600 text-gray-800 shadow' : 'text-neutral hover:text-gray-800'
    }`}>{children}</button>
  )
}

// ─── Root component ───────────────────────────────────────────────────────────

export default function ManagerAttendance() {
  const [activeTab,  setActiveTab]  = useState('my')
  const [leaveModal, setLeaveModal] = useState(false)

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Attendance"
        subtitle="Track your attendance, apply for leave, and monitor your team"
        action={
          <button onClick={() => setLeaveModal(true)} className="btn-primary">
            <CalendarOff size={16} /> Apply for Leave
          </button>
        }
      />

      <div className="flex gap-1 bg-gray-50 p-1 rounded-xl w-fit">
        <TabBtn active={activeTab === 'my'} onClick={() => setActiveTab('my')}>
          <Clock size={14} /> My Attendance
        </TabBtn>
        <TabBtn active={activeTab === 'leaves'} onClick={() => setActiveTab('leaves')}>
          <CalendarOff size={14} /> My Leaves
        </TabBtn>
        <TabBtn active={activeTab === 'team'} onClick={() => setActiveTab('team')}>
          <Users size={14} /> Team Attendance
        </TabBtn>
      </div>

      {activeTab === 'my'     && <MyAttendanceTab />}
      {activeTab === 'leaves' && <MyLeavesTab onApply={() => setLeaveModal(true)} />}
      {activeTab === 'team'   && <TeamAttendanceTab />}

      {leaveModal && (
        <ApplyLeaveModal
          onClose={() => setLeaveModal(false)}
          onSuccess={() => { setLeaveModal(false); setActiveTab('leaves') }}
        />
      )}
    </div>
  )
}

// ─── My Attendance Tab (with break tracking) ──────────────────────────────────

function MyAttendanceTab() {
  const [today,   setToday]   = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [clocking,setClocking]= useState(false)
  const [breaking,setBreaking]= useState(false)
  const [breaks,  setBreaks]  = useState([])
  const [canClock,  setCanClock]  = useState(false)
  const [clockMode, setClockMode] = useState(null)
  const [activeWfh, setActiveWfh] = useState(null)
  const [wfhModal,  setWfhModal]  = useState(false)

  const onBreak = breaks.some(b => b.start && !b.end)

  // Tick every second while clocked in but not yet clocked out
  useLiveTick(!!(today?.clock_in && !today?.clock_out))

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [t, h] = await Promise.all([
        api.get('/attendance/today'),
        api.get('/attendance/my?limit=30'),
      ])
      setToday(t.data.data)
      setBreaks(t.data.data?.breaks ?? [])
      setCanClock(!!t.data.can_manual_clock)
      setClockMode(t.data.clock_mode ?? null)
      setActiveWfh(t.data.active_wfh ?? null)
      setHistory(h.data.data ?? [])
    } catch { toast.error('Failed to load attendance') }
    finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // ── Clock in / out ────────────────────────────────────────────────────────

  const clockIn = async () => {
    setClocking(true)
    try {
      await api.post('/attendance/clock-in')
      toast.success('Clocked in!')
      load()
    } catch (e) { toast.error(e.response?.data?.message || 'Failed') }
    finally     { setClocking(false) }
  }

  const clockOut = async () => {
    setClocking(true)
    try {
      await api.patch('/attendance/clock-out')   // backend auto-closes any open break
      toast.success('Clocked out!')
      load()
    } catch (e) { toast.error(e.response?.data?.message || 'Failed') }
    finally     { setClocking(false) }
  }

  // ── Break in / out ────────────────────────────────────────────────────────

  const startBreak = async () => {
    if (onBreak) return
    setBreaking(true)
    try {
      await api.post('/attendance/break/start')
      toast('Break started', { icon: '🟡' })
      load()
    } catch (e) { toast.error(e.response?.data?.message || 'Failed to start break') }
    finally     { setBreaking(false) }
  }

  const endBreak = async () => {
    if (!onBreak) return
    setBreaking(true)
    try {
      await api.patch('/attendance/break/end')
      toast.success('Break ended — back to work!')
      load()
    } catch (e) { toast.error(e.response?.data?.message || 'Failed to end break') }
    finally     { setBreaking(false) }
  }

  // ── Derived values ────────────────────────────────────────────────────────

  const present = history.filter(r => r.status === 'present' || r.status === 'late').length
  const absent  = history.filter(r => r.status === 'absent').length
  const onLeave = history.filter(r => r.status === 'on-leave').length
  const isDone  = !!(today?.clock_in && today?.clock_out)

  const ongoingBreak   = breaks.find(b => b.start && !b.end)
  const ongoingBreakMs = ongoingBreak ? Math.max(0, new Date() - new Date(ongoingBreak.start)) : 0
  const totalBreakMs   = completedBreakMs(breaks) + ongoingBreakMs

  const grossMs = today?.clock_in && !today?.clock_out
    ? Math.max(0, new Date() - new Date(today.clock_in))
    : null

  const netHoursToday = isDone
    ? calcNetHours(today.clock_in, today.clock_out, completedBreakMs(breaks))
    : grossMs !== null
      ? (Math.max(0, grossMs - totalBreakMs) / 3600000).toFixed(1)
      : null

  return (
    <div className="space-y-6">

      {/* ── Today card ── */}
      <div className="card space-y-5">

        {/* Time display + action buttons */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="text-[16px] font-semibold text-neutral uppercase tracking-wider">
              Today — {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </p>
            <button onClick={() => setWfhModal(true)} className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
              <Home size={13} /> Request WFH
            </button>

            {loading ? <Spinner size="sm" /> : (
              <div className="mt-2 flex items-center gap-6 flex-wrap">

                <div>
                  <p className="text-[16px] text-neutral">Clock In</p>
                  <p className={`text-2xl font-bold font-mono mt-0.5 ${today?.clock_in ? 'text-emerald-400' : 'text-neutral'}`}>
                    {today?.clock_in ? format(new Date(today.clock_in), 'HH:mm') : '--:--'}
                  </p>
                </div>

                <div className="text-neutral text-xl font-thin">→</div>

                <div>
                  <p className="text-[16px] text-neutral">Clock Out</p>
                  <p className={`text-2xl font-bold font-mono mt-0.5 ${today?.clock_out ? 'text-amber-400' : 'text-neutral'}`}>
                    {today?.clock_out ? format(new Date(today.clock_out), 'HH:mm') : '--:--'}
                  </p>
                </div>

                {/* Break total — shown once clocked in */}
                {today?.clock_in && (
                  <div>
                    <p className="text-[16px] text-neutral">Break</p>
                    <p className={`text-2xl font-bold font-mono mt-0.5 ${totalBreakMs > 0 ? 'text-orange-400' : 'text-neutral'}`}>
                      {totalBreakMs > 0 ? fmtDuration(totalBreakMs) : '0m'}
                    </p>
                  </div>
                )}

                {/* Net working hours */}
                {netHoursToday !== null && (
                  <div>
                    <p className="text-[16px] text-neutral">{isDone ? 'Net Hours' : 'Net (live)'}</p>
                    <p className="text-2xl font-bold font-mono mt-0.5 text-primary">
                      {netHoursToday}h
                    </p>
                  </div>
                )}

                {today?.status && <div className="mt-1"><StatusBadge status={today.status} /></div>}
              </div>
            )}
          </div>

          {/* ── Action buttons ── */}
          <div className="flex items-center gap-3 flex-shrink-0 flex-wrap">
            {!today?.clock_in ? (
              canClock ? (
                <button onClick={clockIn} disabled={clocking} className="btn-primary py-3 px-6 text-base flex items-center gap-2">
                  {clocking ? <Spinner size="sm" /> : <LogIn size={18} />} Clock In
                  {clockMode === 'wfh' && <span className="text-xs opacity-80">(WFH)</span>}
                </button>
              ) : (
                <div className="px-5 py-3 bg-gray-500/10 border border-gray-500/20 rounded-xl flex items-start gap-2 max-w-xs">
                  <Lock size={15} className="text-neutral flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-gray-300 text-sm font-medium">Clock-in via biometric machine</p>
                    <button onClick={() => setWfhModal(true)} className="text-primary text-xs font-semibold hover:underline mt-0.5">
                      Working from home? Request WFH →
                    </button>
                  </div>
                </div>
              )

            ) : !today?.clock_out ? (
              <>
                {/* Breaks are always taken from the app — even on biometric attendance */}
                {!onBreak ? (
                  <button
                    onClick={startBreak} disabled={breaking}
                    className="flex items-center gap-2 py-3 px-5 text-sm font-semibold rounded-xl border border-orange-500/30 bg-orange-500/10 text-orange-400 hover:bg-orange-500/20 transition-all"
                  >
                    {breaking ? <Spinner size="sm" /> : <Coffee size={16} />} Start Break
                  </button>
                ) : (
                  <button
                    onClick={endBreak} disabled={breaking}
                    className="flex items-center gap-2 py-3 px-5 text-sm font-semibold rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-all animate-pulse"
                  >
                    {breaking ? <Spinner size="sm" /> : <PlayCircle size={16} />} End Break
                  </button>
                )}

                {/* Biometric records are clocked out by the machine, not the app */}
                {today?.source === 'fingerprint' ? (
                  <div className="px-4 py-3 bg-gray-500/10 border border-gray-500/20 rounded-xl flex items-center gap-2">
                    <Lock size={14} className="text-neutral flex-shrink-0" />
                    <p className="text-neutral text-xs">Clock-out recorded by the machine</p>
                  </div>
                ) : (
                  <button onClick={clockOut} disabled={clocking} className="btn-secondary py-3 px-6 text-base flex items-center gap-2">
                    {clocking ? <Spinner size="sm" /> : <LogOut size={18} />} Clock Out
                  </button>
                )}
              </>

            ) : (
              <div className="px-5 py-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <p className="text-emerald-400 font-semibold text-sm">✓ Completed for today</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Active WFH banner ── */}
        {activeWfh && !today?.clock_out && (
          <div className="flex items-center gap-3 px-4 py-3 bg-blue-500/10 border border-blue-500/20 rounded-xl">
            <Home size={16} className="text-blue-400 flex-shrink-0" />
            <p className="text-blue-300 text-sm">
              Work from home approved {format(new Date(activeWfh.from_date), 'MMM d')} – {format(new Date(activeWfh.to_date), 'MMM d')}. You can clock in/out from the app today.
            </p>
          </div>
        )}

        {/* ── Live on-break banner ── */}
        {onBreak && ongoingBreak && (
          <div className="flex items-center gap-3 px-4 py-3 bg-orange-500/10 border border-orange-500/20 rounded-xl">
            <Coffee size={16} className="text-orange-400 flex-shrink-0 animate-bounce" />
            <div className="flex-1 min-w-0">
              <p className="text-orange-400 font-semibold text-sm">On Break</p>
              <p className="text-neutral text-[16px]">
                Started at {format(new Date(ongoingBreak.start), 'HH:mm')}
                &nbsp;·&nbsp;
                Elapsed: {fmtDuration(ongoingBreakMs)}
              </p>
            </div>
            <button
              onClick={endBreak}
              className="flex items-center gap-1.5 text-[16px] font-semibold px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition-all"
            >
              <PlayCircle size={13} /> Resume Work
            </button>
          </div>
        )}

        {/* ── Break log for today ── */}
        {breaks.length > 0 && (
          <div className="border-t border-gray-100 pt-4">
            <p className="text-[16px] font-semibold text-neutral uppercase tracking-wider mb-3">
              Today's Break Log
            </p>
            <div className="space-y-2">
              {breaks.map((b, i) => {
                const bMs = b.end
                  ? new Date(b.end) - new Date(b.start)
                  : new Date() - new Date(b.start)
                const dur = fmtDuration(bMs) + (b.end ? '' : ' (ongoing)')
                return (
                  <div key={b.id ?? i} className="flex items-center gap-3 text-[16px]">
                    <span className="w-5 h-5 flex items-center justify-center rounded-full bg-orange-500/10 text-orange-400 font-bold text-[10px] flex-shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-neutral font-mono">{format(new Date(b.start), 'HH:mm')}</span>
                    <span className="text-neutral">→</span>
                    <span className="text-neutral font-mono">{b.end ? format(new Date(b.end), 'HH:mm') : '—'}</span>
                    <span className={`ml-auto font-semibold tabular-nums ${b.end ? 'text-orange-400' : 'text-amber-400'}`}>
                      {dur}
                    </span>
                  </div>
                )
              })}

              {/* Summary row */}
              <div className="pt-2 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-1 text-[16px]">
                <span className="text-neutral">Total break time</span>
                <span className="text-right font-bold text-orange-400">{fmtDuration(totalBreakMs)}</span>
                {netHoursToday !== null && (
                  <>
                    <span className="text-neutral">Net working hours</span>
                    <span className="text-right font-bold text-primary">{netHoursToday}h</span>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Present Days" value={present} icon={Clock} color="emerald" />
        <StatCard label="Absent Days"  value={absent}  icon={Clock} color="red"     />
        <StatCard label="On Leave"     value={onLeave} icon={Clock} color="amber"   />
      </div>

      {/* ── History table ── */}
      <div className="card !p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-sm font-semibold text-gray-800">My Attendance History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-100/50">
              <tr>
                {['Date', 'Status', 'Clock In', 'Clock Out', 'Break', 'Net Hours'].map(h => (
                  <th key={h} className="table-header text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="py-12 text-center"><Spinner /></td></tr>
              ) : history.length === 0 ? (
                <tr><td colSpan={6}><EmptyState icon={Clock} title="No attendance records" /></td></tr>
              ) : history.map(r => {
                const rowDate    = r.date ? r.date.slice(0, 10) : null
                const rowBreakMs = (r.break_minutes ?? 0) * 60000 || completedBreakMs(r.breaks ?? [])
                const netHrs     = calcNetHours(r.clock_in, r.clock_out, rowBreakMs)
                return (
                  <tr key={r._id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="table-cell font-mono text-[16px]">
                      {rowDate ? format(parseISO(rowDate), 'EEE, MMM d yyyy') : '—'}
                    </td>
                    <td className="table-cell"><StatusBadge status={r.status} /></td>
                    <td className="table-cell font-mono text-[16px] text-emerald-400">
                      {r.clock_in  ? format(new Date(r.clock_in),  'HH:mm') : '—'}
                    </td>
                    <td className="table-cell font-mono text-[16px] text-amber-400">
                      {r.clock_out ? format(new Date(r.clock_out), 'HH:mm') : '—'}
                    </td>
                    <td className="table-cell text-[16px] text-orange-400">
                      {rowBreakMs > 0 ? fmtDuration(rowBreakMs) : '—'}
                    </td>
                    <td className="table-cell text-[16px] text-primary font-semibold">
                      {netHrs ? `${netHrs}h` : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <WfhRequestModal
        open={wfhModal}
        onClose={() => setWfhModal(false)}
        onSuccess={() => { setWfhModal(false); load() }}
      />
    </div>
  )
}

// ─── My Leaves Tab ────────────────────────────────────────────────────────────

function MyLeavesTab({ onApply }) {
  const [leaves,  setLeaves]  = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchMyLeaves().then(data => setLeaves(data)).catch(() => {}).finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="flex justify-center py-12"><Spinner /></div>
  if (leaves.length === 0) return (
    <div className="card flex flex-col items-center justify-center py-16 text-center">
      <CalendarOff size={40} className="text-neutral mb-4" />
      <p className="text-neutral font-medium">No leave requests yet</p>
      <button onClick={onApply} className="btn-primary mt-4"><CalendarOff size={15} /> Apply for Leave</button>
    </div>
  )
  return (
    <div className="space-y-3">
      {leaves.map(leave => {
        const cfg        = LEAVE_STATUS_CONFIG[leave.status] ?? LEAVE_STATUS_CONFIG.pending
        const StatusIcon = cfg.icon
        const lt         = LEAVE_TYPES.find(t => t.value === leave.leave_type)
        return (
          <div key={leave._id} className="card hover:border-gray-200 transition-all">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-semibold text-gray-800 text-sm">{lt?.label ?? leave.leave_type}</h4>
                    <span className={`inline-flex items-center gap-1 text-[16px] px-2 py-0.5 rounded-full border ${cfg.color}`}>
                      <StatusIcon size={11} /> {leave.status}
                    </span>
                    {leave.is_urgent && (
                      <span className="text-[16px] px-2 py-0.5 rounded-full bg-red-500/10 border border-red-500/20 text-red-400">Urgent</span>
                    )}
                  </div>
                  <p className="text-neutral text-[16px] mt-1">
                    {leave.from_date ? format(parseISO(leave.from_date.slice(0, 10)), 'MMM d, yyyy') : '—'}
                    {' → '}
                    {leave.to_date   ? format(parseISO(leave.to_date.slice(0, 10)),   'MMM d, yyyy') : '—'}
                    {leave.days && <span className="ml-2 text-primary">({leave.days} day{leave.days !== 1 ? 's' : ''})</span>}
                  </p>
                  {leave.reason && <p className="text-neutral text-[16px] mt-1 italic">"{leave.reason}"</p>}
                  {leave.admin_note && (
                    <p className={`text-[16px] mt-2 px-2 py-1 rounded-lg border ${
                      leave.status === 'approved'
                        ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400'
                        : 'bg-red-500/5 border-red-500/20 text-red-400'
                    }`}>
                      Admin: {leave.admin_note}
                    </p>
                  )}
                </div>
              </div>
              <p className="text-[16px] text-neutral flex-shrink-0">
                {leave.createdAt ? format(new Date(leave.createdAt), 'MMM d, yyyy') : ''}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ─── Team Attendance Tab ──────────────────────────────────────────────────────

function TeamAttendanceTab() {
  const [records,     setRecords]     = useState([])
  const [users,       setUsers]       = useState([])
  const [loading,     setLoading]     = useState(true)
  const [dateF,       setDateF]       = useState(format(new Date(), 'yyyy-MM-dd'))
  const [statusF,     setStatusF]     = useState('')
  const [absentModal, setAbsentModal] = useState(false)
  const [absentIds,   setAbsentIds]   = useState([])
  const [saving,      setSaving]      = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (dateF)   params.date   = dateF
      if (statusF) params.status = statusF
      const [r, u] = await Promise.all([
        api.get('/attendance', { params }),
        api.get('/users', { params: { role: 'employee', status: 'active' } }),
      ])
      setRecords(r.data.data ?? [])
      setUsers(u.data.data ?? [])
    } catch { toast.error('Failed to load') }
    finally   { setLoading(false) }
  }, [dateF, statusF])

  useEffect(() => { load() }, [load])

  const handleMarkAbsent = async () => {
    if (!absentIds.length) { toast.error('Select at least one'); return }
    setSaving(true)
    try {
      await api.post('/attendance/mark-absent', { user_ids: absentIds, date: dateF })
      toast.success('Marked absent')
      setAbsentModal(false)
      setAbsentIds([])
      load()
    } catch (e) { toast.error(e.response?.data?.message || 'Failed') }
    finally     { setSaving(false) }
  }

  const present = records.filter(r => r.status === 'present').length
  const absent  = records.filter(r => r.status === 'absent').length
  const late    = records.filter(r => r.status === 'late').length

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button className="btn-secondary flex items-center gap-2" onClick={() => setAbsentModal(true)}>
          <UserMinus size={16} /> Mark Absent
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Present" value={present} icon={Clock} color="emerald" />
        <StatCard label="Absent"  value={absent}  icon={Clock} color="red"     />
        <StatCard label="Late"    value={late}    icon={Clock} color="amber"   />
      </div>
      <div className="flex flex-wrap gap-3">
        <input type="date" value={dateF} onChange={e => setDateF(e.target.value)} className="input w-44" />
        <SelectInput value={statusF} onChange={setStatusF} placeholder="All statuses"
          options={['present', 'absent', 'late', 'on-leave', 'half-day'].map(s => ({ value: s, label: s }))} className="w-40" />
        <button onClick={load} className="btn-secondary px-3"><RefreshCw size={15} /></button>
      </div>
      <div className="card !p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-100/50">
              <tr>
                {['Employee', 'Department', 'Status', 'Clock In', 'Clock Out', 'Hours'].map(h => (
                  <th key={h} className="table-header text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="py-16 text-center"><Spinner /></td></tr>
              ) : records.length === 0 ? (
                <tr><td colSpan={6}><EmptyState icon={Clock} title="No records" description="Try a different date" /></td></tr>
              ) : records.map(r => {
                const hrs = r.clock_in && r.clock_out
                  ? ((new Date(r.clock_out) - new Date(r.clock_in)) / 3600000).toFixed(1)
                  : null
                return (
                  <tr key={r._id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="table-cell">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-[16px]">
                          {(r.user_id?.name ?? '?').charAt(0).toUpperCase()}
                        </div>
                        <span className="text-sm font-medium text-gray-800">{r.user_id?.name ?? '—'}</span>
                      </div>
                    </td>
                    <td className="table-cell text-neutral text-sm">{r.user_id?.department ?? '—'}</td>
                    <td className="table-cell"><StatusBadge status={r.status} /></td>
                    <td className="table-cell text-neutral font-mono text-[16px]">
                      {r.clock_in  ? format(new Date(r.clock_in),  'HH:mm') : '—'}
                    </td>
                    <td className="table-cell text-neutral font-mono text-[16px]">
                      {r.clock_out ? format(new Date(r.clock_out), 'HH:mm') : '—'}
                    </td>
                    <td className="table-cell text-neutral text-[16px]">{hrs ? `${hrs}h` : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
      <Modal open={absentModal} onClose={() => { setAbsentModal(false); setAbsentIds([]) }} title="Mark Users Absent"
        footer={
          <>
            <button className="btn-secondary" onClick={() => { setAbsentModal(false); setAbsentIds([]) }} disabled={saving}>Cancel</button>
            <button className="btn-primary" onClick={handleMarkAbsent} disabled={saving}>Mark Absent</button>
          </>
        }>
        <div className="space-y-3">
          <p className="text-sm text-neutral">
            Select employees to mark absent for <span className="text-gray-800 font-semibold">{dateF}</span>:
          </p>
          <div className="max-h-60 overflow-y-auto space-y-1 border border-gray-100 rounded-xl p-2">
            {users.map(u => (
              <label key={u._id} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-50 cursor-pointer">
                <input type="checkbox" checked={absentIds.includes(u._id)}
                  onChange={e => setAbsentIds(ids => e.target.checked ? [...ids, u._id] : ids.filter(id => id !== u._id))}
                  className="w-4 h-4 accent-brand-500" />
                <span className="text-sm text-gray-600">{u.name}</span>
              </label>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  )
}