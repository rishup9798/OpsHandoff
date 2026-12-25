/** Races, interrupted work, security and date boundaries. */
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import mongoose from 'mongoose';
import { hours, incidentBody, shift, startTestApp, taskBody } from './helpers.js';

let t;
before(async () => { t = await startTestApp('consistency_test'); });
after(async () => { await t.stop(); });

const scenario = async () => {
  await t.reset();
  for (const name of ['alice', 'bob', 'carol']) await t.register(name);
  const incident = (await t.api('POST', '/incidents', { as: 'alice', body: incidentBody('API down') })).data;
  const task = (await t.api('POST', '/tasks', { as: 'alice', body: taskBody('Restart worker') })).data;
  const old = (await t.api('POST', '/handovers', { as: 'alice', body: shift(t, 'Night', 'bob', { incidents: [incident._id], tasks: [task._id] }) })).data;
  await t.api('PATCH', `/handovers/${old._id}/submit`, { as: 'alice' });
  return { incident, task, old };
};
const listOf = async (as) => (await t.api('GET', '/handovers?status=draft', { as })).data[0];

describe('two engineers carry forward at the same time', () => {
  for (const kind of ['incident', 'task']) {
    test(`the same ${kind} ends up on exactly one draft`, async () => {
      for (let run = 0; run < 8; run++) {
        const s = await scenario();
        const results = await Promise.all(
          ['bob', 'carol'].map((as) => t.api('POST', '/handovers', { as, body: shift(t, 'Next', 'alice') }))
        );
        assert.deepEqual(results.map((r) => r.status), [201, 201]);

        const drafts = [await listOf('bob'), await listOf('carol')];
        const field = `${kind}s`;
        const holders = drafts.filter((d) => d[field].includes(s[kind]._id));
        assert.equal(holders.length, 1, 'only one draft lists it');
        const item = (await t.api('GET', `/${field}/${s[kind]._id}`, { as: 'bob' })).data;
        assert.equal(item._id, s[kind]._id, 'id unchanged');
        assert.equal(item.currentHandover._id, holders[0]._id);
        assert.deepEqual(item.previousHandovers.map((h) => h._id), [s.old._id]);
        const oldNow = (await t.api('GET', `/handovers/${s.old._id}`, { as: 'bob' })).data;
        assert.deepEqual(oldNow[field].map((i) => i._id), [s[kind]._id], 'old handover keeps its record');
      }
    });
  }
});

describe('interrupted and repeated operations', () => {
  let s;
  beforeEach(async () => { s = await scenario(); });

  test('an interrupted carry-forward is finished by the next run', async () => {
    const { default: Task } = await import('../models/Task.js');
    const original = Task.updateOne;
    Task.updateOne = () => Promise.reject(new Error('simulated crash'));
    const quiet = console.error;
    console.error = () => {};
    const failed = await t.api('POST', '/handovers', { as: 'bob', body: shift(t, 'Next', 'alice') });
    Task.updateOne = original;
    console.error = quiet;
    assert.equal(failed.status, 500);

    // The incident moved, the task did not: each is in a consistent state.
    const draft = await listOf('bob');
    assert.deepEqual(draft.incidents, [s.incident._id]);
    assert.deepEqual(draft.tasks, []);

    assert.equal((await t.api('PATCH', `/handovers/${draft._id}/submit`, { as: 'bob' })).status, 200);
    const after = (await t.api('GET', `/handovers/${draft._id}`, { as: 'bob' })).data;
    assert.deepEqual(after.tasks.map((x) => x._id), [s.task._id]);
    assert.equal(after.incidents[0].previousHandovers.length, 1);
  });

  test('running carry-forward repeatedly adds nothing', async () => {
    const { carryForward } = await import('../services/carryForwardService.js');
    await t.api('POST', '/handovers', { as: 'bob', body: shift(t, 'Next', 'alice') });
    const draft = await listOf('bob');
    const doc = { _id: new mongoose.Types.ObjectId(draft._id), shiftName: draft.shiftName };
    const user = t.users.bob.user._id;
    assert.deepEqual(await carryForward(doc, user), { incidents: 0, tasks: 0 });
    assert.equal((await t.api('GET', '/incidents', { as: 'bob' })).meta.total, 1);
  });

  test('two drafts racing to link one item: one wins', async () => {
    await t.reset();
    for (const name of ['alice', 'bob']) await t.register(name);
    const item = (await t.api('POST', '/incidents', { as: 'alice', body: incidentBody('Free item') })).data;
    const drafts = {};
    for (const [as, other] of [['alice', 'bob'], ['bob', 'alice']]) {
      drafts[as] = (await t.api('POST', '/handovers', { as, body: shift(t, 'Draft', other) })).data;
    }
    const results = await Promise.all(
      ['alice', 'bob'].map((as) => t.api('PATCH', `/incidents/${item._id}`, { as, body: { handoverId: drafts[as]._id } }))
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    const lists = [await listOf('alice'), await listOf('bob')];
    assert.equal(lists.filter((d) => d.incidents.includes(item._id)).length, 1);
  });

  test("an item cannot be attached to another engineer's draft", async () => {
    const mine = (await t.api('POST', '/handovers', { as: 'bob', body: shift(t, 'Bob', 'alice') })).data;
    const res = await t.api('POST', '/tasks', { as: 'carol', body: taskBody('Sneaky', { handoverId: mine._id }) });
    assert.equal(res.status, 400);
  });

  test('a failed edit leaves the draft exactly as it was', async () => {
    const free = (await t.api('POST', '/incidents', { as: 'bob', body: incidentBody('Free one') })).data;
    const draft = (await t.api('POST', '/handovers', { as: 'bob', body: shift(t, 'Bob', 'alice') })).data;
    const res = await t.api('PUT', `/handovers/${draft._id}`, {
      as: 'bob',
      body: shift(t, 'Renamed', 'alice', { incidents: [free._id, '000000000000000000000000'] }),
    });
    assert.equal(res.status, 409);
    const now = await listOf('bob');
    assert.equal(now.shiftName, 'Bob');
    assert.ok(!now.incidents.includes(free._id));
  });

  test('unticking releases a new item but never a carried one', async () => {
    const free = (await t.api('POST', '/incidents', { as: 'bob', body: incidentBody('Free one') })).data;
    const draft = (await t.api('POST', '/handovers', { as: 'bob', body: shift(t, 'Bob', 'alice', { incidents: [free._id] }) })).data;
    const res = await t.api('PUT', `/handovers/${draft._id}`, { as: 'bob', body: shift(t, 'Bob', 'alice', { incidents: [], tasks: [] }) });
    assert.deepEqual(res.data.incidents, [s.incident._id]);
    assert.deepEqual(res.data.tasks, [s.task._id]);
  });

  test('submit twice and edit during submit', async () => {
    const draft = (await t.api('POST', '/handovers', { as: 'bob', body: shift(t, 'Bob', 'alice') })).data;
    const results = await Promise.all([
      t.api('PATCH', `/handovers/${draft._id}/submit`, { as: 'bob' }),
      t.api('PATCH', `/handovers/${draft._id}/submit`, { as: 'bob' }),
      t.api('PUT', `/handovers/${draft._id}`, { as: 'bob', body: shift(t, 'Too late', 'alice') }),
    ]);
    const [first, second, edit] = results.map((r) => r.status);
    assert.deepEqual([first, second].sort(), [200, 409], 'exactly one submit wins');
    // The three requests race. The edit may land before the submit (200) or after it (409),
    // but the final name must match, and it can never change once submitted.
    assert.ok(edit === 200 || edit === 409);
    const saved = (await t.api('GET', `/handovers/${draft._id}`, { as: 'bob' })).data;
    assert.equal(saved.status, 'submitted');
    assert.equal(saved.shiftName, edit === 200 ? 'Too late' : 'Bob');
    const late = await t.api('PUT', `/handovers/${draft._id}`, { as: 'bob', body: shift(t, 'After submit', 'alice') });
    assert.equal(late.status, 409);
  });

  test('two replies sent together are both kept', async () => {
    await Promise.all(['one reply', 'two reply'].map((comment) =>
      t.api('POST', `/handovers/${s.old._id}/comments`, { as: 'alice', body: { comment } })));
    assert.equal((await t.api('GET', `/handovers/${s.old._id}`, { as: 'alice' })).data.comments.length, 2);
  });
});

describe('security', () => {
  before(async () => { await t.reset(); await t.register('dana'); });

  test('sends security headers', async () => {
    const res = await fetch(`${t.base}/api/health`);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(res.headers.get('content-security-policy'));
    assert.equal(res.headers.get('x-powered-by'), null);
  });

  test('rejects tampered and expired tokens', async () => {
    const { default: jwt } = await import('jsonwebtoken');
    const call = (token) => fetch(`${t.base}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal((await call(`${t.users.dana.token}x`)).status, 401);
    const expired = jwt.sign({ sub: t.users.dana.user._id, v: 0, exp: 1 }, process.env.JWT_SECRET);
    assert.equal((await call(expired)).status, 401);
  });

  test('changing the password signs out old tokens', async () => {
    const old = t.users.dana.token;
    const res = await t.api('PATCH', '/auth/password', { as: 'dana', body: { currentPassword: 'Passw0rd!', newPassword: 'NewPassw0rd!' } });
    assert.equal(res.status, 200);
    assert.equal((await fetch(`${t.base}/api/auth/me`, { headers: { Authorization: `Bearer ${old}` } })).status, 401);
    t.users.dana = res.data;
    assert.equal((await t.api('GET', '/auth/me', { as: 'dana' })).status, 200);
  });

  test('empty updates and wrong current password are rejected', async () => {
    const item = (await t.api('POST', '/tasks', { as: 'dana', body: taskBody('Something') })).data;
    assert.equal((await t.api('PATCH', `/tasks/${item._id}`, { as: 'dana', body: {} })).status, 400);
    assert.equal((await t.api('PATCH', '/auth/me', { as: 'dana', body: {} })).status, 400);
    const res = await t.api('PATCH', '/auth/password', { as: 'dana', body: { currentPassword: 'nope', newPassword: 'Whatever123' } });
    assert.equal(res.status, 400);
  });

  test('limits repeated failed logins', async () => {
    let last;
    for (let i = 0; i < 12; i++) {
      last = await t.api('POST', '/auth/login', { body: { email: 'dana@test.dev', password: 'wrong-pass' } });
    }
    assert.equal(last.status, 429);
  });
});

describe('dashboard dates', () => {
  test('counts whole local days, including the first moment of the range', async () => {
    await t.reset();
    await t.register('erin');
    const { dayKeys, startOfDay } = await import('../utils/time.js');
    const zone = 'Asia/Kolkata';
    const first = startOfDay(dayKeys(7, zone)[0], zone);
    assert.equal(first.toISOString().slice(11, 16), '18:30', 'midnight IST');

    const insert = (createdAt, severity) => mongoose.connection.collection('incidents').insertOne({
      ...t.tenant, title: 'x', severity, status: 'Open', createdAt, previousHandovers: [], currentHandover: null,
    });
    await insert(first, 'High');
    await insert(new Date(first.getTime() - 1000), 'Low'); // one second before the range

    const { data } = await t.api('GET', `/dashboard/stats?days=7&tz=${zone}`, { as: 'erin' });
    assert.equal(data.overview.total, 1);
    assert.equal(data.kpis.openIncidents, 2, 'the "right now" figure ignores the range');
    assert.equal(data.trend[0].created, 1);
    assert.equal(data.trend.reduce((n, d) => n + d.created, 0), data.overview.total);
    assert.deepEqual(data.backlog.at(-1), { date: data.backlog.at(-1).date, critical: 0, high: 1, other: 1 });
  });

  test('filters, search and pagination', async () => {
    await t.api('POST', '/incidents', { as: 'erin', body: incidentBody('Alpha outage', { severity: 'Critical' }) });
    await t.api('POST', '/incidents', { as: 'erin', body: incidentBody('Beta outage') });
    assert.equal((await t.api('GET', '/incidents?severity=Critical', { as: 'erin' })).meta.total, 1);
    assert.equal((await t.api('GET', '/incidents?search=beta', { as: 'erin' })).meta.total, 1);
    const page = await t.api('GET', '/incidents?limit=1&page=2', { as: 'erin' });
    assert.equal(page.data.length, 1);
    assert.equal(page.meta.page, 2);
    await t.api('POST', '/tasks', { as: 'erin', body: taskBody('Late', { dueDate: hours(-5) }) });
    await t.api('POST', '/tasks', { as: 'erin', body: taskBody('Later', { dueDate: hours(5) }) });
    assert.equal((await t.api('GET', '/tasks?overdue=true', { as: 'erin' })).meta.total, 1);
  });
});
