/** Company and department isolation, roles, invitations, join requests and the No-Drop Gate. */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import mongoose from 'mongoose';
import { hours, startTestApp } from './helpers.js';

let t;
const A = {}; // Alpha records
const B = {}; // Beta records
const PASSWORD = 'Passw0rd!';
const api = (...args) => t.api(...args);
const id = (who) => t.users[who].user._id;

const account = async (name, path = '/auth/register', extra = {}) => {
  const res = await api('POST', path, { body: { name, email: `${name}@test.dev`, password: PASSWORD, ...extra } });
  assert.equal(res.status, 201, `${name}: ${res.message}`);
  t.users[name] = res.data;
  return res.data;
};
const company = (name, companyName) => account(name, '/auth/register-company', {
  confirmPassword: PASSWORD, companyName, industry: 'Software', companySize: '11-50', country: 'India', firstDepartment: 'DevOps',
});
/** Invite, create the account and accept: the real onboarding path. */
const onboard = async (admin, name, role, departmentId) => {
  const invite = await api('POST', '/invitations', { as: admin, body: { email: `${name}@test.dev`, role, departmentId } });
  assert.equal(invite.status, 201, invite.message);
  await account(name);
  const done = await api('POST', '/invitations/accept', { as: name, body: { token: invite.data.token } });
  assert.equal(done.status, 200, done.message);
  return invite.data.token;
};
const incident = (extra) => ({ title: 'Payment latency', description: 'p99 above 4s', serviceName: 'payments', severity: 'Critical', progressNotes: 'Pool exhausted', nextAction: 'Raise pool size', ...extra });
const task = (extra) => ({ title: 'Renew certificate', description: 'Use the runbook', priority: 'High', dueDate: hours(5), nextAction: 'Run renewal', ...extra });
const handover = (incoming, extra) => ({ shiftName: 'Night shift', startTime: hours(-8), endTime: hours(0), incomingEngineer: id(incoming), summary: 'Watch payments', ...extra });
const count = (name) => mongoose.connection.collection(name).countDocuments();

before(async () => {
  t = await startTestApp('tenancy_test');
  await company('alphaadmin', 'Alpha');
  await company('betaadmin', 'Beta');
  A.company = t.users.alphaadmin.user.memberships[0].companyId;
  B.company = t.users.betaadmin.user.memberships[0].companyId;
  A.dept = t.users.alphaadmin.user.memberships[0].departments[0]._id;
  B.dept = t.users.betaadmin.user.memberships[0].departments[0]._id;
  A.platform = (await api('POST', '/departments', { as: 'alphaadmin', body: { name: 'Platform' } })).data._id;
  await onboard('alphaadmin', 'manager', 'Department Manager', A.platform);
  await onboard('alphaadmin', 'engineer', 'Engineer', A.dept);
  await onboard('alphaadmin', 'second', 'Engineer', A.dept);
  await onboard('alphaadmin', 'viewer', 'Viewer', A.dept);
  await onboard('betaadmin', 'betaengineer', 'Engineer', B.dept);

  B.incident = (await api('POST', '/incidents', { as: 'betaengineer', body: incident({ title: 'BETA SECRET outage', assignedTo: id('betaengineer') }) })).data;
  B.task = (await api('POST', '/tasks', { as: 'betaengineer', body: task({ title: 'BETA SECRET task', assignedTo: id('betaengineer') }) })).data;
  B.handover = (await api('POST', '/handovers', { as: 'betaengineer', body: handover('betaadmin', { incidents: [B.incident._id], tasks: [B.task._id] }) })).data;
  assert.equal((await api('PATCH', `/handovers/${B.handover._id}/submit`, { as: 'betaengineer' })).status, 200);
});
after(async () => { await t.stop(); });

describe('company registration', () => {
  test('creates the company and makes the creator its admin', () => {
    assert.equal(t.users.alphaadmin.user.memberships[0].role, 'Company Admin');
    assert.equal(t.users.alphaadmin.user.memberships[0].companyName, 'Alpha');
    assert.notEqual(A.company, B.company);
  });

  test('a failed registration leaves nothing behind', async () => {
    const before = [await count('users'), await count('companies'), await count('departments'), await count('memberships')];
    const res = await api('POST', '/auth/register-company', { body: {
      name: 'x y', email: 'dup@test.dev', password: PASSWORD, confirmPassword: PASSWORD,
      companyName: 'alpha', industry: 'Software', companySize: '1-10', country: 'India', firstDepartment: 'Ops',
    } });
    assert.equal(res.status, 409);
    assert.deepEqual([await count('users'), await count('companies'), await count('departments'), await count('memberships')], before);
  });

  test('responses never carry password hashes or token hashes', async () => {
    for (const path of ['/users', '/invitations', '/auth/me', '/join-requests']) {
      const text = JSON.stringify(await api('GET', path, { as: 'alphaadmin' }));
      assert.doesNotMatch(text, /\$2[aby]\$|tokenHash|tokenVersion|"password"/, path);
    }
  });
});

describe('company isolation', () => {
  test("Alpha cannot read Beta's records", async () => {
    for (const path of [`/incidents/${B.incident._id}`, `/tasks/${B.task._id}`, `/handovers/${B.handover._id}`, `/handovers/${B.handover._id}/readiness`]) {
      assert.equal((await api('GET', path, { as: 'alphaadmin' })).status, 404, path);
    }
  });

  test('Alpha cannot update or delete them', async () => {
    const as = 'alphaadmin';
    assert.equal((await api('PATCH', `/incidents/${B.incident._id}`, { as, body: { title: 'hijacked' } })).status, 404);
    assert.equal((await api('PATCH', `/tasks/${B.task._id}`, { as, body: { status: 'Completed' } })).status, 404);
    assert.equal((await api('DELETE', `/incidents/${B.incident._id}`, { as })).status, 404);
    assert.equal((await api('DELETE', `/tasks/${B.task._id}`, { as })).status, 404);
    for (const action of ['submit', 'acknowledge']) {
      assert.equal((await api('PATCH', `/handovers/${B.handover._id}/${action}`, { as })).status, 404, action);
    }
    assert.equal((await api('PATCH', `/handovers/${B.handover._id}/items/${B.incident._id}`, { as, body: { decision: 'accept' } })).status, 404);
    assert.equal((await api('POST', `/handovers/${B.handover._id}/comments`, { as, body: { comment: 'hello' } })).status, 404);
    assert.equal((await api('GET', `/incidents/${B.incident._id}`, { as: 'betaadmin' })).data.title, 'BETA SECRET outage');
  });

  test('lists, search, activity, users, departments, dashboard and readiness show no Beta data', async () => {
    const paths = ['/incidents?search=BETA', '/tasks?search=BETA', '/handovers', '/activities?limit=100', '/users', '/departments',
      '/dashboard/stats?days=90', '/readiness', '/invitations', `/incidents?departmentId=${B.dept}`, `/incidents?companyId=${B.company}`];
    for (const path of paths) {
      const res = await api('GET', path, { as: 'alphaadmin' });
      assert.equal(res.status, 200, path);
      assert.doesNotMatch(JSON.stringify(res), /BETA SECRET|betaengineer|betaadmin/, path);
    }
    const stats = (await api('GET', '/dashboard/stats', { as: 'alphaadmin' })).data;
    assert.equal(stats.kpis.openIncidents, 0);
    assert.equal(stats.totals.tasks, 0);
    assert.equal(stats.severity.reduce((n, s) => n + s.count, 0), 0);
  });

  test("a Beta incident cannot be linked to an Alpha handover, or a Beta user assigned", async () => {
    const bad = await api('POST', '/handovers', { as: 'engineer', body: handover('second', { incidents: [B.incident._id] }) });
    assert.equal(bad.status, 409);
    assert.equal((await api('GET', '/handovers?status=draft', { as: 'engineer' })).meta.total, 0, 'the draft was removed');
    const assigned = await api('POST', '/incidents', { as: 'engineer', body: incident({ assignedTo: id('betaengineer') }) });
    assert.equal(assigned.status, 400);
    const incoming = await api('POST', '/handovers', { as: 'engineer', body: handover('betaengineer') });
    assert.equal(incoming.status, 400);
    assert.match(incoming.message, /authorized workspace/);
    const other = await api('POST', '/incidents', { as: 'engineer', body: incident({ departmentId: B.dept }) });
    assert.equal(other.status, 403);
  });

  test('a companyId in the body is ignored', async () => {
    const res = await api('POST', '/tasks', { as: 'engineer', body: task({ companyId: B.company }) });
    assert.equal(res.status, 201);
    assert.equal(res.data.companyId, A.company);
    assert.equal((await api('DELETE', `/tasks/${res.data._id}`, { as: 'engineer' })).status, 200);
  });

  test('switching company is checked on the server', async () => {
    const get = (company, who = 'alphaadmin') => fetch(`${t.base}/api/workspace`, {
      headers: { Authorization: `Bearer ${t.users[who].token}`, 'X-Company-Id': company },
    });
    assert.equal((await get(B.company)).status, 403);
    assert.equal((await get('not-an-id')).status, 403);
    assert.equal((await get(A.company)).status, 200);
  });

  test('a second membership needs a choice, and the role stays per company', async () => {
    const invite = await api('POST', '/invitations', { as: 'betaadmin', body: { email: 'second@test.dev', role: 'Viewer', departmentId: B.dept } });
    assert.equal((await api('POST', '/invitations/accept', { as: 'second', body: { token: invite.data.token } })).status, 200);
    assert.equal((await api('GET', '/incidents', { as: 'second' })).status, 400);
    const call = (company, method = 'GET', body) => fetch(`${t.base}/api/incidents`, {
      method, body: body && JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t.users.second.token}`, 'X-Company-Id': company },
    });
    assert.equal((await call(B.company, 'POST', incident())).status, 403, 'viewer in Beta');
    assert.equal((await (await call(B.company)).json()).meta.total, 1);
    assert.equal((await (await call(A.company)).json()).meta.total, 0);
    await mongoose.connection.collection('memberships').deleteOne({ userId: new mongoose.Types.ObjectId(id('second')), companyId: new mongoose.Types.ObjectId(B.company) });
  });
});

describe('departments and roles', () => {
  let item;
  before(async () => {
    item = (await api('POST', '/incidents', { as: 'engineer', body: incident({ title: 'DEVOPS ONLY', assignedTo: id('engineer') }) })).data;
  });
  after(async () => { await api('DELETE', `/incidents/${item._id}`, { as: 'engineer' }); });

  test('a manager of another department sees and changes nothing', async () => {
    assert.equal((await api('GET', `/incidents/${item._id}`, { as: 'manager' })).status, 404);
    assert.equal((await api('PATCH', `/incidents/${item._id}`, { as: 'manager', body: { title: 'mine now' } })).status, 404);
    assert.equal((await api('GET', '/incidents', { as: 'manager' })).meta.total, 0);
    assert.doesNotMatch(JSON.stringify(await api('GET', '/activities', { as: 'manager' })), /DEVOPS ONLY/);
    assert.equal((await api('GET', `/incidents?departmentId=${A.dept}`, { as: 'manager' })).meta.total, 0);
  });

  test('the company admin sees every department', async () => {
    assert.equal((await api('GET', `/incidents/${item._id}`, { as: 'alphaadmin' })).status, 200);
  });

  test('a viewer reads but cannot write', async () => {
    assert.equal((await api('GET', `/incidents/${item._id}`, { as: 'viewer' })).status, 200);
    for (const [method, path, body] of [
      ['POST', '/incidents', incident()], ['PATCH', `/incidents/${item._id}`, { title: 'nope' }],
      ['DELETE', `/incidents/${item._id}`], ['POST', '/tasks', task()], ['POST', '/handovers', handover('engineer')],
    ]) {
      assert.equal((await api(method, path, { as: 'viewer', body })).status, 403, `${method} ${path}`);
    }
  });

  test('only admins change roles, never their own, and never in another company', async () => {
    const members = (await api('GET', '/users', { as: 'alphaadmin' })).data;
    const mine = (name) => members.find((m) => m.email === `${name}@test.dev`).membershipId;
    for (const as of ['engineer', 'manager', 'viewer']) {
      assert.equal((await api('PATCH', `/members/${mine(as)}`, { as, body: { role: 'Company Admin' } })).status, 403, as);
    }
    assert.equal((await api('PATCH', `/members/${mine('alphaadmin')}`, { as: 'alphaadmin', body: { role: 'Engineer' } })).status, 403);
    assert.equal((await api('PATCH', `/members/${mine('engineer')}`, { as: 'betaadmin', body: { role: 'Viewer' } })).status, 404);
    assert.equal((await api('PATCH', `/members/${mine('engineer')}`, { as: 'alphaadmin', body: { departmentIds: [B.dept] } })).status, 400);
    assert.equal((await api('PATCH', `/departments/${A.dept}`, { as: 'betaadmin', body: { name: 'Taken' } })).status, 404);
    assert.equal((await api('POST', '/departments', { as: 'manager', body: { name: 'Mine' } })).status, 403);
  });

  test('an occupation grants nothing', async () => {
    const res = await api('PATCH', '/auth/me', { as: 'viewer', body: { occupation: 'Engineering Manager' } });
    assert.equal(res.data.memberships[0].occupation, 'Engineering Manager');
    assert.equal(res.data.memberships[0].role, 'Viewer');
    assert.equal((await api('POST', '/tasks', { as: 'viewer', body: task() })).status, 403);
  });

  test('a deactivated member is shut out', async () => {
    const member = (await api('GET', '/users', { as: 'alphaadmin' })).data.find((m) => m.email === 'viewer@test.dev');
    await api('PATCH', `/members/${member.membershipId}`, { as: 'alphaadmin', body: { status: 'inactive' } });
    const res = await api('GET', '/incidents', { as: 'viewer' });
    assert.equal(res.status, 403);
    assert.equal(res.message, 'Your company membership is inactive');
    await api('PATCH', `/members/${member.membershipId}`, { as: 'alphaadmin', body: { status: 'active' } });
  });
});

describe('invitations', () => {
  const invite = (email, extra = {}, as = 'alphaadmin') =>
    api('POST', '/invitations', { as, body: { email, role: 'Engineer', departmentId: A.dept, ...extra } });
  const accept = (as, token) => api('POST', '/invitations/accept', { as, body: { token, role: 'Company Admin', companyId: B.company } });
  before(async () => { await account('guest'); await account('stranger'); });

  test('stores a hash, never the token', async () => {
    const { data } = await invite('guest@test.dev');
    const stored = await mongoose.connection.collection('invitations').findOne({ invitedEmail: 'guest@test.dev' });
    assert.doesNotMatch(JSON.stringify(stored), new RegExp(data.token));
    assert.equal(stored.tokenHash.length, 64);
    A.token = data.token;
    A.invitation = data._id;
  });

  test('refuses a duplicate, another email and a tampered role or company', async () => {
    assert.equal((await invite('guest@test.dev')).status, 409);
    assert.equal((await accept('stranger', A.token)).status, 403);
    const ok = await accept('guest', A.token);
    assert.equal(ok.status, 200);
    assert.equal(ok.data.memberships.length, 1);
    assert.equal(ok.data.memberships[0].companyId, A.company);
    assert.equal(ok.data.memberships[0].role, 'Engineer');
  });

  test('works once only', async () => {
    const res = await accept('guest', A.token);
    assert.equal(res.status, 410);
    assert.equal(res.message, 'This invitation has already been used');
  });

  test('rejects expired, revoked and unknown tokens', async () => {
    const expired = (await invite('stranger@test.dev')).data;
    await mongoose.connection.collection('invitations').updateOne({ _id: new mongoose.Types.ObjectId(expired._id) }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await accept('stranger', expired.token)).message, 'This invitation has expired');
    const revoked = (await invite('stranger@test.dev')).data;
    assert.equal((await api('PATCH', `/invitations/${revoked._id}/revoke`, { as: 'betaadmin' })).status, 404);
    await api('PATCH', `/invitations/${revoked._id}/revoke`, { as: 'alphaadmin' });
    assert.equal((await accept('stranger', revoked.token)).status, 410);
    assert.equal((await accept('stranger', 'x'.repeat(43))).status, 404);
  });

  test('only authorised people can invite, within their limits', async () => {
    assert.equal((await invite('a@test.dev', {}, 'engineer')).status, 403);
    assert.equal((await invite('a@test.dev', {}, 'viewer')).status, 403);
    assert.equal((await invite('a@test.dev', {}, 'manager')).status, 403, 'not their department');
    assert.equal((await invite('a@test.dev', { departmentId: A.platform, role: 'Company Admin' }, 'manager')).status, 403);
    assert.equal((await invite('a@test.dev', { departmentId: A.platform }, 'manager')).status, 201);
    assert.equal((await invite('b@test.dev', {}, 'betaadmin')).status, 403, "Alpha's department");
  });
});

describe('join requests', () => {
  let code;
  before(async () => {
    code = (await api('GET', '/workspace', { as: 'alphaadmin' })).data.company.joinCode;
    await account('applicant');
  });

  test('gives no access until approved, with no duplicate pending request', async () => {
    assert.equal((await api('POST', '/join-requests', { as: 'applicant', body: { code: 'NOPE1234' } })).status, 404);
    assert.equal((await api('POST', '/join-requests', { as: 'applicant', body: { code, departmentId: A.dept } })).status, 201);
    const again = await api('POST', '/join-requests', { as: 'applicant', body: { code } });
    assert.equal(again.message, 'Your join request is awaiting approval');
    assert.equal((await api('GET', '/incidents', { as: 'applicant' })).status, 403);
  });

  test('only an admin of that company can approve, once', async () => {
    const [request] = (await api('GET', '/join-requests', { as: 'alphaadmin' })).data;
    const approve = (as) => api('PATCH', `/join-requests/${request._id}`, { as, body: { decision: 'approve', role: 'Engineer' } });
    assert.equal((await approve('betaadmin')).status, 404);
    assert.equal((await approve('engineer')).status, 403);
    assert.equal((await approve('alphaadmin')).status, 200);
    assert.equal((await approve('alphaadmin')).status, 409);
    assert.equal((await api('GET', '/incidents', { as: 'applicant' })).status, 200);
  });

  test('can be cancelled by its owner or rejected', async () => {
    await account('other');
    await api('POST', '/join-requests', { as: 'other', body: { code } });
    const [mine] = (await api('GET', '/join-requests/mine', { as: 'other' })).data;
    assert.equal((await api('PATCH', `/join-requests/${mine._id}/cancel`, { as: 'engineer' })).status, 404);
    assert.equal((await api('PATCH', `/join-requests/${mine._id}/cancel`, { as: 'other' })).status, 200);
    await api('POST', '/join-requests', { as: 'other', body: { code } });
    const pending = (await api('GET', '/join-requests', { as: 'alphaadmin' })).data.find((r) => r.status === 'Pending');
    await api('PATCH', `/join-requests/${pending._id}`, { as: 'alphaadmin', body: { decision: 'reject', rejectionReason: 'Wrong team' } });
    assert.equal((await api('GET', '/join-requests/mine', { as: 'other' })).data[0].status, 'Rejected');
    assert.equal((await api('GET', '/incidents', { as: 'other' })).status, 403);
  });
});

describe('No-Drop Handover Gate', () => {
  let inc, tsk, draft;
  const readiness = async () => (await api('GET', `/handovers/${draft._id}/readiness`, { as: 'engineer' })).data;
  const submit = () => api('PATCH', `/handovers/${draft._id}/submit`, { as: 'engineer' });
  const answer = (itemId, body, as = 'second') => api('PATCH', `/handovers/${draft._id}/items/${itemId}`, { as, body });

  before(async () => {
    inc = (await api('POST', '/incidents', { as: 'engineer', body: incident({ nextAction: '', progressNotes: '' }) })).data;
    tsk = (await api('POST', '/tasks', { as: 'engineer', body: task({ description: '', nextAction: '' }) })).data;
    draft = (await api('POST', '/handovers', { as: 'engineer', body: handover('second', { incidents: [inc._id], tasks: [tsk._id] }) })).data;
  });

  test('blocks and names each missing field, with the documented score', async () => {
    const report = await readiness();
    assert.equal(report.ready, false);
    const missing = report.blockers.map((b) => `${b.kind}:${b.field}`).sort();
    assert.deepEqual(missing, ['incident:assignedTo', 'incident:nextAction', 'incident:progressNotes', 'task:assignedTo', 'task:description', 'task:nextAction']);
    // information 10 of 12 checks, ownership 0, next action 0, incoming 1: 33.3 + 0 + 0 + 10
    assert.equal(report.score, 43);
    const res = await submit();
    assert.equal(res.status, 400);
    assert.match(res.message, /^Handover submission blocked/);
    assert.equal(res.details.readiness.blockers.length, 6);
    assert.equal((await api('GET', `/handovers/${draft._id}`, { as: 'engineer' })).data.status, 'draft');
  });

  test('a viewer or outsider cannot own the work or receive it', async () => {
    for (const who of ['viewer', 'manager', 'betaengineer']) {
      assert.equal((await api('PATCH', `/incidents/${inc._id}`, { as: 'engineer', body: { assignedTo: id(who) } })).status, 400, who);
      const res = await api('PUT', `/handovers/${draft._id}`, { as: 'engineer', body: handover(who) });
      assert.equal(res.status, 400, who);
    }
  });

  test('warns about urgent work left out of the handover', async () => {
    const loose = (await api('POST', '/incidents', { as: 'engineer', body: incident({ title: 'Left out' }) })).data;
    assert.match((await readiness()).warnings.map((w) => w.message).join(), /not in any handover/);
    await api('DELETE', `/incidents/${loose._id}`, { as: 'engineer' });
  });

  test('submits once everything is filled in, even if pressed twice', async () => {
    await api('PATCH', `/incidents/${inc._id}`, { as: 'engineer', body: { assignedTo: id('engineer'), nextAction: 'Raise pool', progressNotes: 'Pool full' } });
    await api('PATCH', `/tasks/${tsk._id}`, { as: 'engineer', body: { assignedTo: id('second'), nextAction: 'Run it', description: 'Runbook 4' } });
    assert.equal((await readiness()).score, 100);
    const results = await Promise.all([submit(), submit()]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    const done = results.find((r) => r.status === 200).data;
    assert.equal(done.readinessAtSubmit, 100);
    assert.deepEqual(done.itemStates.map((s) => s.status), ['Pending Acceptance', 'Pending Acceptance']);
  });

  test('only the incoming engineer can answer, and questions need a reason', async () => {
    for (const as of ['engineer', 'alphaadmin']) {
      assert.equal((await answer(inc._id, { decision: 'accept' }, as)).status, 403, as);
      assert.equal((await api('PATCH', `/handovers/${draft._id}/acknowledge`, { as })).status, 403, as);
    }
    assert.equal((await answer(inc._id, { decision: 'clarify' })).status, 400);
    const asked = await answer(inc._id, { decision: 'clarify', reason: 'Which pool?' });
    assert.equal(asked.data.itemStates.find((s) => s.itemId === inc._id).status, 'Clarification Requested');
    assert.equal(asked.data.acknowledgementStatus, 'Pending', 'separate from the handover');
    assert.equal((await api('PATCH', `/handovers/${draft._id}/acknowledge`, { as: 'second' })).status, 409);
    const stats = (await api('GET', '/dashboard/stats', { as: 'engineer' })).data.gate;
    assert.equal(stats.clarificationRequests, 1);
    assert.equal(stats.pendingAcceptance, 1);
  });

  test('the outgoing engineer replies, then items are accepted once', async () => {
    assert.equal((await api('POST', `/handovers/${draft._id}/comments`, { as: 'engineer', body: { comment: 'The primary pool' } })).status, 201);
    await answer(inc._id, { decision: 'accept' });
    const again = await answer(inc._id, { decision: 'accept' });
    assert.equal(again.status, 200);
    assert.equal(again.data.history.filter((h) => h.action.startsWith('Accepted')).length, 1);
    assert.equal((await answer(new mongoose.Types.ObjectId().toString(), { decision: 'accept' })).status, 404);
    assert.equal((await answer(B.incident._id, { decision: 'accept' })).status, 404);
    const ack = await api('PATCH', `/handovers/${draft._id}/acknowledge`, { as: 'second' });
    assert.equal(ack.data.acknowledgementStatus, 'Acknowledged');
    assert.ok(ack.data.itemStates.every((s) => s.status === 'Accepted'));
    assert.deepEqual(ack.data.history.map((h) => h.action.split(' "')[0]), ['Submitted', 'Asked about', 'Replied', 'Accepted', 'Acknowledged']);
  });

  test('carries the same records forward, only inside the department and company', async () => {
    const elsewhere = await api('POST', '/handovers', { as: 'manager', body: handover('alphaadmin') });
    assert.deepEqual(elsewhere.meta.carried, { incidents: 0, tasks: 0 });
    const next = await api('POST', '/handovers', { as: 'second', body: handover('engineer') });
    assert.deepEqual(next.meta.carried, { incidents: 1, tasks: 1 });
    assert.deepEqual(next.data.incidents, [inc._id]);
    assert.deepEqual(next.data.tasks, [tsk._id]);
    assert.equal((await api('GET', '/incidents', { as: 'second' })).meta.total, 1, 'no copies');
    const beta = (await api('GET', `/incidents/${B.incident._id}`, { as: 'betaadmin' })).data;
    assert.equal(beta.currentHandover._id, B.handover._id);
  });
});
