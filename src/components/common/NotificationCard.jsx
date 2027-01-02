/**
 * components/common/NotificationCard.jsx
 * One notification row, used by the Notifications pages and the bell.
 *
 * Props: notification, unread, person ("From Ravi"), time, compact,
 *        onOpen (a page link was clicked), onRead, onReply, onDelete, children (shown under the text)
 */
import { Link } from 'react-router-dom'
import { Reply, Trash2, Video } from 'lucide-react'
import { describeNotification } from '../../utils/notifications'

const ACTION = 'p-1.5 rounded-lg text-gray-400 transition-colors'

export default function NotificationCard({ notification, unread = false, person, time, compact = false, onOpen, onRead, onReply, onDelete, children }) {
  const { title, text, link, page, Icon, tone } = describeNotification(notification)
  return (
    <li className={`flex items-start gap-3 ${compact ? 'px-4 py-3' : 'px-4 py-4 sm:px-5 sm:gap-4'} ${unread ? 'bg-purple-50/40' : 'bg-white'}`}>
      <span className={`flex shrink-0 items-center justify-center rounded-lg ${compact ? 'w-8 h-8' : 'w-10 h-10'} ${tone}`}>
        <Icon size={compact ? 15 : 18} aria-hidden="true" />
      </span>

      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 text-sm font-semibold text-gray-900">
            {title}
            {unread && <span className="inline-block w-2 h-2 ml-2 rounded-full bg-primary align-middle" role="img" aria-label="Unread" />}
          </p>
          <span className="shrink-0 text-xs text-gray-500">{time}</span>
        </div>
        <p className={`mt-0.5 text-sm whitespace-pre-line break-words ${unread ? 'text-gray-800' : 'text-gray-600'}`}>{text}</p>
        {person && <p className="mt-1 text-xs text-gray-500">{person}</p>}
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-purple-50 px-3 py-1.5 text-xs font-medium text-primary hover:bg-purple-100">
            <Video size={13} /> Join meeting
          </a>
        )}
        {page && <Link to={page.to} onClick={onOpen} className="mt-1.5 inline-block text-xs font-medium text-primary hover:underline">{page.label}</Link>}
        {unread && onRead && (
          <button type="button" onClick={onRead} className="mt-2 block text-xs font-medium text-primary hover:underline">Mark as read</button>
        )}
        {children}
      </div>

      {(onReply || onDelete) && (
        <div className="flex shrink-0 items-center -mt-1">
          {onReply && <button type="button" onClick={onReply} aria-label="Reply" title="Reply" className={`${ACTION} hover:text-primary hover:bg-gray-100`}><Reply size={15} /></button>}
          {onDelete && <button type="button" onClick={onDelete} aria-label="Delete notification" title="Delete" className={`${ACTION} hover:text-red-600 hover:bg-red-50`}><Trash2 size={15} /></button>}
        </div>
      )}
    </li>
  )
}