/**
 * components/common/HolidayList.jsx
 * Employee Attendance page, Holidays tab: the full list of a year.
 */
import { useState } from 'react'
import { format } from 'date-fns'
import { CalendarDays } from 'lucide-react'
import { daysUntil, daysUntilText, holidayDate, useHolidays } from '../../utils/holidays'
import { EmptyState, Spinner } from './UI'
import Select from './Select'

const GROUPS = [
  { optional: false, title: 'Fixed Holidays',    note: 'A day off for everyone.' },
  { optional: true,  title: 'Optional Holidays', note: 'A working day. Apply for leave if you want to take it.' },
]

export default function HolidayList() {
  const state = useHolidays()
  const thisYear = String(new Date().getFullYear())
  const [year, setYear] = useState(thisYear)

  if (!state) return <div className="flex justify-center py-12"><Spinner /></div>

  const years = [...new Set([...state.holidays.map(h => h.date.slice(0, 4)), thisYear])].sort()
  const list  = state.holidays.filter(h => h.date.slice(0, 4) === year)

  return (
    <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-5 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-gray-900">Holidays {year}</h2>
        {years.length > 1 && (
          <Select className="input w-28" aria-label="Year" value={year} onChange={e => setYear(e.target.value)}>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </Select>
        )}
      </div>

      {list.length === 0 ? (
        <EmptyState icon={CalendarDays}
          title={state.failed ? 'The holidays could not be loaded' : `No holidays for ${year} yet`}
          description={state.failed ? 'Please refresh the page.' : 'They appear here as soon as they are added.'} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {GROUPS.map(({ optional, title, note }) => {
            const items = list.filter(h => h.is_optional === optional)
            return items.length > 0 && (
              <section key={title}>
                <h3 className="text-sm font-semibold text-gray-800">{title} <span className="font-normal text-gray-500">({items.length})</span></h3>
                <p className="mt-0.5 mb-3 text-xs text-gray-500">{note}</p>
                <ul className="rounded-lg border border-gray-200 divide-y divide-gray-100">
                  {items.map(h => {
                    const past = daysUntil(h) < 0
                    return (
                      <li key={h.date} className="flex items-center justify-between gap-4 px-4 py-3">
                        <div className="min-w-0">
                          <p className={`text-sm font-medium break-words ${past ? 'text-gray-500' : 'text-gray-900'}`}>{h.name}</p>
                          <p className="text-xs text-gray-500">{format(holidayDate(h), 'EEEE, d MMMM')}</p>
                        </div>
                        <span className={`shrink-0 text-xs ${!past && daysUntil(h) <= 7 ? 'font-semibold text-primary' : 'text-gray-500'}`}>{past ? 'Passed' : daysUntilText(h)}</span>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}