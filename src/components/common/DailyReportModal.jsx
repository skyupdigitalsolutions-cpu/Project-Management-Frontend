/**
 * components/common/DailyReportModal.jsx
 * Submit / update today's report, shared by the employee and manager pages.
 * The page owns the data; `form` and `setForm` come from it.
 */
import { format } from 'date-fns'
import { Plus, X } from 'lucide-react'
import { FormField, Modal, Spinner } from './UI'

export default function DailyReportModal({
  form, setForm, isUpdate, submitting, onSubmit, onClose, note, submitLabel = 'Submit Report',
}) {
  const set      = (key, value) => setForm(f => ({ ...f, [key]: value }))
  const tasks    = form.tasks_completed
  const setTasks = (list) => set('tasks_completed', list)

  return (
    <Modal
      open onClose={onClose} size="lg" closeOnOverlay={false}
      title={isUpdate ? 'Update Daily Report' : 'Submit Daily Report'}
      subtitle={[format(new Date(), 'd MMMM yyyy'), note].filter(Boolean).join(' · ')}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>Cancel</button>
          <button type="submit" form="daily-report" className="btn-primary" disabled={submitting}>
            {submitting && <Spinner size="sm" />}{isUpdate ? 'Update Report' : submitLabel}
          </button>
        </>
      }
    >
      <form id="daily-report" onSubmit={onSubmit} className="space-y-5">
        <div>
          <FormField label="Work summary *">
            <textarea className="input resize-none" rows={3} maxLength={2000} value={form.summary}
              onChange={e => set('summary', e.target.value)} placeholder="Briefly describe what you worked on today" />
          </FormField>
          <p className="text-xs text-gray-500 mt-1 text-right tabular-nums">{form.summary.length}/2000</p>
        </div>

        <FormField label="Tasks completed">
          <div className="space-y-2">
            {tasks.map((task, i) => (
              <div key={i} className="relative">
                <input className="input pr-10" value={task} placeholder={`Task ${i + 1}`} aria-label={`Task ${i + 1}`}
                  onChange={e => setTasks(tasks.map((t, j) => j === i ? e.target.value : t))} />
                {tasks.length > 1 && (
                  <button type="button" aria-label={`Remove task ${i + 1}`} onClick={() => setTasks(tasks.filter((_, j) => j !== i))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500">
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setTasks([...tasks, ''])}
            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            <Plus size={14} /> Add task
          </button>
        </FormField>

        <FormField label="Blockers or issues (optional)">
          <textarea className="input resize-none" rows={2} value={form.blockers}
            onChange={e => set('blockers', e.target.value)} placeholder="Anything slowing you down?" />
        </FormField>

        <FormField label="Plan for tomorrow (optional)">
          <textarea className="input resize-none" rows={2} value={form.plan_for_tomorrow}
            onChange={e => set('plan_for_tomorrow', e.target.value)} placeholder="What do you plan to work on tomorrow?" />
        </FormField>
      </form>
    </Modal>
  )
}