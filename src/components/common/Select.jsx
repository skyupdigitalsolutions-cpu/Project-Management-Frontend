/**
 * components/common/Select.jsx
 * The one dropdown used across the app. Written like a normal <select>:
 *
 *   <Select className="input" value={x} onChange={e => setX(e.target.value)}>
 *     <option value="">Select department</option>
 *     <option value="IT">IT</option>
 *   </Select>
 *
 * <optgroup> works too. The list is drawn on top of the page, so popups and
 * scroll areas never cut it off. Long lists get a search box.
 */
import { Children, isValidElement, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search } from 'lucide-react'

const SEARCH_FROM = 9      // options needed before the search box appears
const MAX_HEIGHT  = 300
const GAP         = 4

const textOf = (node) =>
  Children.toArray(node).map(n => (isValidElement(n) ? textOf(n.props.children) : String(n))).join('')

function readOptions(children, group = null, out = []) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return
    const { props } = child
    if (child.type === 'option') {
      const label = textOf(props.children)
      out.push({ value: String(props.value ?? label), label, group, disabled: !!props.disabled })
    } else {
      readOptions(props.children, child.type === 'optgroup' ? props.label : group, out)
    }
  })
  return out
}

export default function Select({ value, onChange, children, className = 'input', disabled = false, name, id, title, style, 'aria-label': ariaLabel }) {
  const [open, setOpen]     = useState(false)
  const [query, setQuery]   = useState('')
  const [active, setActive] = useState(-1)
  const [place, setPlace]   = useState(null)
  const trigger = useRef(null)
  const panel   = useRef(null)
  const listId  = useId()

  const options  = useMemo(() => readOptions(children), [children])
  const current  = String(value ?? '')
  const selected = options.find(o => o.value === current)
  const searchable = options.length >= SEARCH_FROM
  const q        = query.trim().toLowerCase()
  const shown    = q ? options.filter(o => o.value !== '' && o.label.toLowerCase().includes(q)) : options

  const close = (refocus = true) => { setOpen(false); if (refocus) trigger.current?.focus() }
  const openList = () => {
    if (disabled) return
    setQuery(''); setActive(options.findIndex(o => o.value === current)); setPlace(null); setOpen(true)
  }
  const choose = (o) => {
    if (!o || o.disabled) return
    close()
    if (o.value !== current) onChange?.({ target: { value: o.value, name } })
  }

  // Keep the list next to its field, above it when there is no room below
  useLayoutEffect(() => {
    if (!open) return
    const update = (e) => {
      if (e?.type === 'scroll' && panel.current?.contains(e.target)) return
      const r     = trigger.current.getBoundingClientRect()
      const below = window.innerHeight - r.bottom - GAP * 2
      const above = r.top - GAP * 2
      const up    = below < Math.min(MAX_HEIGHT, 220) && above > below
      const width = Math.min(Math.max(r.width, 160), window.innerWidth - 16)
      setPlace({
        minWidth: width, maxWidth: Math.min(Math.max(width, 360), window.innerWidth - 16),
        maxHeight: Math.min(MAX_HEIGHT, up ? above : below),
        left: r.left,
        ...(up ? { bottom: window.innerHeight - r.top + GAP } : { top: r.bottom + GAP }),
      })
    }
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => { window.removeEventListener('scroll', update, true); window.removeEventListener('resize', update) }
  }, [open])

  // Never past the right edge of the screen
  useLayoutEffect(() => {
    if (!place || !panel.current) return
    const over = place.left + panel.current.offsetWidth - (window.innerWidth - 8)
    if (over > 0.5) setPlace(p => ({ ...p, left: Math.max(8, p.left - over) }))
  }, [place])

  useEffect(() => {
    if (!open) return
    const outside = (e) => { if (!panel.current?.contains(e.target) && !trigger.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', outside)
    return () => document.removeEventListener('mousedown', outside)
  }, [open])

  const ready = !!place
  useEffect(() => {
    if (open && ready) panel.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [open, ready, active])

  const move = (step) => {
    if (!shown.some(o => !o.disabled)) return
    let i = active
    do { i = (i + step + shown.length) % shown.length } while (shown[i].disabled)
    setActive(i)
  }

  const onKeyDown = (e) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openList() }
      return
    }
    if (e.key === 'Escape')         { e.preventDefault(); e.stopPropagation(); close() }
    else if (e.key === 'Tab')       close(false)
    else if (e.key === 'ArrowDown') { e.preventDefault(); move(1) }
    else if (e.key === 'ArrowUp')   { e.preventDefault(); move(-1) }
    else if (e.key === 'Enter')     { e.preventDefault(); choose(shown[active]) }
    else if (!searchable && e.key === ' ') { e.preventDefault(); choose(shown[active]) }
    else if (!searchable && e.key.length === 1) {          // type a letter to jump
      const i = shown.findIndex(o => !o.disabled && o.label.toLowerCase().startsWith(e.key.toLowerCase()))
      if (i >= 0) setActive(i)
    }
  }

  return (
    <>
      <button
        ref={trigger} type="button" role="combobox" id={id} style={style} disabled={disabled}
        title={title ?? selected?.label} aria-label={ariaLabel}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        onClick={() => (open ? close() : openList())} onKeyDown={onKeyDown}
        className={`${className} inline-flex items-center gap-2 text-left cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${open ? 'ring-2 ring-primary border-primary' : ''}`}
      >
        <span className={`flex-1 min-w-0 truncate ${current === '' ? 'text-gray-500' : ''}`}>
          {selected?.label ?? (current || options.find(o => o.value === '')?.label || 'Select')}
        </span>
        <ChevronDown size={16} className={`shrink-0 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && createPortal(
        <div
          ref={panel} onClick={e => e.stopPropagation()} onKeyDown={onKeyDown}
          style={place ?? { top: 0, left: 0, visibility: 'hidden' }}
          className="fixed z-[1000] flex flex-col w-max overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg"
        >
          {searchable && (
            <div className="relative shrink-0 border-b border-gray-100">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              {ready && (
                <input
                  autoFocus value={query} aria-label="Search options" placeholder="Search"
                  onChange={e => { setQuery(e.target.value); setActive(0) }}
                  className="w-0 min-w-full py-2.5 pl-9 pr-3 text-sm text-gray-700 placeholder:text-gray-400 outline-none"
                />
              )}
            </div>
          )}
          <div id={listId} role="listbox" className="min-h-0 flex-1 overflow-y-auto py-1">
            {shown.length === 0 && <p className="px-3 py-4 text-center text-sm text-gray-500">Nothing found</p>}
            {shown.map((o, i) => (
              <div key={`${o.group}-${o.value}-${i}`}>
                {o.group && o.group !== shown[i - 1]?.group && (
                  <p className="px-3 pt-2 pb-1 text-xs font-semibold text-gray-400">{o.group}</p>
                )}
                <div
                  id={`${listId}-${i}`} role="option" aria-selected={o.value === current} aria-disabled={o.disabled}
                  data-active={i === active}
                  onMouseMove={() => active !== i && setActive(i)} onMouseDown={e => e.preventDefault()} onClick={() => choose(o)}
                  className={`flex items-center gap-3 px-3 py-2 text-sm ${
                    o.disabled ? 'text-gray-400 cursor-not-allowed' : o.value === '' ? 'text-gray-500 cursor-pointer' : 'text-gray-800 cursor-pointer'
                  } ${o.value === current ? 'bg-purple-50' : i === active ? 'bg-gray-100' : ''}`}
                >
                  <span className="flex-1 min-w-0 break-words">{o.label}</span>
                  {o.value === current && <Check size={16} className="shrink-0 text-primary" />}
                </div>
              </div>
            ))}
          </div>
        </div>,
        document.body
      )}
    </>
  )
}