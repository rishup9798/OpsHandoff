/** The legacy-data migration: dry run, apply, run again. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const url = new URL(process.env.TEST_MONGO_SERVER || 'mongodb://127.0.0.1:27017');
url.pathname = '/opshandoff_migration_test';
const script = fileURLToPath(new URL('../scripts/migrate-tenancy.js', import.meta.url));
const run = (...extra) => execFileSync(process.execPath, [script, '--company', 'Acme', '--department', 'DevOps', '--admin', 'old@acme.test', ...extra],
  { env: { ...process.env, MONGO_URI: url.toString() }, encoding: 'utf8', stdio: 'pipe' });
const db = () => mongoose.connection.db;
const ids = { user: new mongoose.Types.ObjectId(), stranger: new mongoose.Types.ObjectId(), incident: new mongoose.Types.ObjectId() };

before(async () => {
  await mongoose.connect(url.toString());
  await db().dropDatabase();
  await db().collection('users').insertMany([
    { _id: ids.user, name: 'Old', email: 'old@acme.test', password: 'kept-hash' },
    { _id: ids.stranger, name: 'Unrelated', email: 'new@else.test', password: 'x' },
  ]);
  await db().collection('incidents').insertOne({ _id: ids.incident, title: 'Old incident', createdBy: ids.user, updatedAt: new Date(0) });
  await db().collection('handovers').createIndex({ createdBy: 1 }, { unique: true, partialFilterExpression: { status: 'draft' } });
});
after(async () => { await db().dropDatabase(); await mongoose.disconnect(); });

test('a dry run changes nothing and apply needs a backup confirmation', async () => {
  assert.match(run(), /Dry run/);
  assert.throws(() => run('--apply'));
  assert.equal(await db().collection('companies').countDocuments(), 0);
});

test('apply keeps ids, hashes and dates, and adds only people the records refer to', async () => {
  run('--apply', '--backup-confirmed');
  run('--apply', '--backup-confirmed'); // safe to repeat
  const incident = await db().collection('incidents').findOne({ _id: ids.incident });
  assert.ok(incident.companyId && incident.departmentId);
  assert.equal(incident.updatedAt.getTime(), 0);
  assert.equal(await db().collection('companies').countDocuments(), 1);
  const members = await db().collection('memberships').find().toArray();
  assert.deepEqual(members.map((m) => [String(m.userId), m.role]), [[String(ids.user), 'Company Admin']]);
  assert.equal((await db().collection('users').findOne({ _id: ids.user })).password, 'kept-hash');
  assert.ok(!(await db().collection('handovers').indexes()).some((i) => i.name === 'createdBy_1'));
});
