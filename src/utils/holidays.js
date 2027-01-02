/** Company holidays for employees: loading them and talking about their dates. */
import { useCallback, useEffect, useState } from 'react'
import { differenceInCalendarDays, parseISO } from 'date-fns'
import api from '../api/axios'
import { useLiveUpdates } from './liveUpdates'

/** The calendar day of a holiday, the same in every time zone. */
export const holidayDate = (h) => parseISO(h.date.slice(0, 10))

export const daysUntil = (h) => differenceInCalendarDays(holidayDate(h), new Date())

export const daysUntilText = (h) => {
  const n = daysUntil(h)
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`
}

/** null while loading; { holidays, failed } afterwards */
export function useHolidays() {
  const [state, setState] = useState(null)
  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/policy/holidays')
      setState({ holidays: data.data ?? [], failed: false })
    } catch { setState(s => s ?? { holidays: [], failed: true }) }
  }, [])
  useEffect(() => { load() }, [load])
  useLiveUpdates(['holidays'], load)
  return state
}