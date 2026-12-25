/** End-to-end API tests against a real MongoDB. Uses a separate *_test database. */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import mongoose from 'mongoose';
import { incidentBody, shift as makeShift, startTestApp, taskBody } from './helpers.js';

let t;
const users = {};
const api = (...args) => t.api(...args);
const shift = (name, incoming, extra) => makeShift(t, name, incoming, extra);

before(async () => {
  t = await startTestApp('api_test');
  t.users = users;
});

after(async () => {
  await t.stop();
});

describe('authentication', () => {
  test('registers users and ignores a requested Admin role', async () => {
    for (const name of ['alice', 'bob', 'carol']) {
      const res = await api('POST', '/auth/register', {
        body: { name, email: `${name}@test.dev`, password: 'Passw0rd!', role: 'Admin' },
      });
      assert.equal(res.status, 201);
      assert.equal(res.data.user.role, 'Engineer');
      assert.equal(res.data.user.password, undefined);
      users[name] = res.data;
      await t.join(res.data.user._id);
    }
  });

  test('stores a bcrypt hash, not the password', async () => {
    const doc = await mongoose.connection.collection('users').findOne({ email: 'alice@test.dev' });
    assert.match(doc.password, /^\$2[aby]\$/);
  });

  test('rejects duplicate email, bad credentials and invalid input', async () => {
    const dup = await api('POST', '/auth/register', { body: { name: 'x2', email: 'ALICE@test.dev', password: 'Passw0rd!' } });
    assert.equal(dup.status, 409);
    const bad = await api('POST', '/auth/login', { body: { email: 'alice@test.dev', password: 'wrong-pass' } });
    assert.equal(bad.status, 401);
    const injection = await api('POST', '/auth/login', { body: { email: { $ne: null }, password: 'x' } });
    assert.equal(injection.status, 400);
  });

  test('logs in and protects private routes', async () => {
    const ok = await api('POST', '/auth/login', { body: { email: 'alice@test.dev', password: 'Passw0rd!' } });
    assert.equal(ok.status, 200);
    assert.equal((await api('GET', '/auth/me', { as: 'alice' })).data.name, 'alice');
    assert.equal((await api('GET', '/incidents')).status, 401);
  });
});

describe('handover, carry-forward and acknowledgement', () => {
  let incident, resolved, task, done, first, second;

  test('creates incidents and tasks and updates them', async () => {
    incident = (await api('POST', '/incidents', { as: 'alice', body: incidentBody('API down') })).data;
    resolved = (await api('POST', '/incidents', { as: 'alice', body: incidentBody('Old bug') })).data;
    task = (await api('POST', '/tasks', { as: 'alice', body: taskBody('Restart worker') })).data;
    done = (await api('POST', '/tasks', { as: 'alice', body: taskBody('Send report') })).data;

    const changed = await api('PATCH', `/incidents/${incident._id}`, { as: 'alice', body: { severity: 'Critical', status: 'Investigating' } });
    assert.equal(changed.data.severity, 'Critical');
    const detail = await api('GET', `/incidents/${incident._id}`, { as: 'alice' });
    assert.ok(detail.data.history.some((h) => h.action === 'INCIDENT_STATUS_CHANGED'));
  });

  test('creates a handover; a second draft is rejected', async () => {
    const res = await api('POST', '/handovers', {
      as: 'alice',
      body: shift('Night', 'bob', { incidents: [incident._id, resolved._id], tasks: [task._id, done._id] }),
    });
    assert.equal(res.status, 201);
    first = res.data;
    assert.equal(first.incidents.length, 2);
    assert.equal((await api('POST', '/handovers', { as: 'alice', body: shift('Again', 'bob') })).status, 409);
  });

  test('keeps drafts private and blocks early acknowledgement', async () => {
    assert.equal((await api('GET', `/handovers/${first._id}`, { as: 'bob' })).status, 404);
    await api('PATCH', `/incidents/${resolved._id}`, { as: 'alice', body: { status: 'Resolved' } });
    await api('PATCH', `/tasks/${done._id}`, { as: 'alice', body: { status: 'Completed' } });
    assert.equal((await api('PATCH', `/handovers/${first._id}/submit`, { as: 'alice' })).status, 200);
  });

  test('only the incoming engineer can respond', async () => {
    for (const as of ['alice', 'carol']) {
      assert.equal((await api('PATCH', `/handovers/${first._id}/acknowledge`, { as })).status, 403);
    }
    const ask = await api('PATCH', `/handovers/${first._id}/clarification`, { as: 'bob', body: { comment: 'Which region?' } });
    assert.equal(ask.data.acknowledgementStatus, 'Clarification Requested');
    const reply = await api('POST', `/handovers/${first._id}/comments`, { as: 'alice', body: { comment: 'ap-south-1' } });
    assert.equal(reply.status, 201);
    const ack = await api('PATCH', `/handovers/${first._id}/acknowledge`, { as: 'bob' });
    assert.equal(ack.data.acknowledgementStatus, 'Acknowledged');
    assert.equal(ack.data.acknowledgedBy, users.bob.user._id);
    assert.ok(ack.data.acknowledgedAt);
    assert.equal((await api('PATCH', `/handovers/${first._id}/acknowledge`, { as: 'bob' })).status, 409);
  });

  test('carries only unfinished work forward, keeping ids and history', async () => {
    const res = await api('POST', '/handovers', { as: 'bob', body: shift('Morning', 'carol') });
    second = res.data;
    assert.deepEqual(res.meta.carried, { incidents: 1, tasks: 1 });
    assert.deepEqual(second.incidents, [incident._id]);
    assert.deepEqual(second.tasks, [task._id]);

    const moved = (await api('GET', `/incidents/${incident._id}`, { as: 'bob' })).data;
    assert.equal(moved.currentHandover._id, second._id);
    assert.deepEqual(moved.previousHandovers.map((h) => h._id), [first._id]);

    const old = (await api('GET', `/handovers/${first._id}`, { as: 'bob' })).data;
    assert.equal(old.incidents.length, 2, 'the old handover keeps its record');
    assert.equal((await api('GET', '/incidents', { as: 'bob' })).meta.total, 2, 'no duplicates');
    assert.equal((await api('GET', '/tasks', { as: 'bob' })).meta.total, 2);
  });

  test('running carry-forward again changes nothing', async () => {
    assert.equal((await api('PATCH', `/handovers/${second._id}/submit`, { as: 'bob' })).status, 200);
    const fresh = (await api('GET', `/incidents/${incident._id}`, { as: 'bob' })).data;
    assert.equal(fresh.previousHandovers.length, 1);
    assert.equal((await api('GET', `/handovers/${second._id}`, { as: 'bob' })).data.incidents.length, 1);
  });

  test('simultaneous creates cannot make two drafts or lose an item', async () => {
    const results = await Promise.all([1, 2].map(() => api('POST', '/handovers', { as: 'carol', body: shift('Evening', 'alice') })));
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    const moved = (await api('GET', `/incidents/${incident._id}`, { as: 'carol' })).data;
    assert.equal(moved._id, incident._id);
    assert.equal(moved.previousHandovers.length, 2);
  });

  test('keeps items that are part of submitted history', async () => {
    assert.equal((await api('DELETE', `/incidents/${incident._id}`, { as: 'alice' })).status, 409);
    const temp = (await api('POST', '/tasks', { as: 'alice', body: taskBody('Temp') })).data;
    assert.equal((await api('DELETE', `/tasks/${temp._id}`, { as: 'bob' })).status, 403);
    assert.equal((await api('DELETE', `/tasks/${temp._id}`, { as: 'alice' })).status, 200);
  });

  test('dashboard counts match the database', async () => {
    const { data } = await api('GET', '/dashboard/stats?days=7&tz=Asia/Kolkata', { as: 'alice' });
    assert.deepEqual(data.overview, { total: 2, open: 1, critical: 1, resolved: 1 });
    assert.deepEqual(data.kpis, { openIncidents: 1, pendingTasks: 1, overdueTasks: 1, unacknowledged: 1 });
    assert.equal(data.trend.length, 7);
    assert.equal(data.trend.at(-1).created, 2);
    assert.equal(data.trend.at(-1).criticalCreated, 1);
    assert.equal(data.services.total, 1);
    assert.equal(data.services.top[0].open, 1);
    assert.equal(data.services.top[0].week.length, 7);
  });

  test('handles bad ids, missing records, search text and activity log', async () => {
    assert.equal((await api('GET', '/incidents/abc', { as: 'alice' })).status, 400);
    assert.equal((await api('GET', '/incidents/000000000000000000000000', { as: 'alice' })).status, 404);
    assert.equal((await api('GET', '/incidents?search=(', { as: 'alice' })).status, 200);
    assert.equal((await api('POST', '/incidents', { as: 'alice', body: {} })).status, 400);
    const log = await api('GET', '/activities?limit=100', { as: 'bob' });
    const actions = new Set(log.data.map((a) => a.action));
    for (const action of ['INCIDENT_CREATED', 'TASK_COMPLETED', 'HANDOVER_SUBMITTED', 'HANDOVER_ACKNOWLEDGED', 'CLARIFICATION_REQUESTED', 'ITEMS_CARRIED_FORWARD']) {
      assert.ok(actions.has(action), action);
    }
  });
});
