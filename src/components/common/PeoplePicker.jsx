/**
 * components/common/PeoplePicker.jsx
 * Searchable dropdown to pick people, grouped into managers and employees.
 *
 *   one person     <PeoplePicker people={users} value={id}  onChange={setId}  />
 *   several people <PeoplePicker people={users} value={ids} onChange={setIds} multiple />
 */
import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'

const GROUPS = [['manager', 'Managers'], ['employee', 'Employees']]

export default function PeoplePicker({
  people = [], value, onChange, multiple = false,
  placeholder = 'Select', className = '', align = 'left',
}) {
  const [open, setOpen]   = useState(false)
  const [query, setQuery] = useState('')
  const root = useRef(null)

  useEffect(() => {
    if (!open) return
    const outside = (e) => { if (!root.current?.contains(e.target)) setOpen(false) }
    const escape  = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const selected = multiple ? (value ?? []) : (value ? [value] : [])
  const names    = selected.map(id => people.find(p => p._id === id)?.name).filter(Boolean)
  const label    = names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ')

  const toggle = (id) => {
    if (multiple) {
      onChange(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id])
    } else {
      onChange(selected.includes(id) ? '' : id)
      setOpen(false)
    }
  }

  const q       = query.trim().toLowerCase()
  const matches = people.filter(p => !q || [p.name, p.designation, p.department].some(t => t?.toLowerCase().includes(q)))

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        type="button" aria-haspopup="listbox" aria-expanded={open} title={names.join(', ')}
        onClick={() => { setQuery(''); setOpen(o => !o) }}
        className={`input flex items-center gap-2 text-left ${open ? 'ring-2 ring-primary border-primary' : ''} ${names.length && !multiple ? 'pr-14' : 'pr-9'}`}
      >
        <span className={`flex-1 truncate ${label ? '' : 'text-gray-500'}`}>{label || placeholder}</span>
      </button>
      <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
      {!multiple && names.length > 0 && (
        <button
          type="button" aria-label="Clear" onClick={() => onChange('')}
          className="absolute right-8 top-1/2 -translate-y-1/2 p-0.5 rounded text-gray-400 hover:text-gray-700"
        >
          <X size={14} />
        </button>
      )}

      {open && (
        <div className={`absolute z-30 mt-1 w-full min-w-[280px] max-w-[85vw] bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden ${align === 'right' ? 'right-0' : 'left-0'}`}>
          <div className="relative border-b border-gray-100">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by name"
              className="w-full pl-9 pr-3 py-2.5 text-sm text-gray-700 placeholder:text-gray-400 outline-none"
            />
          </div>
          <div className="max-h-60 overflow-y-auto py-1" role="listbox" aria-multiselectable={multiple}>
            {matches.length === 0 && <p className="px-3 py-4 text-sm text-gray-500 text-center">No one found</p>}
            {GROUPS.map(([role, title]) => {
              const group = matches.filter(p => p.role === role)
              if (!group.length) return null
              return (
                <div key={role}>
                  <p className="px-3 pt-2 pb-1 text-xs font-semibold text-gray-400">{title}</p>
                  {group.map(p => {
                    const on = selected.includes(p._id)
                    return (
                      <button
                        key={p._id} type="button" role="option" aria-selected={on} onClick={() => toggle(p._id)}
                        className={`w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-gray-50 ${on ? 'bg-purple-50' : ''}`}
                      >
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm text-gray-800 truncate">{p.name}</span>
                          {p.designation && <span className="block text-xs text-gray-500 truncate">{p.designation}</span>}
                        </span>
                        {on && <Check size={16} className="text-primary flex-shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}