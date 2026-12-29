/**
 * components/common/TaskCardParts.jsx
 * Building blocks for task cards, so admin and employee cards look the same.
 */
import { useTaskClock } from './TaskTime'
import { formatDuration } from '../../utils/taskTime'

const STATUS = {
  todo:          ['To do',       'bg-gray-100 text-gray-700'],
  'in-progress': ['In progress', 'bg-blue-50 text-blue-700'],
  completed:     ['Completed',   'bg-green-50 text-green-700'],
  'on-hold':     ['On hold',     'bg-yellow-50 text-yellow-800'],
  cancelled:     ['Cancelled',   'bg-red-50 text-red-700'],
  blocked:       ['Blocked',     'bg-red-50 text-red-700'],
  unassigned:    ['Unassigned',  'bg-gray-100 text-gray-700'],
}
const PRIORITY = {
  low:      ['Low',      'bg-green-500'],
  medium:   ['Medium',   'bg-yellow-400'],
  high:     ['High',     'bg-orange-500'],
  critical: ['Critical', 'bg-red-600'],
}

export const statusLabel = (status) => STATUS[status]?.[0] ?? status
export const statusTone  = (status) => STATUS[status]?.[1] ?? STATUS.todo[1]

export const StatusPill = ({ status }) => (
  <span className={`inline-flex px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${statusTone(status)}`}>
    {statusLabel(status)}
  </span>
)

export const Priority = ({ value }) => (
  <span className="inline-flex items-center gap-1.5">
    <span className={`w-2 h-2 rounded-full ${PRIORITY[value]?.[1] ?? 'bg-gray-400'}`} />
    {PRIORITY[value]?.[0] ?? value}
  </span>
)

const Fact = ({ label, children, tone = 'text-gray-800' }) => (
  <div className="min-w-0">
    <dt className="text-xs text-gray-500">{label}</dt>
    <dd className={`mt-0.5 text-sm font-medium truncate tabular-nums ${tone}`} title={typeof children === 'string' ? children : undefined}>{children}</dd>
  </div>
)

/** facts = [[label, value, colour class?], …]; time spent and time on hold are added. */
export function TaskFacts({ task, facts, className = 'grid-cols-2' }) {
  const { spent, held, hold, running } = useTaskClock(task)
  const time = task.started_at ? formatDuration(spent)
    : ['completed', 'in-progress'].includes(task.status) ? 'Not recorded' : 'Not started'

  return (
    <>
      <dl className={`grid gap-x-6 gap-y-3 ${className}`}>
        {facts.map(([label, value, tone]) => <Fact key={label} label={label} tone={tone}>{value}</Fact>)}
        <Fact label={task.status === 'completed' ? 'Time taken' : 'Time spent'} tone={running ? 'text-blue-700' : undefined}>{time}</Fact>
        <Fact label="Time on hold">{held > 0 ? formatDuration(held) : '—'}</Fact>
      </dl>
      {hold && (
        <p className="mt-3 rounded-md bg-yellow-50 px-3 py-2 text-sm text-yellow-900 break-words">
          <span className="font-semibold">Hold reason:</span> {hold.reason}
        </p>
      )}
    </>
  )
}

/** Text button for the bottom row of a card. */
export const CardLink = ({ active, ...props }) => (
  <button type="button" {...props}
    className={`text-sm font-medium transition-colors ${active ? 'text-primary' : 'text-gray-600 hover:text-primary'}`} />
)