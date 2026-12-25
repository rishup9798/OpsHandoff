/** Suspended accounts, inactive memberships, archived departments and inactive companies. */
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import mongoose from 'mongoose';
import { incidentBody, shift, startTestApp, taskBody } from './helpers.js';

let t;
const api = (...args) => t.api(...args);
const oid = (value) => new mongoose.Types.ObjectId(value);
const db = (name) => mongoose.connection.collection(name);
const id = (who) => t.users[who].user._id;
const account = async (name) => {
  const res = await api('POST', '/auth/register', { body: { name, email: `${name}@test.dev`, password: 'Passw0rd!' } });
  t.users[name] = res.data;
};
const suspend = (who) => db('users').updateOne({ _id: oid(id(who)) }, { $set: { status: 'suspended' } });
const membership = (who, set) => db('memberships').updateOne({ userId: oid(id(who)) }, { $set: set });
const archive = () => db('departments').updateOne({ _id: t.tenant.departmentId }, { $set: { status: 'archived' } });
const closeCompany = () => db('companies').updateOne({ _id: t.tenant.companyId }, { $set: { status: 'suspended' } });

before(async () => { t = await startTestApp('security_test'); });
after(async () => { await t.stop(); });
beforeEach(async () => {
  await t.reset();
  for (const name of ['alice', 'bob', 'boss']) await t.register(name);
  await membership('boss', { role: 'Company Admin' });
});

const invite = async (email, role = 'Engineer', as = 'boss') =>
  (await api('POST', '/invitations', { as, body: { email, role, departmentId: String(t.tenant.departmentId) } })).data;
const accept = (as, token) => api('POST', '/invitations/accept', { as, body: { token } });
const members = (who) => db('memberships').countDocuments({ userId: oid(id(who)) });

async function submitted() {
  const incident = (await api('POST', '/incidents', { as: 'alice', body: incidentBody('API down') })).data;
  const draft = (await api('POST', '/handovers', { as: 'alice', body: shift(t, 'Night', 'bob', { incidents: [incident._id] }) })).data;
  assert.equal((await api('PATCH', `/handovers/${draft._id}/submit`, { as: 'alice' })).status, 200);
  return { incident, handover: draft };
}

describe('suspended accounts', () => {
  test('cannot be chosen as incoming engineer or given work', async () => {
    await suspend('bob');
    assert.equal((await api('POST', '/handovers', { as: 'alice', body: shift(t, 'Night', 'bob') })).status, 400);
    assert.equal((await api('POST', '/incidents', { as: 'alice', body: incidentBody('x one', { assignedTo: id('bob') }) })).status, 400);
    assert.equal((await api('POST', '/tasks', { as: 'alice', body: taskBody('x two', { assignedTo: id('bob') }) })).status, 400);
    const listed = (await api('GET', '/users', { as: 'alice' })).data.find((m) => m._id === id('bob'));
    assert.notEqual(listed?.status, 'active');
  });

  test('block a draft that already names them', async () => {
    const draft = (await api('POST', '/handovers', { as: 'alice', body: shift(t, 'Night', 'bob') })).data;
    await suspend('bob');
    const res = await api('PATCH', `/handovers/${draft._id}/submit`, { as: 'alice' });
    assert.equal(res.status, 400);
    assert.ok(res.details.readiness.blockers.some((b) => b.field === 'incomingEngineer'));
  });

  test('cannot accept a handover or an item, or an invitation', async () => {
    const { incident, handover } = await submitted();
    await account('guest');
    const { token } = await invite('guest@test.dev');
    await suspend('bob');
    await suspend('guest');
    assert.equal((await api('PATCH', `/handovers/${handover._id}/acknowledge`, { as: 'bob' })).status, 403);
    assert.equal((await api('PATCH', `/handovers/${handover._id}/items/${incident._id}`, { as: 'bob', body: { decision: 'accept' } })).status, 403);
    assert.equal((await accept('guest', token)).status, 403);
    assert.equal(await members('guest'), 0);
  });

  test('cannot be approved into a company', async () => {
    await account('guest');
    await api('POST', '/join-requests', { as: 'guest', body: { code: 'TESTCODE' } });
    const [request] = (await api('GET', '/join-requests', { as: 'boss' })).data;
    await suspend('guest');
    const res = await api('PATCH', `/join-requests/${request._id}`, { as: 'boss', body: { decision: 'approve', departmentId: String(t.tenant.departmentId) } });
    assert.equal(res.status, 409);
    assert.equal(await members('guest'), 0);
  });

  test('keep existing work editable, so it can be reassigned', async () => {
    const item = (await api('POST', '/incidents', { as: 'alice', body: incidentBody('Owned', { assignedTo: id('bob') }) })).data;
    await suspend('bob');
    assert.equal((await api('PATCH', `/incidents/${item._id}`, { as: 'alice', body: { title: 'Still owned', assignedTo: id('bob') } })).status, 200);
    assert.equal((await api('PATCH', `/incidents/${item._id}`, { as: 'alice', body: { assignedTo: id('alice') } })).status, 200);
    assert.equal((await api('PATCH', `/incidents/${item._id}`, { as: 'alice', body: { assignedTo: id('bob') } })).status, 400);
  });
});

describe('inactive memberships', () => {
  test('cannot receive work or a handover, and a new invitation does not revive them', async () => {
    const { handover } = await submitted();
    const { token } = await invite('late@test.dev');
    await account('late');
    await db('memberships').insertOne({ userId: oid(id('late')), companyId: t.tenant.companyId, role: 'Engineer', departmentIds: [t.tenant.departmentId], status: 'inactive' });
    assert.equal((await accept('late', token)).status, 409);
    await membership('bob', { status: 'inactive' });
    assert.equal((await api('PATCH', `/handovers/${handover._id}/acknowledge`, { as: 'bob' })).status, 403);
    assert.equal((await api('POST', '/tasks', { as: 'alice', body: taskBody('x', { title: 'For bob', assignedTo: id('bob') }) })).status, 400);
  });
});

describe('archived departments and inactive companies', () => {
  test('no invitation or join request adds anyone to an archived department', async () => {
    await account('guest');
    await account('second');
    const { token } = await invite('guest@test.dev');
    await api('POST', '/join-requests', { as: 'second', body: { code: 'TESTCODE', departmentId: String(t.tenant.departmentId) } });
    const [request] = (await api('GET', '/join-requests', { as: 'boss' })).data;
    await archive();
    assert.equal((await accept('guest', token)).status, 410);
    assert.equal((await api('PATCH', `/join-requests/${request._id}`, { as: 'boss', body: { decision: 'approve' } })).status, 400);
    assert.equal(await members('guest'), 0);
    assert.equal(await members('second'), 0);
  });

  test('no new work or acceptance inside an archived department', async () => {
    const draft = (await api('POST', '/handovers', { as: 'alice', body: shift(t, 'Night', 'bob') })).data;
    await archive();
    assert.equal((await api('POST', '/incidents', { as: 'alice', body: incidentBody('Late one', { handoverId: draft._id }) })).status, 403);
    assert.equal((await api('PATCH', `/handovers/${draft._id}/submit`, { as: 'alice' })).status, 400);
    assert.equal((await api('POST', '/incidents', { as: 'boss', body: incidentBody('Admin one') })).status, 403);
  });

  test('cannot update an incident after its department is archived', async () => {
    const before = (await api('POST', '/incidents', { as: 'alice', body: incidentBody('Before archive') })).data;
    await archive();
    const update = await api('PATCH', `/incidents/${before._id}`, { as: 'alice', body: { title: 'After archive' } });
    assert.equal(update.status, 403);
    const unchanged = await api('GET', `/incidents/${before._id}`, { as: 'alice' });
    assert.equal(unchanged.data.title, 'Before archive');
  });

  test('cannot update a task after its department is archived', async () => {
    const before = (await api('POST', '/tasks', { as: 'alice', body: taskBody('Before archive') })).data;
    await archive();
    const update = await api('PATCH', `/tasks/${before._id}`, { as: 'alice', body: { title: 'After archive' } });
    assert.equal(update.status, 403);
    const unchanged = await api('GET', `/tasks/${before._id}`, { as: 'alice' });
    assert.equal(unchanged.data.title, 'Before archive');
  });

  test('a submitted handover in an archived department cannot be accepted', async () => {
    const { handover } = await submitted();
    await archive();
    assert.equal((await api('PATCH', `/handovers/${handover._id}/acknowledge`, { as: 'bob' })).status, 403);
  });

  test('an inactive company accepts no new members', async () => {
    await account('guest');
    const { token } = await invite('guest@test.dev');
    await closeCompany();
    assert.equal((await accept('guest', token)).status, 410);
    assert.equal((await api('POST', '/join-requests', { as: 'guest', body: { code: 'TESTCODE' } })).status, 404);
    assert.equal(await members('guest'), 0);
  });
});

describe('invitation authority', () => {
  test('an invitation dies when its sender loses the right to send it', async () => {
    await account('guest');
    const { token } = await invite('guest@test.dev', 'Company Admin');
    await membership('boss', { status: 'inactive' });
    assert.equal((await accept('guest', token)).status, 410);
    assert.equal(await members('guest'), 0);
  });

  test("a manager cannot withdraw an admin's higher invitation", async () => {
    const sent = await invite('chief@test.dev', 'Company Admin');
    await membership('alice', { role: 'Department Manager' });
    assert.equal((await api('PATCH', `/invitations/${sent._id}/revoke`, { as: 'alice' })).status, 404);
    assert.doesNotMatch(JSON.stringify(await api('GET', '/invitations', { as: 'alice' })), /chief@test/);
  });
});
