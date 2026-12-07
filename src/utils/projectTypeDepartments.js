/**
 * utils/projectTypeDepartments.js
 *
 * Single source of truth for "which employee departments work on which
 * project type". Used by:
 *   - the create-project wizard (pages/admin/Projects.jsx → Team & Tasks step)
 *   - task assign dropdowns (components/common/ProjectAssigneeSelect.jsx)
 *
 * Department names must match the ones on the Users page (DEPARTMENTS in
 * pages/admin/Users.jsx). When a project has several types, departments are
 * combined.
 */

export const PROJECT_TYPE_DEPARTMENTS = {
  // ── Current wizard types ────────────────────────────────────────────────────
  website_development:    ['IT', 'Web Design & Development'],
  mobile_app:             ['IT', 'Web Design & Development'],
  ui_ux_design:           ['IT', 'Web Design & Development', 'Graphic Design'],
  automation:             ['IT'],
  machine_learning:       ['IT'],
  role_based_dashboards:  ['IT', 'Web Design & Development', 'Analytics & Reporting'],
  social_media_marketing: ['Social Media Marketing', 'Digital Marketing', 'Content Marketing'],
  seo:                    ['SEO', 'Digital Marketing'],
  gmb:                    ['SEO', 'Digital Marketing'],
  email_marketing:        ['Email Marketing', 'Digital Marketing'],
  google_ads:             ['Performance Marketing', 'Digital Marketing'],
  meta_ads:               ['Performance Marketing', 'Digital Marketing'],
  graphic_design:         ['Graphic Design', 'Video & Creative Production'],
  branding:               ['Graphic Design', 'Video & Creative Production', 'Content Marketing'],
  video_editing:          ['Video & Creative Production'],

  // ── Legacy values still stored on older projects ────────────────────────────
  website:              ['IT', 'Web Design & Development'],
  ecommerce:            ['IT', 'Web Design & Development'],
  api_service:          ['IT'],
  admin_dashboard:      ['IT', 'Web Design & Development'],
  ai_features:          ['IT'],
  data_analytics:       ['Analytics & Reporting', 'IT'],
  design:               ['Graphic Design', 'Web Design & Development'],
  content:              ['Content Marketing'],
  marketing:            ['Digital Marketing', 'Performance Marketing', 'Social Media Marketing'],
  'Web Development':    ['IT', 'Web Design & Development'],
  'Mobile Development': ['IT', 'Web Design & Development'],
  'Data Analytics':     ['Analytics & Reporting', 'IT'],
  'UI/UX Design':       ['IT', 'Web Design & Development', 'Graphic Design'],
  DevOps:               ['IT'],
  'QA Testing':         ['IT'],
  'Content Creation':   ['Content Marketing', 'Video & Creative Production'],
}

/** Normalise a department name for comparison ("Web Design & Development" ≈ "web design and development"). */
export const normDept = (d = '') =>
  String(d).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()

/** Union of departments for a list of project types. */
export function departmentsForTypes(types = []) {
  const set = new Set()
  types.forEach(t => (PROJECT_TYPE_DEPARTMENTS[t] || []).forEach(d => set.add(d)))
  return [...set]
}

/** All project types on a project document (multi-select array + legacy single field). */
export function projectTypesOf(project) {
  if (!project) return []
  const types = new Set(Array.isArray(project.project_types) ? project.project_types : [])
  if (project.project_type && project.project_type !== 'other') types.add(project.project_type)
  return [...types]
}