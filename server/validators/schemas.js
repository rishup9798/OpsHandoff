import { COMPANY_SIZES, INCIDENT_STATUSES, LEVELS, MEMBER_ROLES, TASK_STATUSES } from '../utils/constants.js';
import { date, email, id, idList, oneOf, password, text } from './validate.js';

export const registerSchema = { name: text({ min: 2, max: 80 }), email: email(), password: password() };
export const loginSchema = { email: email(), password: text({ max: 200 }) };
export const profileSchema = {
  name: text({ min: 2, max: 80, optional: true }),
  occupation: text({ min: 0, max: 80, optional: true }),
};
export const passwordSchema = { currentPassword: text({ max: 200 }), newPassword: password() };

export const incidentSchema = {
  title: text({ min: 3, max: 140 }),
  description: text({ max: 4000 }),
  serviceName: text({ max: 100 }),
  severity: oneOf(LEVELS),
  status: oneOf(INCIDENT_STATUSES, { optional: true }),
  progressNotes: text({ min: 0, max: 4000, optional: true }),
  nextAction: text({ min: 0, max: 1000, optional: true }),
  departmentId: id({ optional: true, nullable: true }),
  rootCause: text({ min: 0, max: 4000, optional: true }),
  resolution: text({ min: 0, max: 4000, optional: true }),
  assignedTo: id({ optional: true, nullable: true }),
  handoverId: id({ optional: true, nullable: true }),
};

export const taskSchema = {
  title: text({ min: 3, max: 140 }),
  description: text({ min: 0, max: 4000, optional: true }),
  priority: oneOf(LEVELS),
  nextAction: text({ min: 0, max: 1000, optional: true }),
  departmentId: id({ optional: true, nullable: true }),
  status: oneOf(TASK_STATUSES, { optional: true }),
  dueDate: date(),
  assignedTo: id({ optional: true, nullable: true }),
  handoverId: id({ optional: true, nullable: true }),
};

export const handoverSchema = {
  departmentId: id({ optional: true, nullable: true }),
  shiftName: text({ min: 3, max: 100 }),
  startTime: date(),
  endTime: date(),
  incomingEngineer: id(),
  summary: text({ min: 0, max: 4000, optional: true }),
  incidents: idList(),
  tasks: idList(),
};

export const commentSchema = { comment: text({ min: 3, max: 1000 }) };
export const itemAnswerSchema = { decision: oneOf(['accept', 'clarify']), reason: text({ min: 0, max: 1000, optional: true }) };

const companyFields = {
  companyName: text({ min: 2, max: 100 }),
  emailDomain: text({ min: 0, max: 100, optional: true }),
  industry: text({ min: 2, max: 80 }),
  companySize: oneOf(COMPANY_SIZES),
  country: text({ min: 2, max: 80 }),
  firstDepartment: text({ min: 2, max: 60 }),
};
export const companySchema = companyFields;
export const registerCompanySchema = { ...companyFields, ...registerSchema, confirmPassword: text({ max: 200 }) };
export const companySettingsSchema = {
  emailDomain: text({ min: 0, max: 100, optional: true }),
  industry: text({ min: 2, max: 80, optional: true }),
  companySize: oneOf(COMPANY_SIZES, { optional: true }),
  country: text({ min: 2, max: 80, optional: true }),
};
export const departmentSchema = {
  name: text({ min: 2, max: 60 }),
  description: text({ min: 0, max: 500, optional: true }),
};
export const memberSchema = {
  role: oneOf(MEMBER_ROLES, { optional: true }),
  departmentIds: idList(),
  status: oneOf(['active', 'inactive'], { optional: true }),
};
export const invitationSchema = {
  email: email(),
  role: oneOf(MEMBER_ROLES),
  departmentId: id({ optional: true, nullable: true }),
};
export const tokenSchema = { token: text({ min: 20, max: 200 }) };
export const joinCodeSchema = { code: text({ min: 6, max: 20 }) };
export const joinRequestSchema = {
  code: text({ min: 6, max: 20 }),
  departmentId: id({ optional: true, nullable: true }),
  reason: text({ min: 0, max: 500, optional: true }),
};
export const reviewSchema = {
  decision: oneOf(['approve', 'reject']),
  role: oneOf(MEMBER_ROLES, { optional: true }),
  departmentId: id({ optional: true, nullable: true }),
  rejectionReason: text({ min: 0, max: 500, optional: true }),
};
