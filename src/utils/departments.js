/** The company's departments: Add User, assignments and templates all use this list. */
export const DEPARTMENTS = [
  'Account Management', 'Analytics & Reporting', 'Business Development', 'Content Marketing',
  'Digital Marketing', 'Email Marketing', 'Facilities Management', 'Graphic Design', 'HR & Admin', 'IT',
  'Performance Marketing', 'Sales', 'SEO', 'Social Media Marketing', 'Video & Creative Production',
  'Web Design & Development',
]

/** The list, plus a saved value that is not in it (older records). */
export const departmentOptions = (current) =>
  !current || DEPARTMENTS.includes(current) ? DEPARTMENTS : [current, ...DEPARTMENTS]