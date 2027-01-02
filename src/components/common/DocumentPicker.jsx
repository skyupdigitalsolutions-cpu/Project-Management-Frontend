/**
 * components/common/DocumentPicker.jsx
 * Choose several reference documents (click or drop) before they are uploaded.
 *
 *   <DocumentPicker files={files} onChange={setFiles} />
 */
import { useRef, useState } from 'react'
import { FileText, Upload, X } from 'lucide-react'
import { DOCUMENT_TYPES, checkDocuments, fileSize } from '../../utils/projectDocuments'

const same = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

export default function DocumentPicker({ files, onChange }) {
  const input = useRef(null)
  const [dragging, setDragging] = useState(false)

  const add = (list) => {
    const added = checkDocuments(list).filter(f => !files.some(x => same(x, f)))
    if (added.length) onChange([...files, ...added])
  }

  return (
    <div className="space-y-2">
      <button
        type="button" onClick={() => input.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); add(e.dataTransfer.files) }}
        className={`flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors ${dragging ? 'border-primary bg-purple-50' : 'border-gray-200 bg-gray-50 hover:border-gray-300'}`}
      >
        <Upload size={18} className="mb-1 text-gray-400" />
        <span className="text-sm font-medium text-gray-700">{files.length ? 'Add more documents' : 'Click to upload, or drop files here'}</span>
        <span className="text-xs text-gray-500">PDF, DOC, DOCX or TXT · up to 10 MB each</span>
      </button>
      <input ref={input} type="file" multiple accept={DOCUMENT_TYPES} className="hidden" aria-label="Reference documents"
        onChange={e => { add(e.target.files); e.target.value = '' }} />

      {files.length > 0 && (
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
          {files.map((f, i) => (
            <li key={`${f.name}-${f.size}-${f.lastModified}`} className="flex items-center gap-3 px-3 py-2">
              <FileText size={16} className="shrink-0 text-gray-400" />
              <span className="flex-1 min-w-0 truncate text-sm text-gray-800" title={f.name}>{f.name}</span>
              <span className="shrink-0 text-xs text-gray-500">{fileSize(f.size)}</span>
              <button type="button" aria-label={`Remove ${f.name}`} title="Remove" onClick={() => onChange(files.filter((_, x) => x !== i))}
                className="shrink-0 rounded-lg p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"><X size={15} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}