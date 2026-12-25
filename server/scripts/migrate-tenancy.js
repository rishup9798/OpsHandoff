/**
 * Put records made before companies existed into ONE company that YOU name.
 * Nothing is deleted. Without --apply it only reports what it would do.
 *
 *   npm run migrate -- --company "Acme" --department "DevOps" --admin you@acme.com
 *   npm run migrate -- ...same... --apply --backup-confirmed
 *
 * Options: --members a@x.com,b@x.com  --industry Software  --size 11-50  --country India
 * Safe to run again: records that already have a company are never moved.
 */
import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import { env } from '../config/env.js';
import Activity from '../models/Activity.js';
import Company from '../models/Company.js';
import Department from '../models/Department.js';
import Handover from '../models/Handover.js';
import Incident from '../models/Incident.js';
import Membership from '../models/Membership.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { newJoinCode, normalize } from '../services/companyService.js';

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at > -1 ? process.argv[at + 1] : fallback;
};
const apply = process.argv.includes('--apply');
const stop = async (message) => {
  console.error(message);
  await mongoose.disconnect();
  process.exit(1);
};

const companyName = arg('company');
const departmentName = arg('department');
const adminEmail = arg('admin')?.toLowerCase();
if (!env.mongoUri) await stop('MONGO_URI is not set');
if (!companyName || !departmentName || !adminEmail) await stop('Give --company, --department and --admin. See the top of this file.');
if (apply && !process.argv.includes('--backup-confirmed')) {
  await stop('Back up first (mongodump --uri "$MONGO_URI" --out backup), then add --backup-confirmed.');
}

await connectDb(env.mongoUri);
const admin = await User.findOne({ email: adminEmail });
if (!admin) await stop(`No account has the email ${adminEmail}`);

let company = await Company.findOne({ normalizedName: normalize(companyName) });
if (company && !(await Membership.exists({ companyId: company._id, userId: admin._id, role: 'Company Admin' }))) {
  await stop('That company exists and this person is not its admin. Nothing was changed.');
}

const legacy = { companyId: null }; // also matches records without the field
const models = [Incident, Task, Handover, Activity];
const counts = await Promise.all(models.map((m) => m.countDocuments(legacy)));

// Members: the admin, anyone named, and the people the old records refer to.
const referenced = new Set([String(admin._id)]);
for (const [model, fields] of [[Incident, ['createdBy', 'assignedTo']], [Task, ['createdBy', 'assignedTo']], [Handover, ['createdBy', 'incomingEngineer']], [Activity, ['actor']]]) {
  for (const field of fields) for (const value of await model.distinct(field, legacy)) if (value) referenced.add(String(value));
}
for (const email of (arg('members', '') || '').split(',').filter(Boolean)) {
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user) await stop(`No account has the email ${email}`);
  referenced.add(user.id);
}

console.log(`Unassigned records: ${models.map((m, i) => `${counts[i]} ${m.modelName}`).join(', ')}`);
console.log(`People to add to "${companyName}" / "${departmentName}": ${referenced.size}`);
if (!apply) {
  console.log('Dry run: nothing was changed.');
  await mongoose.disconnect();
  process.exit(0);
}

company ??= await Company.create({
  name: companyName, normalizedName: normalize(companyName), industry: arg('industry', 'Software'),
  companySize: arg('size', '1-10'), country: arg('country', 'India'), joinCode: newJoinCode(), createdBy: admin._id,
});
const department =
  (await Department.findOne({ companyId: company._id, normalizedName: normalize(departmentName) })) ??
  (await Department.create({ companyId: company._id, name: departmentName, normalizedName: normalize(departmentName), createdBy: admin._id }));

for (const userId of referenced) {
  const user = await User.findById(userId);
  if (!user || (await Membership.exists({ userId, companyId: company._id }))) continue;
  if (await Membership.exists({ userId })) {
    console.warn(`Skipped ${user.email}: already belongs to another company`);
    continue;
  }
  await Membership.create({
    userId, companyId: company._id, departmentIds: [department._id],
    role: userId === admin.id ? 'Company Admin' : 'Engineer',
  });
}

// Raw updates: ids, history and timestamps stay exactly as they were.
for (const model of models) {
  await model.collection.updateMany(legacy, { $set: { companyId: company._id, departmentId: department._id } });
}
// The old rule "one draft per engineer" is replaced by "one per engineer per company".
const indexes = await Handover.collection.indexes();
if (indexes.some((index) => index.name === 'createdBy_1')) await Handover.collection.dropIndex('createdBy_1');

console.log('Done. No records were deleted.');
await mongoose.disconnect();
