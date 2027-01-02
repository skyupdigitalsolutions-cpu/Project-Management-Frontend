// Employee Attendance page

import { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  LogIn, LogOut, Clock, CalendarOff, FileText, Image, BellElectric,
  CheckCircle2, XCircle, AlertCircle, Coffee, CalendarDays, PlayCircle, Home, Lock,
} from 'lucide-react'
import api, { fetchMyLeaves } from '../../api/axios'
import toast from 'react-hot-toast'
import { format, parseISO } from 'date-fns'
import { PageHeader, StatusBadge, Spinner, EmptyState, StatCard } from '../../components/common/UI'
import WfhRequestModal from '../../components/common/WfhRequestModal'
import HolidayList from '../../components/common/HolidayList'
import ApplyLeaveModal from '../../components/common/ApplyLeaveModal'
import { LEAVE_TYPES } from '../../utils/leaveTypes'

// ─── Constants ────────────────────────────────────────────────────────────────

const LEAVE_STATUS_CONFIG = {
  pending:  { color: 'text-amber-600 bg-amber-50 border-amber-200',       icon: AlertCircle  },
  approved: { color: 'text-emerald-600 bg-emerald-50 border-emerald-200', icon: CheckCircle2 },
  rejected: { color: 'text-red-600 bg-red-50 border-red-200',             icon: XCircle      },
}

function completedBreakMs(breaks) {
  return breaks.reduce((acc, b) => {
    if (b.start && b.end) return acc + (new Date(b.end) - new Date(b.start))
    return acc
  }, 0)
}

function fmtDuration(ms) {
  const m = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(m / 60)
  return h > 0 ? `${h}h ${m % 60}m` : `${m}m`
}

function calcNetHours(clockIn, clockOut, breakMs) {
  if (!clockIn || !clockOut) return null
  const gross = new Date(clockOut) - new Date(clockIn)
  const net   = Math.max(0, gross - breakMs)
  return (net / 3600000).toFixed(1)
}

function useLiveTick(active) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setTick(t => t + 1), 1000)
    return () => clearInterval(id)
  }, [active])
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function EmployeeAttendance() {
  // The open tab is in the address (?tab=holidays), so links can open it
  const [params, setParams] = useSearchParams()
  const activeTab    = ['leaves', 'holidays'].includes(params.get('tab')) ? params.get('tab') : 'attendance'
  const setActiveTab = (tab) => setParams(tab === 'attendance' ? {} : { tab }, { replace: true })
  const [today,      setToday]      = useState(null)
  const [history,    setHistory]    = useState([])
  const [leaves,     setLeaves]     = useState([])
  const [loading,    setLoading]    = useState(true)
  const [clocking,   setClocking]   = useState(false)
  const [breaking,   setBreaking]   = useState(false)
  const [leaveModal, setLeaveModal] = useState(false)
  const [wfhModal,   setWfhModal]   = useState(false)
  const [canClock,   setCanClock]   = useState(false)
  const [clockMode,  setClockMode]  = useState(null)   // 'wfh' | 'override' | null
  const [activeWfh,  setActiveWfh]  = useState(null)
  const [breaks,     setBreaks]     = useState([])

  const onBreak   = breaks.some(b => b.start && !b.end)

  useLiveTick(!!(today?.clock_in && !today?.clock_out))

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [t, h] = await Promise.allSettled([
        api.get('/attendance/today'),
        api.get('/attendance/my?limit=30'),
      ])
      if (t.status === 'fulfilled') {
        setToday(t.value.data.data)
        setBreaks(t.value.data.data?.breaks ?? [])
        setCanClock(!!t.value.data.can_manual_clock)
        setClockMode(t.value.data.clock_mode ?? null)
        setActiveWfh(t.value.data.active_wfh ?? null)
      }
      if (h.status === 'fulfilled') setHistory(h.value.data.data ?? [])
      const myLeaves = await fetchMyLeaves()
      setLeaves(myLeaves)
    } catch { toast.error('Failed to load attendance') }
    finally   { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const clockIn = async () => {
    setClocking(true)
    try {
      await api.post('/attendance/clock-in')
      toast.success('Clocked in!')
      load()
    } catch (e) { toast.error(e.response?.data?.message || 'Clock-in failed') }
    finally     { setClocking(false) }
  }

  const clockOut = async () => {
    setClocking(true)
    try {
      await api.patch('/attendance/clock-out')   // backend auto-closes any open break
      toast.success('Clocked out!')
      load()
    } catch (e) { toast.error(e.response?.data?.message || 'Clock-out failed') }
    finally     { setClocking(false) }
  }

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

  const present = history.filter(r => r.status === 'present' || r.status === 'late').length
  const absent  = history.filter(r => r.status === 'absent').length
  const onLeave = history.filter(r => r.status === 'on-leave').length
  const isDone  = !!(today?.clock_in && today?.clock_out)

  const ongoingBreak    = breaks.find(b => b.start && !b.end)
  const ongoingBreakMs  = ongoingBreak ? Math.max(0, new Date() - new Date(ongoingBreak.start)) : 0
  const totalBreakMs    = completedBreakMs(breaks) + ongoingBreakMs

  const grossMs = today?.clock_in && !today?.clock_out
    ? Math.max(0, new Date() - new Date(today.clock_in))
    : null

  const netHoursToday = isDone
    ? calcNetHours(today.clock_in, today.clock_out, completedBreakMs(breaks))
    : grossMs !== null
      ? (Math.max(0, grossMs - totalBreakMs) / 3600000).toFixed(1)
      : null

  return (
    <div className="space-y-6 animate-fade-in bg-gray-50 min-h-screen p-6">
      <PageHeader
        title="My Attendance"
        subtitle="Track your daily attendance and manage leave requests"
        action={
          <div className="flex items-center gap-2">
            <button onClick={() => setWfhModal(true)} className="btn-secondary">
              <Home size={16} /> Request WFH
            </button>
            <button onClick={() => setLeaveModal(true)} className="btn-primary">
              <CalendarOff size={16} /> Apply for Leave
            </button>
          </div>
        }
      />

      {/* ── Tab bar ── */}
      <div className="flex gap-1 bg-white border border-gray-200 p-1 rounded-xl w-fit shadow-sm">
        {[
          { id: 'attendance', label: 'Attendance',    icon: Clock       },
          { id: 'leaves',     label: `Leave Requests${leaves.length > 0 ? ` (${leaves.length})` : ''}`, icon: CalendarOff },
          { id: 'holidays',   label: 'Holidays',      icon: CalendarDays },
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.id
                ? 'bg-brand-600 text-gray-800 shadow'
                : 'text-gray-500 hover:text-gray-800'
            }`}>
            <tab.icon size={14} /> {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'attendance' && (
        <>
          {/* ── Today card ── */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-5">

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div>
                <p className="text-[16px] font-semibold text-gray-400 uppercase tracking-wider">
                  Today — {format(new Date(), 'EEEE, MMMM d, yyyy')}
                </p>

                {loading ? <Spinner size="sm" /> : (
                  <div className="mt-2 flex items-center gap-6 flex-wrap">

                    <div>
                      <p className="text-[16px] text-gray-400">Clock In</p>
                      <p className={`text-2xl font-bold font-mono mt-0.5 ${today?.clock_in ? 'text-emerald-600' : 'text-gray-300'}`}>
                        {today?.clock_in ? format(new Date(today.clock_in), 'HH:mm') : '--:--'}
                      </p>
                    </div>

                    <div className="text-gray-300 text-xl font-thin">→</div>

                    <div>
                      <p className="text-[16px] text-gray-400">Clock Out</p>
                      <p className={`text-2xl font-bold font-mono mt-0.5 ${today?.clock_out ? 'text-amber-500' : 'text-gray-300'}`}>
                        {today?.clock_out ? format(new Date(today.clock_out), 'HH:mm') : '--:--'}
                      </p>
                    </div>

                    {today?.clock_in && (
                      <div>
                        <p className="text-[16px] text-gray-400">Break</p>
                        <p className={`text-2xl font-bold font-mono mt-0.5 ${totalBreakMs > 0 ? 'text-orange-500' : 'text-gray-300'}`}>
                          {totalBreakMs > 0 ? fmtDuration(totalBreakMs) : '0m'}
                        </p>
                      </div>
                    )}

                    {netHoursToday !== null && (
                      <div>
                        <p className="text-[16px] text-gray-400">{isDone ? 'Net Hours' : 'Net (live)'}</p>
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
                    <button onClick={clockIn} disabled={clocking} className="btn-primary py-3 px-6 text-base">
                      {clocking ? <Spinner size="sm" /> : <LogIn size={18} />} Clock In
                      {clockMode === 'wfh' && <span className="ml-1 text-xs opacity-80">(WFH)</span>}
                    </button>
                  ) : (
                    <div className="px-5 py-3 bg-gray-50 border border-gray-200 rounded-xl flex items-start gap-2 max-w-xs">
                      <Lock size={15} className="text-gray-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-gray-600 text-sm font-medium">Clock-in via biometric machine</p>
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
                        className="flex items-center gap-2 py-3 px-5 text-sm font-semibold rounded-xl border border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100 transition-all"
                      >
                        {breaking ? <Spinner size="sm" /> : <Coffee size={16} />} Start Break
                      </button>
                    ) : (
                      <button
                        onClick={endBreak} disabled={breaking}
                        className="flex items-center gap-2 py-3 px-5 text-sm font-semibold rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-all animate-pulse"
                      >
                        {breaking ? <Spinner size="sm" /> : <PlayCircle size={16} />} End Break
                      </button>
                    )}

                    {/* Biometric records are clocked out by the machine, not the app */}
                    {today?.source === 'fingerprint' ? (
                      <div className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center gap-2">
                        <Lock size={14} className="text-gray-400 flex-shrink-0" />
                        <p className="text-gray-500 text-xs">Clock-out recorded by the machine</p>
                      </div>
                    ) : (
                      <button onClick={clockOut} disabled={clocking} className="btn-secondary py-3 px-6 text-base">
                        {clocking ? <Spinner size="sm" /> : <LogOut size={18} />} Clock Out
                      </button>
                    )}
                  </>

                ) : (
                  <div className="px-5 py-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <p className="text-emerald-600 font-semibold text-sm">✓ Completed for today</p>
                  </div>
                )}
              </div>
            </div>

            {/* ── Active WFH banner ── */}
            {activeWfh && !today?.clock_out && (
              <div className="flex items-center gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl">
                <Home size={16} className="text-blue-500 flex-shrink-0" />
                <p className="text-blue-700 text-sm">
                  Work from home approved {format(new Date(activeWfh.from_date), 'MMM d')} – {format(new Date(activeWfh.to_date), 'MMM d')}. You can clock in/out from the app today.
                </p>
              </div>
            )}

            {/* ── Live on-break banner ── */}
            {onBreak && ongoingBreak && (
              <div className="flex items-center gap-3 px-4 py-3 bg-orange-50 border border-orange-200 rounded-xl">
                <Coffee size={16} className="text-orange-500 flex-shrink-0 animate-bounce" />
                <div className="flex-1 min-w-0">
                  <p className="text-orange-600 font-semibold text-sm">On Break</p>
                  <p className="text-gray-500 text-[16px]">
                    Started at {format(new Date(ongoingBreak.start), 'HH:mm')}
                    &nbsp;·&nbsp;
                    Elapsed: {fmtDuration(ongoingBreakMs)}
                  </p>
                </div>
                <button
                  onClick={endBreak}
                  className="flex items-center gap-1.5 text-[16px] font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 hover:bg-emerald-100 transition-all"
                >
                  <PlayCircle size={13} /> Resume Work
                </button>
              </div>
            )}

            {/* ── Break log for today ── */}
            {breaks.length > 0 && (
              <div className="border-t border-gray-100 pt-4">
                <p className="text-[16px] font-semibold text-gray-400 uppercase tracking-wider mb-3">
                  Today's Break Log
                </p>
                <div className="space-y-2">
                  {breaks.map((b, i) => {
                    const bMs  = b.end
                      ? new Date(b.end) - new Date(b.start)
                      : new Date() - new Date(b.start)
                    const dur  = fmtDuration(bMs) + (b.end ? '' : ' (ongoing)')
                    return (
                      <div key={b.id ?? i} className="flex items-center gap-3 text-[16px]">
                        <span className="w-5 h-5 flex items-center justify-center rounded-full bg-orange-100 text-orange-500 font-bold text-[10px] flex-shrink-0">
                          {i + 1}
                        </span>
                        <span className="text-gray-500 font-mono">{format(new Date(b.start), 'HH:mm')}</span>
                        <span className="text-gray-400">→</span>
                        <span className="text-gray-500 font-mono">{b.end ? format(new Date(b.end), 'HH:mm') : '—'}</span>
                        <span className={`ml-auto font-semibold tabular-nums ${b.end ? 'text-orange-500' : 'text-amber-500'}`}>
                          {dur}
                        </span>
                      </div>
                    )
                  })}

                  <div className="pt-2 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-1 text-[16px]">
                    <span className="text-gray-400">Total break time</span>
                    <span className="text-right font-bold text-orange-500">{fmtDuration(totalBreakMs)}</span>
                    {netHoursToday !== null && (
                      <>
                        <span className="text-gray-400">Net working hours</span>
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
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-800">Attendance History</h3>
            </div>
            <div className="table-scroll">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    {['Date', 'Status', 'Clock In', 'Clock Out', 'Break', 'Net Hours'].map(h => (
                      <th key={h} className="table-header text-left text-gray-500">{h}</th>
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
                      <tr key={r._id} className="hover:bg-gray-50 transition-colors border-b border-gray-50">
                        <td className="table-cell font-mono text-[16px] text-gray-600">
                          {rowDate ? format(parseISO(rowDate), 'EEE, MMM d yyyy') : '—'}
                        </td>
                        <td className="table-cell"><StatusBadge status={r.status} /></td>
                        <td className="table-cell font-mono text-[16px] text-emerald-600">
                          {r.clock_in  ? format(new Date(r.clock_in),  'HH:mm') : '—'}
                        </td>
                        <td className="table-cell font-mono text-[16px] text-amber-500">
                          {r.clock_out ? format(new Date(r.clock_out), 'HH:mm') : '—'}
                        </td>
                        <td className="table-cell text-[16px] text-orange-500">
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
        </>
      )}

      {activeTab === 'leaves' && (
        <LeaveHistoryTab leaves={leaves} loading={loading} onApply={() => setLeaveModal(true)} />
      )}

      {activeTab === 'holidays' && <HolidayList />}

      {leaveModal && (
        <ApplyLeaveModal
          onClose={() => setLeaveModal(false)}
          onSuccess={() => { setLeaveModal(false); load(); setActiveTab('leaves') }}
        />
      )}

      <WfhRequestModal
        open={wfhModal}
        onClose={() => setWfhModal(false)}
        onSuccess={() => { setWfhModal(false); load() }}
      />
    </div>
  )
}

// ─── Leave History Tab ────────────────────────────────────────────────────────

function LeaveHistoryTab({ leaves, loading, onApply }) {
  if (loading) return <div className="flex justify-center py-12"><Spinner /></div>
  if (leaves.length === 0) return (
    <div className="bg-white border border-gray-200 rounded-2xl shadow-sm flex flex-col items-center justify-center py-16 text-center">
      <CalendarOff size={40} className="text-gray-300 mb-4" />
      <p className="text-gray-500 font-medium">No leave requests yet</p>
      <p className="text-gray-400 text-sm mt-1">Apply for a leave to get started</p>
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
          <div key={leave._id} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm hover:border-gray-300 transition-all">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-semibold text-gray-800 text-sm">{lt?.label ?? leave.leave_type}</h4>
                    <span className={`inline-flex items-center gap-1 text-[16px] px-2 py-0.5 rounded-full border ${cfg.color}`}>
                      <StatusIcon size={14} /> {leave.status}
                    </span>
                    {leave.is_urgent && (
                      <span className="inline-flex items-center text-[16px] gap-2 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-600">Urgent</span>
                    )}
                  </div>
                  <p className="text-gray-400 text-[16px] mt-1">
                    {leave.from_date ? format(parseISO(leave.from_date.slice(0, 10)), 'MMM d, yyyy') : '—'}
                    {' → '}
                    {leave.to_date   ? format(parseISO(leave.to_date.slice(0, 10)),   'MMM d, yyyy') : '—'}
                    {leave.days && <span className="ml-2 text-primary">({leave.days} day{leave.days !== 1 ? 's' : ''})</span>}
                  </p>
                  {leave.reason && <p className="text-gray-400 text-[16px] mt-1 italic">"{leave.reason}"</p>}
                  {leave.admin_note && (
                    <p className={`text-[16px] mt-2 px-2 py-1 rounded-lg border ${
                      leave.status === 'approved'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                        : 'bg-red-50 border-red-200 text-red-600'
                    }`}>Admin: {leave.admin_note}</p>
                  )}
                </div>
              </div>
              <p className="text-[16px] text-gray-400 flex-shrink-0">
                {leave.createdAt ? format(new Date(leave.createdAt), 'MMM d, yyyy') : ''}
              </p>
            </div>
            {leave.documents?.length > 0 && (
              <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap gap-2">
                {leave.documents.map((doc, i) => (
                  <a key={i} href={doc.url} target="_blank" rel="noreferrer"
                    className="flex items-center gap-1.5 text-[16px] text-gray-500 hover:text-gray-800 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-100 hover:border-gray-200 transition-all">
                    {doc.type?.startsWith('image') ? <Image size={12} /> : <FileText size={12} />}
                    {doc.name ?? `Document ${i + 1}`}
                  </a>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}