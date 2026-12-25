/**
 * DEMO DATA ONLY. Creates three demo accounts and sample records, dated relative
 * to today. It refuses to run on a database that already has users unless you
 * pass --reset, which DELETES all data in that database.
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import { assertEnv, env } from '../config/env.js';
import Activity from '../models/Activity.js';
import Company from '../models/Company.js';
import Department from '../models/Department.js';
import Invitation from '../models/Invitation.js';
import JoinRequest from '../models/JoinRequest.js';
import Membership from '../models/Membership.js';
import Handover from '../models/Handover.js';
import Incident from '../models/Incident.js';
import Task from '../models/Task.js';
import User from '../models/User.js';

const DEMO_PASSWORD = 'Demo@12345';
const ago = (days, hours = 0) => new Date(Date.now() - (days * 24 + hours) * 3600_000);

assertEnv();
if (env.isProduction) throw new Error('Refusing to seed a production environment');
try {
  await connectDb(env.mongoUri);
} catch (error) {
  console.error('Could not connect to MongoDB. Is it running, and is MONGO_URI correct?', error.message);
  process.exit(1);
}

if (await User.countDocuments()) {
  if (!process.argv.includes('--reset')) {
    console.error('Database is not empty. Run "npm run seed -- --reset" to DELETE everything and reseed.');
    process.exit(1);
  }
  await Promise.all([User, Handover, Incident, Task, Activity, Company, Department, Membership, Invitation, JoinRequest].map((m) => m.deleteMany({})));
}

const password = await bcrypt.hash(DEMO_PASSWORD, 10);
const [asha, ravi, admin] = await User.create([
  { name: 'Asha Verma (demo)', email: 'asha@demo.local', password },
  { name: 'Ravi Nair (demo)', email: 'ravi@demo.local', password },
  { name: 'Demo Admin', email: 'admin@demo.local', password },
]);
const [meera, viewer] = await User.create([
  { name: 'Meera Iyer (demo)', email: 'meera@demo.local', password },
  { name: 'Demo Viewer', email: 'viewer@demo.local', password },
]);

const company = await Company.create({
  name: 'Demo Cloud Co', normalizedName: 'demo cloud co', industry: 'Software', companySize: '11-50',
  country: 'India', joinCode: 'DEMOJOIN', createdBy: admin._id,
});
const [devops, platform] = await Department.create([
  { companyId: company._id, name: 'DevOps', normalizedName: 'devops', createdBy: admin._id },
  { companyId: company._id, name: 'Platform', normalizedName: 'platform', createdBy: admin._id },
]);
const member = (user, role, occupation, departmentIds = [devops._id]) =>
  ({ userId: user._id, companyId: company._id, role, occupation, departmentIds });
await Membership.create([
  member(admin, 'Company Admin', 'Engineering Manager'),
  member(asha, 'Engineer', 'DevOps Engineer'),
  member(ravi, 'Engineer', 'Site Reliability Engineer'),
  member(meera, 'Department Manager', 'Engineering Manager', [platform._id]),
  member(viewer, 'Viewer', 'Other'),
]);
const tenant = { companyId: company._id, departmentId: devops._id };
const demoNotes = { progressNotes: 'Demo note: graphs reviewed, cause not yet confirmed.', nextAction: 'Demo step: recheck in one hour and escalate if unchanged.' };

const handover = await Handover.create({
  ...tenant,
  shiftName: 'Night shift (demo)',
  startTime: ago(0, 10),
  endTime: ago(0, 2),
  createdBy: asha._id,
  incomingEngineer: ravi._id,
  summary: 'Payment latency is being monitored. Certificate renewal is still pending.',
  status: 'submitted',
  submittedAt: ago(0, 2),
});

const incident = (title, serviceName, severity, status, days) => ({
  ...tenant, ...demoNotes,
  title, serviceName, severity, status,
  description: `Demo record: ${title}.`,
  createdBy: asha._id, assignedTo: asha._id,
  createdAt: ago(days, 1), updatedAt: ago(days),
  ...(status === 'Resolved' && { resolvedAt: ago(Math.max(days - 1, 0)) }),
});

const incidents = await Incident.create([
  { ...incident('Payment API latency spike', 'payments-api', 'Critical', 'Monitoring', 0), currentHandover: handover._id },
  { ...incident('Worker queue backlog', 'job-workers', 'High', 'Investigating', 1), currentHandover: handover._id },
  incident('Disk usage above 85%', 'log-store', 'Medium', 'Resolved', 4),
  incident('Login errors after deploy', 'auth-service', 'High', 'Resolved', 9),
  incident('Slow dashboard queries', 'reporting', 'Low', 'Open', 16),
], { timestamps: false });

const task = (title, priority, status, dueInHours, assignedTo) => ({
  ...tenant, nextAction: demoNotes.nextAction,
  title, priority, status, assignedTo,
  description: `Demo record: ${title}.`,
  createdBy: asha._id, dueDate: ago(0, -dueInHours),
});

const tasks = await Task.create([
  { ...task('Renew TLS certificate', 'Critical', 'Pending', 20, ravi._id), currentHandover: handover._id },
  { ...task('Verify database backup', 'High', 'In Progress', -3, ravi._id), currentHandover: handover._id },
  task('Update runbook for queue restarts', 'Low', 'Pending', 72, asha._id),
  { ...task('Rotate staging keys', 'Medium', 'Completed', -30, asha._id), completedAt: ago(1) },
]);

// Resolved history over the last 90 days, so the dashboard has something to draw.
const SERVICES = ['payments-api', 'job-workers', 'log-store', 'auth-service', 'reporting'];
const SEVERITY = ['Low', 'Medium', 'High', 'Medium', 'Critical', 'Low', 'High'];
const PROBLEMS = ['Error rate spike', 'Slow responses', 'Queue delay', 'Memory pressure', 'Failed deploy'];
await Incident.create(
  Array.from({ length: 36 }, (_, i) => {
    const opened = 4 + Math.round(i * 2.4);
    const closed = Math.max(1, opened - 2 - (i % 5) * 2);
    const service = SERVICES[(i * 3) % SERVICES.length];
    return {
      ...incident(`${PROBLEMS[i % PROBLEMS.length]} on ${service} #${i + 1}`, service, SEVERITY[i % SEVERITY.length], 'Resolved', opened),
      resolvedAt: ago(closed),
      updatedAt: ago(closed),
    };
  }),
  { timestamps: false }
);

// One record in the second department, to show that departments are separate.
await Incident.create({ ...incident('Build runners offline', 'ci-runners', 'High', 'Open', 0), departmentId: platform._id, createdBy: meera._id, assignedTo: meera._id });
await Handover.updateOne({ _id: handover._id }, {
  itemStates: [...incidents.filter((i) => i.status !== 'Resolved' && i.currentHandover), ...tasks.filter((x) => x.currentHandover)]
    .map((item) => ({ itemId: item._id, status: 'Pending Acceptance' })),
  history: [{ action: 'Submitted', by: asha._id }],
});

await Activity.create([
  ...incidents.map((i) => ({ ...tenant, actor: asha._id, action: 'INCIDENT_CREATED', relatedEntityType: 'Incident', relatedEntityId: i._id, description: `Created incident "${i.title}"` })),
  { ...tenant, actor: asha._id, action: 'HANDOVER_SUBMITTED', relatedEntityType: 'Handover', relatedEntityId: handover._id, description: `Submitted "${handover.shiftName}"` },
]);

console.log(`Demo data created. Log in with admin@, asha@, ravi@, meera@ or viewer@demo.local, password ${DEMO_PASSWORD}`);
await mongoose.disconnect();
