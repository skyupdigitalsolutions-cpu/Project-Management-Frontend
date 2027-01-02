/**
 * components/common/UpcomingHolidays.jsx
 * Employee dashboard: the next holidays. Shows nothing when there are none.
 */
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { daysUntil, daysUntilText, holidayDate, useHolidays } from '../../utils/holidays'
import HolidayType from './HolidayType'

const SHOWN = 4

export default function UpcomingHolidays() {
  const next = (useHolidays()?.holidays ?? []).filter(h => daysUntil(h) >= 0).slice(0, SHOWN)
  if (!next.length) return null
  return (
    <section className="card">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-semibold text-gray-800">Upcoming Holidays</h3>
        <Link to="/employee/attendance?tab=holidays" className="text-xs font-medium text-primary hover:underline">View all</Link>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {next.map(h => (
          <li key={h.date} className="rounded-lg border border-gray-200 px-4 py-3">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 text-sm font-semibold text-gray-900 break-words">{h.name}</p>
              <HolidayType optional={h.is_optional} />
            </div>
            <p className="mt-1 text-sm text-gray-600">{format(holidayDate(h), 'EEE, d MMM yyyy')}</p>
            <p className="mt-0.5 text-xs text-gray-500">{daysUntilText(h)}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}