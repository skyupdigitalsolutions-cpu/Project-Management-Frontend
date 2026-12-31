/**
 * pages/shared/Notifications.jsx
 * Notifications page of admins and managers: inbox and sent, grouped by day.
 */
import { useEffect, useMemo, useState, useCallback } from 'react'
import { format, isToday, isYesterday } from 'date-fns'
import { Bell, CheckCheck, RefreshCw, Reply, Send, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../api/axios'
import { useLiveUpdates, useLatestRequest } from '../../utils/liveUpdates'
import { notificationLabel } from '../../utils/notifications'
import NotificationCard from '../../components/common/NotificationCard'
import { ConfirmModal, EmptyState, FormField, Modal, PageHeader, SelectInput, Spinner } from '../../components/common/UI'

const TYPES = ['general', 'task_assigned', 'task_updated', 'task_completed', 'project_assigned', 'project_updated', 'member_added', 'member_removed', 'deadline_reminder', 'meeting_invite']
  .map(t => ({ value: t, label: notificationLabel(t) }))
const emptyForm = { user_ids: [], message: '', type: 'general' }

const dayOf = (d) => isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'd MMMM yyyy')
const capital = (s = '') => s.charAt(0).toUpperCase() + s.slice(1)

const from = (n) => n.sender_id?.name && `From ${n.sender_id.name}${n.sender_id.role ? ` · ${capital(n.sender_id.role)}` : ''}`
const sentTo = (n) => {
  const names = (n.recipient_ids ?? []).map(r => r?.name).filter(Boolean)
  if (!names.length) return `To ${n.recipient_count ?? 0} ${n.recipient_count === 1 ? 'person' : 'people'}`
  return `To ${names.length <= 3 ? names.join(', ') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`}`
}

export default function Notifications() {
  const [tab,     setTab]     = useState('inbox')   // 'inbox' | 'sent'
  const [notifs,  setNotifs]  = useState([])
  const [unread,  setUnread]  = useState(0)
  const [sent,    setSent]    = useState([])
  const [users,   setUsers]   = useState([])
  const [loading, setLoading] = useState(true)
  const [form,    setForm]    = useState(null)      // null = closed; { ...emptyForm, replyTo? }
  const [sending, setSending] = useState(false)
  const [clearing, setClearing] = useState(null)    // null = closed, false = asking, true = working

  // quiet = refresh in the background: no spinner, no error toast
  const newRequest = useLatestRequest()
  const load = useCallback(async (quiet) => {
    const isLatest = newRequest()
    if (quiet !== true) setLoading(true)
    try {
      const [n, s, u] = await Promise.all([
        api.get('/notifications?limit=50'),
        api.get('/notifications/sent?limit=50'),
        api.get('/users'),
      ])
      if (!isLatest()) return
      setNotifs(n.data.data ?? [])
      setUnread(n.data.unread_count ?? 0)
      setSent(s.data.data ?? [])
      setUsers(u.data.data ?? [])
    } catch { if (quiet !== true) toast.error('Failed to load the notifications') }
    finally { if (isLatest()) setLoading(false) }
  }, [newRequest])

  useEffect(() => { load() }, [load])
  useLiveUpdates(['notifications'], () => load(true))

  const run = async (request, failed, done) => {
    try { await request(); if (done) toast.success(done); load(true) }
    catch (e) { toast.error(e.response?.data?.message || failed) }
  }
  const markRead  = (id) => run(() => api.patch(`/notifications/${id}/read`), 'Failed to mark as read')
  const markAll   = ()   => run(() => api.patch('/notifications/mark-all-read'), 'Failed to mark as read', 'All marked as read')
  const deleteOne = (id) => run(() => api.delete(`/notifications/${id}`), 'Failed to delete')
  const clearAll  = async () => {
    setClearing(true)
    await run(() => api.delete('/notifications/clear-all'), 'Failed to clear', 'Notifications cleared')
    setClearing(null)
  }

  const handleSend = async () => {
    if (!form.message.trim()) { toast.error('Enter a message'); return }
    const user_ids = form.user_ids.length > 0 ? form.user_ids : users.map(u => u._id)
    if (user_ids.length === 0) { toast.error('No users available'); return }
    setSending(true)
    try {
      await api.post('/notifications/send', { user_ids, message: form.message.trim(), type: form.type })
      toast.success(form.replyTo ? 'Reply sent' : `Notification sent to ${user_ids.length} ${user_ids.length === 1 ? 'person' : 'people'}`)
      setForm(null)
      load(true)
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to send')
    } finally { setSending(false) }
  }

  const patch = (p) => setForm(f => ({ ...f, ...p }))
  const toggleUser = (id) => patch({ user_ids: form.user_ids.includes(id) ? form.user_ids.filter(x => x !== id) : [...form.user_ids, id] })
  const allSelected = form?.user_ids.length === users.length

  const inbox  = tab === 'inbox'
  const list   = inbox ? notifs : sent
  const days   = useMemo(() => {
    const groups = []
    list.forEach(n => {
      const name = dayOf(new Date(n.createdAt))
      if (groups.at(-1)?.name !== name) groups.push({ name, items: [] })
      groups.at(-1).items.push(n)
    })
    return groups
  }, [list])

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Notifications"
        subtitle={unread ? `${unread} unread` : 'You are all caught up'}
        action={<button className="btn-primary" onClick={() => setForm(emptyForm)}><Send size={16} /> Send Notification</button>}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
          {[['inbox', 'Inbox', unread], ['sent', 'Sent', 0]].map(([key, label, count]) => (
            <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}
              className={`flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${tab === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
              {label}
              {count > 0 && <span className="min-w-[20px] rounded-full bg-primary px-1.5 py-0.5 text-center text-xs font-semibold leading-none text-white">{count}</span>}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          {inbox && unread > 0 && (
            <button type="button" onClick={markAll} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"><CheckCheck size={15} /> Mark all read</button>
          )}
          {inbox && notifs.length > 0 && (
            <button type="button" onClick={() => setClearing(false)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"><Trash2 size={15} /> Clear all</button>
          )}
          <button type="button" onClick={() => load()} aria-label="Refresh" title="Refresh" className="rounded-lg p-2.5 text-gray-600 hover:bg-gray-100"><RefreshCw size={15} /></button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner size="lg" /></div>
      ) : list.length === 0 ? (
        <EmptyState icon={inbox ? Bell : Send} title={inbox ? 'No notifications' : 'Nothing sent yet'}
          description={inbox ? 'New notifications will appear here' : 'Notifications you send will appear here'} />
      ) : days.map(day => (
        <section key={day.name}>
          <h2 className="mb-2 text-sm font-semibold text-gray-500">{day.name}</h2>
          <ul className="overflow-hidden rounded-xl border border-gray-200 bg-white divide-y divide-gray-100">
            {day.items.map(n => (
              <NotificationCard
                key={n._id} notification={n} unread={inbox && !n.is_read}
                person={inbox ? from(n) : sentTo(n)} time={format(new Date(n.createdAt), 'h:mm a')}
                onRead={() => markRead(n._id)}
                onReply={inbox && n.sender_id?._id ? () => setForm({ ...emptyForm, user_ids: [n.sender_id._id], replyTo: n }) : undefined}
                onDelete={() => deleteOne(n._id)}
              />
            ))}
          </ul>
        </section>
      ))}

      <ConfirmModal
        open={clearing !== null} onClose={() => setClearing(null)} onConfirm={clearAll} loading={clearing === true}
        title="Clear all notifications" message="Delete every notification in your inbox? This cannot be undone."
      />

      <Modal
        open={!!form} onClose={() => setForm(null)}
        title={form?.replyTo ? `Reply to ${form.replyTo.sender_id.name}` : 'Send Notification'}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setForm(null)} disabled={sending}>Cancel</button>
            <button className="btn-primary" onClick={handleSend} disabled={sending}>
              {sending ? <Spinner size="sm" /> : form?.replyTo ? <Reply size={14} /> : <Send size={14} />} {form?.replyTo ? 'Send Reply' : 'Send'}
            </button>
          </>
        }
      >
        {form && (
          <div className="space-y-4">
            {form.replyTo && <p className="rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-600">{form.replyTo.message}</p>}
            <FormField label="Message">
              <textarea className="input resize-none" rows={3} value={form.message} onChange={e => patch({ message: e.target.value })} />
            </FormField>
            {!form.replyTo && (
              <>
                <FormField label="Type">
                  <SelectInput value={form.type} onChange={v => patch({ type: v })} options={TYPES} />
                </FormField>
                <FormField label="Recipients">
                  <div className="flex items-center justify-between gap-3 mb-2 text-sm">
                    <span className="text-gray-500">{form.user_ids.length === 0 ? 'No one selected: goes to all users' : `${form.user_ids.length} of ${users.length} selected`}</span>
                    <button type="button" className="font-medium text-primary hover:underline" onClick={() => patch({ user_ids: allSelected ? [] : users.map(u => u._id) })}>
                      {allSelected ? 'Clear' : 'Select all'}
                    </button>
                  </div>
                  <div className="max-h-44 overflow-y-auto rounded-lg border border-gray-200 py-1">
                    {users.map(u => (
                      <label key={u._id} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-gray-50 cursor-pointer">
                        <input type="checkbox" checked={form.user_ids.includes(u._id)} onChange={() => toggleUser(u._id)} className="w-4 h-4 accent-violet-600" />
                        <span className="flex-1 text-gray-800">{u.name}</span>
                        <span className="text-gray-500">{capital(u.role)}</span>
                      </label>
                    ))}
                  </div>
                </FormField>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}