/** People who can own or receive work in a department (the server checks this again). */
export const ownersFor = (members, departmentId) =>
  (members ?? []).filter(
    (m) => m.status === 'active' && m.role !== 'Viewer' &&
      (m.role === 'Company Admin' || m.departments.some((d) => d._id === departmentId))
  );
