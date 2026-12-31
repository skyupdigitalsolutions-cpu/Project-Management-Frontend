/**
 * components/common/ApplyLeaveModal.jsx
 * "Apply for Leave" form, shared by the employee and manager attendance pages.
 */
import { useRef, useState } from 'react'
import { format, parseISO } from 'date-fns'
import toast from 'react-hot-toast'
import { submitLeave } from '../../api/axios'
import { LEAVE_TYPES } from '../../utils/leaveTypes'
import { Modal, Spinner } from './UI'
import Select from './Select'

const STEPS      = ['Leave details', 'Reason', 'Review']
const MIN_REASON = 20
const MAX_FILES  = 5
const MAX_SIZE   = 5 * 1024 * 1024

const showDate = (d) => format(parseISO(d), 'EEE, d MMM yyyy')

// ─── Tone rewriter ────────────────────────────────────────────────────────────
async function rewriteReason(reason, tone, leaveType) {
  const instructions = {
    casual: 'Rewrite this leave request reason in a casual, friendly tone, like messaging a colleague. Keep the same facts.',
    formal: 'Rewrite this leave request reason in a professional, formal tone suitable for official HR documentation. Keep the same facts.',
  }
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 300,
      messages: [{
        role: 'user',
        content: `${instructions[tone]}\n\nLeave type: ${leaveType || 'general'}\nOriginal reason: "${reason}"\n\nReturn ONLY the rewritten reason text — no preamble, no quotes, no explanation.`,
      }],
    }),
  })
  const text = response.ok ? (await response.json()).content?.[0]?.text?.trim() : ''
  if (!text) throw new Error('Rewrite failed')
  return text
}

// ─── Small pieces ─────────────────────────────────────────────────────────────
function Field({ label, required, hint, error, action, children }) {
  return (
    <div>
      <div className="flex items-end justify-between gap-3 mb-1.5">
        <span className="text-sm font-medium text-gray-700">
          {label}{required && <span className="text-red-500"> *</span>}
        </span>
        {action}
      </div>
      {children}
      {error
        ? <p className="text-xs text-red-600 mt-1.5">{error}</p>
        : hint && <p className="text-xs text-gray-500 mt-1.5">{hint}</p>}
    </div>
  )
}

function Stepper({ step }) {
  return (
    <ol className="grid grid-cols-3 gap-2 mb-6">
      {STEPS.map((label, i) => {
        const n = i + 1
        return (
          <li key={label} aria-current={n === step ? 'step' : undefined}
            className={`border-t-2 pt-2 text-sm ${n <= step ? 'border-primary' : 'border-gray-200'} ${
              n === step ? 'font-semibold text-gray-800' : 'text-gray-500'}`}>
            {n}. {label}
          </li>
        )
      })}
    </ol>
  )
}

// ─── Modal ────────────────────────────────────────────────────────────────────
export default function ApplyLeaveModal({ onClose, onSuccess }) {
  const fileInput = useRef(null)
  const [step,        setStep]        = useState(1)
  const [saving,      setSaving]      = useState(false)
  const [errors,      setErrors]      = useState({})
  const [files,       setFiles]       = useState([])
  const [dragOver,    setDragOver]    = useState(false)
  const [toneLoading, setToneLoading] = useState(null)
  const [form, setForm] = useState({
    leave_type: '', from_date: '', to_date: '', reason: '',
    contact_during_leave: '', handover_notes: '', is_urgent: false,
  })

  const set   = (key, value) => {
    setForm(p => ({ ...p, [key]: value }))
    setErrors(e => ({ ...e, [key]: undefined }))
  }
  const type  = LEAVE_TYPES.find(t => t.value === form.leave_type)
  const today = format(new Date(), 'yyyy-MM-dd')
  const days  = form.from_date && form.to_date
    ? Math.max(0, Math.round((new Date(form.to_date) - new Date(form.from_date)) / 86400000) + 1)
    : 0
  const dayText = `${days} day${days === 1 ? '' : 's'}`

  /** Checks one step, shows its errors and says whether it is complete. */
  const validate = (n) => {
    const e = {}
    if (n === 1) {
      if (!form.leave_type) e.leave_type = 'Please select a leave type'
      if (!form.from_date)  e.from_date  = 'Start date is required'
      if (!form.to_date)    e.to_date    = 'End date is required'
      else if (form.from_date && form.to_date < form.from_date) e.to_date = 'End date must be after start date'
    }
    if (n === 2 && form.reason.trim().length < MIN_REASON) {
      e.reason = `Please write at least ${MIN_REASON} characters`
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const next = () => { if (validate(step)) setStep(s => s + 1) }

  const changeTone = async (tone) => {
    if (form.reason.trim().length < 10) { toast.error('Write at least a few words before applying a tone'); return }
    setToneLoading(tone)
    try {
      set('reason', await rewriteReason(form.reason, tone, form.leave_type))
      toast.success(`Reason rewritten in a ${tone} tone`)
    } catch { toast.error('Failed to rewrite reason. Please try again.') }
    finally { setToneLoading(null) }
  }

  const addFiles = (list) => {
    const valid = [...list].filter(file => {
      if (file.size > MAX_SIZE) toast.error(`${file.name} exceeds 5MB`)
      return file.size <= MAX_SIZE
    })
    setFiles(prev => [...prev, ...valid].slice(0, MAX_FILES))
  }

  const submit = async () => {
    for (const n of [1, 2]) if (!validate(n)) { setStep(n); return }
    setSaving(true)
    try {
      let result
      if (files.length) {
        const fd = new FormData()
        Object.entries({ ...form, days }).forEach(([k, v]) => fd.append(k, v))
        files.forEach(file => fd.append('documents', file))
        result = await submitLeave(fd, true)
      } else {
        result = await submitLeave({ ...form, days })
      }
      if (result.ok) { toast.success('Leave application submitted!'); onSuccess() }
      else toast.error(result.message)
    } finally { setSaving(false) }
  }

  const summary = [
    ['Leave type', type?.label],
    ['Duration',   dayText],
    ['From',       form.from_date && showDate(form.from_date)],
    ['To',         form.to_date && showDate(form.to_date)],
    ['Priority',   form.is_urgent ? 'Urgent' : 'Normal'],
    ['Contact',    form.contact_during_leave],
    ['Handover',   form.handover_notes],
    ['Reason',     form.reason],
  ].filter(([, value]) => value)

  return (
    <Modal
      open onClose={onClose} title="Apply for Leave" size="lg" closeOnOverlay={false}
      footer={
        <>
          {step > 1 && <button className="btn-secondary mr-auto" onClick={() => setStep(s => s - 1)} disabled={saving}>Back</button>}
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          {step < STEPS.length
            ? <button className="btn-primary" onClick={next}>Next</button>
            : <button className="btn-primary" onClick={submit} disabled={saving}>{saving && <Spinner size="sm" />}Submit Application</button>}
        </>
      }
    >
      <Stepper step={step} />

      {step === 1 && (
        <div className="space-y-5">
          <Field label="Leave type" required error={errors.leave_type} hint={type?.description}>
            <Select aria-label="Leave type" className="input" value={form.leave_type} onChange={e => set('leave_type', e.target.value)}>
              <option value="">Select leave type</option>
              {LEAVE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Field label="From date" required error={errors.from_date}>
              <input aria-label="From date" type="date" className="input" min={today} value={form.from_date} onChange={e => set('from_date', e.target.value)} />
            </Field>
            <Field label="To date" required error={errors.to_date}>
              <input aria-label="To date" type="date" className="input" min={form.from_date || today} value={form.to_date} onChange={e => set('to_date', e.target.value)} />
            </Field>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg bg-gray-50 border border-gray-200 px-4 py-3 text-sm">
            <span className="text-gray-600">Total duration</span>
            <span className="font-semibold text-gray-800">{days > 0 ? dayText : '—'}</span>
          </div>

          <label className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" className="w-4 h-4 mt-0.5 accent-primary" checked={form.is_urgent} onChange={e => set('is_urgent', e.target.checked)} />
            <span>
              <span className="block text-sm font-medium text-gray-700">Mark as urgent</span>
              <span className="block text-xs text-gray-500 mt-0.5">Flags the request for priority review by the admin</span>
            </span>
          </label>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <Field
            label="Reason for leave" required error={errors.reason}
            hint={`${form.reason.trim().length} characters (minimum ${MIN_REASON})`}
            action={
              <span className="flex items-center gap-2 text-xs text-gray-500">
                Rewrite as
                {['casual', 'formal'].map(tone => (
                  <button key={tone} type="button" onClick={() => changeTone(tone)} disabled={!!toneLoading}
                    className="font-medium capitalize text-primary hover:underline disabled:opacity-50">
                    {toneLoading === tone ? 'Rewriting…' : tone}
                  </button>
                ))}
              </span>
            }
          >
            <textarea aria-label="Reason for leave" className="input resize-none" rows={4} value={form.reason}
              onChange={e => set('reason', e.target.value)} placeholder="Explain why you need this leave" />
          </Field>
          <Field label="Emergency contact during leave" hint="Optional">
            <input aria-label="Emergency contact" type="tel" className="input" value={form.contact_during_leave}
              onChange={e => set('contact_during_leave', e.target.value)} placeholder="+91 98765 43210" />
          </Field>
          <Field label="Work handover notes" hint="Optional. Helps your team plan coverage.">
            <textarea aria-label="Work handover notes" className="input resize-none" rows={3} value={form.handover_notes}
              onChange={e => set('handover_notes', e.target.value)} placeholder="Pending tasks or responsibilities that need cover" />
          </Field>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5">
          <Field label="Supporting documents" hint={`Optional. Images, PDF or Word, up to ${MAX_FILES} files of 5MB each.`}>
            <button
              type="button" onClick={() => fileInput.current?.click()}
              onDragOver={e => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files) }}
              className={`w-full rounded-lg border border-dashed px-4 py-5 text-sm text-gray-600 transition-colors ${
                dragOver ? 'border-primary bg-purple-50' : 'border-gray-300 hover:border-primary'}`}
            >
              Drop files here or <span className="font-medium text-primary">browse</span>
            </button>
            <input ref={fileInput} type="file" multiple accept="image/*,.pdf,.doc,.docx" className="hidden"
              onChange={e => { addFiles(e.target.files); e.target.value = '' }} />
            {files.length > 0 && (
              <ul className="mt-3 divide-y divide-gray-100 border border-gray-200 rounded-lg">
                {files.map((file, i) => (
                  <li key={i} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="flex-1 min-w-0 truncate text-gray-800">{file.name}</span>
                    <span className="text-xs text-gray-500">{Math.ceil(file.size / 1024)} KB</span>
                    <button type="button" className="text-xs font-medium text-red-600 hover:underline"
                      onClick={() => setFiles(list => list.filter((_, j) => j !== i))}>Remove</button>
                  </li>
                ))}
              </ul>
            )}
          </Field>

          <div>
            <p className="text-sm font-medium text-gray-700 mb-1.5">Application summary</p>
            <dl className="border border-gray-200 rounded-lg divide-y divide-gray-100 text-sm">
              {summary.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[110px_minmax(0,1fr)] sm:grid-cols-[140px_minmax(0,1fr)] gap-4 px-4 py-2.5">
                  <dt className="text-gray-500">{label}</dt>
                  <dd className="text-gray-800 break-words whitespace-pre-line">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </Modal>
  )
}