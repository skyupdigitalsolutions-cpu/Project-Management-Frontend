/** Small "Fixed" / "Optional" label of a holiday */
export default function HolidayType({ optional }) {
  return (
    <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${optional ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700'}`}>
      {optional ? 'Optional' : 'Fixed'}
    </span>
  )
}