/** Reference documents of a project: checking, uploading and opening files. */
import toast from 'react-hot-toast'
import api from '../api/axios'

export const DOCUMENT_TYPES = '.pdf,.doc,.docx,.txt'
const MAX_MB = 10

export const fileSize = (bytes) =>
  bytes == null ? '' : bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** The files that can be uploaded; says which ones cannot and why. */
export function checkDocuments(fileList) {
  const types = DOCUMENT_TYPES.split(',')
  return [...fileList].filter(f => {
    const problem =
      !types.some(t => f.name.toLowerCase().endsWith(t)) ? 'only PDF, DOC, DOCX and TXT files can be added' :
      f.size > MAX_MB * 1024 * 1024 ? `the file must be under ${MAX_MB} MB` : null
    if (problem) toast.error(`${f.name}: ${problem}`)
    return !problem
  })
}

/**
 * Uploads one file after another, so each request stays small.
 * Says which files failed; returns the last server answer, or null.
 */
export async function uploadProjectDocuments(projectId, files) {
  let result = null
  for (const file of files) {
    const form = new FormData()
    form.append('document', file)
    try {
      const { data } = await api.patch(`/projects/${projectId}/document`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
      result = data.data
    } catch (e) {
      toast.error(`${file.name} was not uploaded: ${e.response?.data?.message || 'please try again'}`)
    }
  }
  return result
}

/** PDF and text open in a new tab, Word files download. */
export async function openProjectDocument(projectId, doc) {
  try {
    const { data } = await api.get(`/projects/${projectId}/documents/${doc._id}`, { responseType: 'blob' })
    const url = URL.createObjectURL(data)
    if (/\.(pdf|txt)$/i.test(doc.name)) {
      window.open(url, '_blank')
    } else {
      const link = Object.assign(document.createElement('a'), { href: url, download: doc.name })
      link.click()
    }
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  } catch (e) {
    toast.error(e.response?.status === 404 ? 'This document is no longer available' : 'Failed to open the document')
  }
}