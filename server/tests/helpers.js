/** Start the real app against a throw-away database. */
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'test-only-secret-not-used-anywhere-else';
process.env.REGISTER_LIMIT = '1000';
process.env.INVITE_LIMIT = '1000';

export const hours = (n) => new Date(Date.now() + n * 3600_000).toISOString();
export const shift = (t, name, incoming, extra = {}) => ({
  shiftName: name,
  startTime: hours(-8),
  endTime: hours(0),
  incomingEngineer: t.users[incoming].user._id,
  summary: 'Summary of the shift',
  ...extra,
});
// The first registered user owns sample items, so they can pass the No-Drop Gate.
let owner = null;
export const incidentBody = (title, extra) => ({
  title, description: 'd', serviceName: 'api', severity: 'High',
  progressNotes: 'Looked at the logs', nextAction: 'Keep watching', assignedTo: owner, ...extra,
});
export const taskBody = (title, extra) => ({
  title, description: 'Do the thing', priority: 'High', dueDate: hours(-1),
  nextAction: 'Run it', assignedTo: owner, ...extra,
});

export async function startTestApp(name) {
  const server = process.env.TEST_MONGO_SERVER || 'mongodb://127.0.0.1:27017';
  if (!name.endsWith('_test')) throw new Error('Test database name must end in _test');
  const { default: app } = await import('../app.js');
  const { connectDb } = await import('../config/db.js');
  const url = new URL(server);
  url.pathname = `/opshandoff_${name}`;
  await connectDb(url.toString());

  const listener = app.listen(0);
  const t = { users: {}, base: `http://127.0.0.1:${listener.address().port}` };

  t.api = async (method, path, { as, body } = {}) => {
    const response = await fetch(`${t.base}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(as && { Authorization: `Bearer ${t.users[as].token}` }) },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, ...(await response.json()) };
  };
  t.register = async (user) => {
    const res = await t.api('POST', '/auth/register', { body: { name: user, email: `${user}@test.dev`, password: 'Passw0rd!' } });
    t.users[user] = res.data;
    await t.join(res.data.user._id);
    return res;
  };
  // Put an account into the shared test company as an engineer.
  t.join = async (userId) => {
    owner ??= userId;
    const db = mongoose.connection;
    if (!t.tenant) {
      const companyId = new mongoose.Types.ObjectId();
      const departmentId = new mongoose.Types.ObjectId();
      await db.collection('companies').insertOne({ _id: companyId, name: 'Test Co', normalizedName: 'test co', joinCode: 'TESTCODE', status: 'active' });
      await db.collection('departments').insertOne({ _id: departmentId, companyId, name: 'DevOps', normalizedName: 'devops', status: 'active' });
      t.tenant = { companyId, departmentId };
    }
    await db.collection('memberships').insertOne({
      userId: new mongoose.Types.ObjectId(userId), companyId: t.tenant.companyId,
      role: 'Engineer', departmentIds: [t.tenant.departmentId], status: 'active',
    });
  };
  // Empty the collections but keep the indexes.
  t.reset = () => {
    owner = null;
    t.tenant = null;
    return Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
  };
  t.stop = async () => {
    listener.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  };
  await t.reset();
  return t;
}
