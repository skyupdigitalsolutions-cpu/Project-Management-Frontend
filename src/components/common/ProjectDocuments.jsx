/**
 * components/common/ProjectDocuments.jsx
 * Reference documents on the project page: open, add several, delete.
 * Props: project, onChange({ documents, extracted_deliverables })
 */
import { useRef, useState } from 'react'
import { Check, FileText, Trash2, Upload } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../api/axios'
import { ConfirmModal } from './UI'
import { DOCUMENT_TYPES, checkDocuments, fileSize, openProjectDocument, uploadProjectDocuments } from '../../utils/projectDocuments'

export default function ProjectDocuments({ project, onChange }) {
  const input = useRef(null)
  const [uploading, setUploading] = useState(false)
  const [remove, setRemove]       = useState(null)
  const [removing, setRemoving]   = useState(false)
  const documents    = project.documents ?? []
  const deliverables = project.extracted_deliverables ?? []

  const upload = async (e) => {
    const files = checkDocuments(e.target.files)
    e.target.value = ''
    if (!files.length) return
    setUploading(true)
    const before = documents.length
    const result = await uploadProjectDocuments(project._id, files)
    setUploading(false)
    if (!result) return
    onChange({ documents: result.documents })
    const added = result.documents.length - before
    toast.success(added > 1 ? `${added} documents uploaded` : 'Document uploaded')
  }

  const handleRemove = async () => {
    setRemoving(true)
    try {
      const { data } = await api.delete(`/projects/${project._id}/documents/${remove._id}`)
      onChange(data.data)
      toast.success('Document deleted')
      setRemove(null)
    } catch (e) { toast.error(e.response?.data?.message || 'Delete failed') }
    finally { setRemoving(false) }
  }

  return (
    <section className="card">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-bold text-gray-800">Reference Documents</h3>
        <button type="button" className="btn-secondary text-sm" onClick={() => input.current?.click()} disabled={uploading}>
          <Upload size={14} /> {uploading ? 'Uploading…' : 'Upload Documents'}
        </button>
        <input ref={input} type="file" multiple accept={DOCUMENT_TYPES} className="hidden" aria-label="Upload reference documents" onChange={upload} />
      </div>

      {documents.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 px-4 py-6 text-center text-sm text-gray-500">
          No documents yet. Employees can open them from their tasks once uploaded.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
          {documents.map(d => (
            <li key={d._id} className="flex items-center gap-3 px-3 py-2.5">
              <FileText size={16} className="shrink-0 text-gray-400" />
              <button type="button" title={`Open ${d.name}`} onClick={() => openProjectDocument(project._id, d)}
                className="flex-1 min-w-0 truncate text-left text-sm font-medium text-gray-800 hover:text-primary hover:underline">{d.name}</button>
              <span className="shrink-0 text-xs text-gray-500">{fileSize(d.size)}</span>
              <button type="button" aria-label={`Delete ${d.name}`} title="Delete" onClick={() => setRemove(d)}
                className="shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
      )}

      {deliverables.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-100">
          <p className="mb-2 text-xs font-semibold text-gray-500">Extracted deliverables</p>
          <ul className="space-y-1">
            {deliverables.map((d, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-600"><Check size={14} className="mt-0.5 shrink-0 text-green-600" />{d}</li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmModal
        open={!!remove} onClose={() => setRemove(null)} onConfirm={handleRemove} loading={removing}
        title="Delete Document" message={remove && `Delete "${remove.name}"? This cannot be undone.`}
      />
    </section>
  )
}