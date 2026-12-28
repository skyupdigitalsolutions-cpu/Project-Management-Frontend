import { useEffect, useState, useCallback } from 'react'
import { Bell, Send, Trash2, RefreshCw, CheckCheck, Inbox, SendHorizonal } from 'lucide-react'
import api from '../../api/axios'
import { useLiveUpdates, useLatestRequest } from '../../utils/liveUpdates'
import toast from 'react-hot-toast'
import { formatDistanceToNow } from 'date-fns'
import { PageHeader, Modal, FormField, SelectInput, Spinner, EmptyState } from '../../components/common/UI'

const TYPES = ['general', 'task_assigned', 'task_updated', 'task_completed', 'project_assigned', 'project_updated', 'member_added', 'member_removed', 'deadline_reminder', 'meeting_invite']

export default function AdminNotifications() {
  const [tab,     setTab]     = useState('inbox')   // 'inbox' | 'sent'
  const [notifs,  setNotifs]  = useState([])
  const [sent,    setSent]    = useState([])
  const [users,   setUsers]   = useState([])
  const [loading, setLoading] = useState(true)
  const [modal,   setModal]   = useState(false)
  const [form,    setForm]    = useState({ user_ids: [], message: '', type: 'general' })
  const [sending, setSending] = useState(false)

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
      setSent(s.data.data ?? [])
      setUsers(u.data.data ?? [])
    } catch { if (quiet !== true) toast.error('Failed to load') }
    finally { if (isLatest()) setLoading(false) }
  }, [newRequest])

  useEffect(() => { load() }, [load])
  useLiveUpdates(['notifications'], () => load(true))

  const handleSend = async () => {
    if (!form.message.trim()) { toast.error('Enter a message'); return }
    setSending(true)
    try {
      const user_ids = form.user_ids.length > 0
        ? form.user_ids
        : users.map(u => u._id)

      if (user_ids.length === 0) { toast.error('No users available'); setSending(false); return }

      await api.post('/notifications/send', { user_ids, message: form.message, type: form.type })
      toast.success(`Notification sent to ${user_ids.length} user(s)!`)
      setModal(false)
      setForm({ user_ids: [], message: '', type: 'general' })
      load()
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to send')
    } finally { setSending(false) }
  }

  const markAll = async () => {
    try { await api.patch('/notifications/mark-all-read'); load(); toast.success('All marked as read') }
    catch { toast.error('Failed') }
  }

  const clearAll = async () => {
    try { await api.delete('/notifications/clear-all'); load(); toast.success('Cleared') }
    catch { toast.error('Failed') }
  }

  const deleteOne = async (id) => {
    try { await api.delete(`/notifications/${id}`); load() }
    catch { toast.error('Failed') }
  }

  const toggleUser = (id) =>
    setForm(f => ({ ...f, user_ids: f.user_ids.includes(id) ? f.user_ids.filter(x => x !== id) : [...f.user_ids, id] }))

  const selectAll = () =>
    setForm(f => ({ ...f, user_ids: f.user_ids.length === users.length ? [] : users.map(u => u._id) }))

  const unreadCount = notifs.filter(n => !n.is_read).length
  const activeList  = tab === 'inbox' ? notifs : sent

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Notifications"
        subtitle={`${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}`}
        action={
          <button className="btn-primary" onClick={() => setModal(true)}>
            <Send size={16} /> Send Notification
          </button>
        }
      />

      {/* ── Tabs ── */}
      <div className="flex gap-1 bg-gray-50 p-1 rounded-xl w-fit">
        <button
          onClick={() => setTab('inbox')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === 'inbox' ? 'bg-violet-600 text-white shadow-sm' : 'text-neutral hover:text-gray-800 hover:bg-white'
          }`}
        >
          <Inbox size={15} /> Inbox
          {unreadCount > 0 && (
            <span className="min-w-[20px] inline-flex items-center justify-center bg-red-100 text-red-600 ring-1 ring-red-200 text-xs font-bold rounded-full px-1.5 py-0.5 leading-none">{unreadCount}</span>
          )}
        </button>
        <button
          onClick={() => setTab('sent')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === 'sent' ? 'bg-violet-600 text-white shadow-sm' : 'text-neutral hover:text-gray-800 hover:bg-white'
          }`}
        >
          <SendHorizonal size={15} /> Sent
          {sent.length > 0 && (
            <span className="min-w-[20px] inline-flex items-center justify-center bg-violet-100 text-violet-600 ring-1 ring-violet-200 text-xs font-bold rounded-full px-1.5 py-0.5 leading-none">{sent.length}</span>
          )}
        </button>
      </div>

      {/* ── Bulk actions (inbox only) ── */}
      {tab === 'inbox' && (
        <div className="flex gap-3">
          <button onClick={markAll}  className="btn-secondary"><CheckCheck size={15} /> Mark all read</button>
          <button onClick={clearAll} className="btn-danger"><Trash2 size={15} /> Clear all</button>
          <button onClick={load}     className="btn-secondary px-3"><RefreshCw size={15} /></button>
        </div>
      )}
      {tab === 'sent' && (
        <div className="flex gap-3">
          <button onClick={load} className="btn-secondary px-3"><RefreshCw size={15} /></button>
        </div>
      )}

      {/* ── List ── */}
      <div className="space-y-2">
        {loading ? (
          <div className="flex justify-center py-16"><Spinner size="lg" /></div>
        ) : activeList.length === 0 ? (
          <EmptyState
            icon={tab === 'inbox' ? Bell : SendHorizonal}
            title={tab === 'inbox' ? 'No notifications' : 'No sent notifications'}
            description={tab === 'inbox' ? 'Send a notification to your team' : 'Notifications you send will appear here'}
          />
        ) : activeList.map(n => (
          <div
            key={n._id}
            className={`card !py-4 flex items-start justify-between gap-4 ${tab === 'inbox' && !n.is_read ? 'border-l-2 border-l-brand-500' : ''}`}
          >
            <div className="flex items-start gap-3 flex-1 min-w-0">
              {tab === 'inbox' && (
                <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${n.is_read ? 'bg-slate-600' : 'bg-brand-500'}`} />
              )}
              {tab === 'sent' && (
                <div className="w-2 h-2 rounded-full mt-2 flex-shrink-0 bg-emerald-500" />
              )}
              <div className="flex-1 min-w-0">
                <p className={`text-sm ${tab === 'inbox' && !n.is_read ? 'text-gray-700' : 'text-neutral'}`}>{n.message}</p>
                <div className="flex items-center gap-3 mt-1 flex-wrap">
                  {tab === 'inbox' && n.sender_id?.name && (
                    <span className="text-xs font-medium text-violet-700 bg-violet-50 px-2 py-0.5 rounded-full">
                      From: {n.sender_id.name}
                      {n.sender_id.role ? <span className="text-violet-400 font-normal capitalize"> · {n.sender_id.role}</span> : null}
                    </span>
                  )}
                  {tab === 'sent' && (
                    <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      To: {
                        Array.isArray(n.recipient_ids) && n.recipient_ids.length > 0
                          ? (n.recipient_ids.length <= 3
                              ? n.recipient_ids.map(r => r?.name).filter(Boolean).join(', ')
                              : `${n.recipient_ids.slice(0, 2).map(r => r?.name).filter(Boolean).join(', ')} +${n.recipient_ids.length - 2} more`)
                          : `${n.recipient_count ?? 0} recipient${(n.recipient_count ?? 0) !== 1 ? 's' : ''}`
                      }
                    </span>
                  )}
                  {n.type && (
                    <span className="text-xs text-neutral bg-gray-100 px-2 py-0.5 rounded-full">{n.type}</span>
                  )}
                  <span className="text-xs text-neutral">
                    {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                  </span>
                </div>
              </div>
            </div>
            <button onClick={() => deleteOne(n._id)} className="text-neutral hover:text-red-400 p-1 rounded flex-shrink-0">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* ── Send Modal ── */}
      <Modal
        open={modal}
        onClose={() => { setModal(false); setForm({ user_ids: [], message: '', type: 'general' }) }}
        title="Send Notification"
        footer={
          <>
            <button className="btn-secondary" onClick={() => { setModal(false); setForm({ user_ids: [], message: '', type: 'general' }) }} disabled={sending}>Cancel</button>
            <button className="btn-primary" onClick={handleSend} disabled={sending}>
              {sending ? <Spinner size="sm" /> : <Send size={14} />} Send
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Message">
            <textarea className="input resize-none" rows={3} value={form.message}
              onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
              placeholder="Notification message…" />
          </FormField>
          <FormField label="Type">
            <SelectInput value={form.type} onChange={v => setForm(f => ({ ...f, type: v }))}
              options={TYPES.map(t => ({ value: t, label: t }))} />
          </FormField>
          <FormField label="Recipients (leave empty = all users)">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[16px] text-neutral">
                {form.user_ids.length === 0 ? 'Will send to all users' : `${form.user_ids.length} of ${users.length} selected`}
              </span>
              <button type="button" onClick={selectAll} className="text-[16px] text-primary hover:text-primary transition-colors">
                {form.user_ids.length === users.length ? 'Deselect all' : 'Select all'}
              </button>
            </div>
            <div className="max-h-44 overflow-y-auto space-y-1 border border-gray-100 rounded-xl p-2 bg-gray-100">
              {users.map(u => (
                <label key={u._id} className="flex items-center gap-3 px-3 py-1.5 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input type="checkbox" checked={form.user_ids.includes(u._id)} onChange={() => toggleUser(u._id)} className="w-4 h-4 accent-brand-500" />
                  <span className="text-[16px] text-gray-600">{u.name}</span>
                  <span className="text-[16px] text-neutral ml-auto capitalize">{u.role}</span>
                </label>
              ))}
            </div>
          </FormField>
        </div>
      </Modal>
    </div>
  )
}