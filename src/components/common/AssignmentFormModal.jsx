/**
 * components/common/AssignmentFormModal.jsx
 * Create or edit an assignment (project page, Tasks pages, New Task form).
 *
 * Props
 *   assignment   assignment to edit; leave out to create one
 *   projectId    project it belongs to; leave out and pass `projects` to let the user choose
 *   projects     projects with start_date and end_date
 *   lockProject  hide the project field
 *   onClose, onSaved(assignment)
 */
import { useState } from 'react'
import toast from 'react-hot-toast'
import api from '../../api/axios'
import { FormField, Modal, Spinner } from './UI'
import Select from './Select'
import { departmentOptions } from '../../utils/departments'

const day = (d) => d?.slice(0, 10) ?? ''

export default function AssignmentFormModal({ assignment, projectId = '', projects = [], lockProject = false, onClose, onSaved }) {
  const [form, setForm] = useState(() => {
    const dates = assignment ?? projects.find(p => p._id === projectId)
    return {
      project_id:  projectId,
      title:       assignment?.title ?? '',
      department:  assignment?.department ?? '',
      description: assignment?.description ?? '',
      start_date:  day(dates?.start_date),
      end_date:    day(dates?.end_date),
    }
  })
  const [saving, setSaving] = useState(false)
  const field = (k) => ({ className: 'input', value: form[k], onChange: e => setForm(f => ({ ...f, [k]: e.target.value })) })

  const chooseProject = (id) => {
    const project = projects.find(p => p._id === id)
    setForm(f => ({ ...f, project_id: id, start_date: day(project?.start_date), end_date: day(project?.end_date) }))
  }

  const save = async () => {
    const problem =
      !form.project_id   ? 'Please select a project' :
      !form.title.trim() ? 'Please enter an assignment title' :
      !form.department   ? 'Please select a department' :
      form.start_date && form.end_date && form.end_date < form.start_date ? 'The end date is before the start date' : null
    if (problem) { toast.error(problem); return }
    setSaving(true)
    const body = { ...form, title: form.title.trim(), start_date: form.start_date || null, end_date: form.end_date || null }
    try {
      const { data } = assignment
        ? await api.patch(`/assignments/${assignment._id}`, body)
        : await api.post('/assignments', body)
      toast.success(assignment ? 'Assignment updated' : 'Assignment added')
      onSaved(data.data)
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to save the assignment')
      setSaving(false)
    }
  }

  return (
    <Modal
      open onClose={onClose} title={assignment ? 'Edit Assignment' : 'New Assignment'}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving ? <Spinner size="sm" /> : assignment ? 'Save Changes' : 'Add Assignment'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {!lockProject && (
          <FormField label="Project *">
            <Select aria-label="Project" value={form.project_id} onChange={e => chooseProject(e.target.value)}>
              <option value="">Select project</option>
              {projects.map(p => <option key={p._id} value={p._id}>{p.title}</option>)}
            </Select>
          </FormField>
        )}
        <FormField label="Assignment title *"><input {...field('title')} placeholder="e.g. Website design" /></FormField>
        <FormField label="Department *">
          <Select aria-label="Department" {...field('department')}>
            <option value="">Select department</option>
            {departmentOptions(assignment?.department).map(d => <option key={d} value={d}>{d}</option>)}
          </Select>
        </FormField>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Start date"><input {...field('start_date')} type="date" /></FormField>
          <FormField label="End date"><input {...field('end_date')} type="date" /></FormField>
        </div>
        <FormField label="Description"><textarea {...field('description')} className="input resize-none" rows={2} /></FormField>
      </div>
    </Modal>
  )
}