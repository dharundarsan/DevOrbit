import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import { adminRouter, isAdmin, account } from '../server/admin.js';

test('admin API enforces allowlist, limits, monthly accounting and manual access', async (t) => {
  const previous = { ...process.env };
  const actor = randomUUID(),
    id = randomUUID();
  process.env.DEVORBIT_ADMIN_EMAIL = 'owner@example.com';
  delete process.env.DEVORBIT_ADMIN_ID;
  t.after(() => {
    for (const key of ['DEVORBIT_ADMIN_EMAIL', 'DEVORBIT_ADMIN_ID']) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
  const owner = { id: actor, email: 'Owner@example.com', email_confirmed_at: new Date().toISOString() };
  assert.ok(isAdmin(owner));
  assert.ok(!isAdmin({ ...owner, email_confirmed_at: null }));
  assert.ok(!isAdmin({ ...owner, email: 'other@example.com', user_metadata: { email: owner.email } }));
  assert.ok(!isAdmin({ ...owner, banned_until: new Date(Date.now() + 60000).toISOString() }));
  process.env.DEVORBIT_ADMIN_ID = actor;
  assert.ok(!isAdmin({ ...owner, id }));
  const month = new Date().toISOString().slice(0, 7);
  const user = {
    id,
    email: 'learner@example.com',
    updated_at: 'v1',
    app_metadata: { plan: 'pro', secret: 'private' },
    user_metadata: { admin: true },
  };
  const row = { _id: id + ':' + month, total: 100, remaining: 65, used: 35, adjustments: [] };
  const cursor = (values) => ({
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    toArray: async () => values,
  });
  let reads = 0,
    updates = [],
    logs = [];
  const store = async () => ({
    collection: (name) =>
      name === 'article_ai_credits'
        ? {
            find: () => cursor([row]),
            aggregate: () => cursor([...row.adjustments]),
            findOne: async () => row,
            async updateOne(query, op) {
              if (op.$setOnInsert) return;
              assert.equal(query._id, row._id);
              if (
                query.remaining !== row.remaining ||
                row.adjustments.some((a) => a.id === query['adjustments.id'].$ne)
              )
                return { modifiedCount: 0 };
              row.total += op.$inc.total;
              row.remaining += op.$inc.remaining;
              row.adjustments.push(op.$push.adjustments);
              return { modifiedCount: 1 };
            },
          }
        : {
            find: () => cursor(logs),
            insertOne: async (e) => logs.push(e),
            updateOne: async (_, op) => Object.assign(logs.at(-1), op.$set),
          },
  });
  const app = express();
  app.use(
    express.json(),
    adminRouter({
      verify: async (req) => req.get('test-user') === actor ? owner : user,
      store,
      directory: () => {
        reads++;
        return {
          listUsers: async () => ({ data: { users: [user] } }),
          getUserById: async () => ({ data: { user } }),
          updateUserById: async (_, patch) => {
            updates.push(patch);
            return {};
          },
        };
      },
    }),
  );
  app.use((err, req, res, next) => res.status(err.status || 500).json({ message: err.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  t.after(() => server.close());
  const call = (body, who = actor) =>
    fetch('http://127.0.0.1:' + server.address().port, {
      method: body ? 'POST' : 'GET',
      headers: { 'test-user': who, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  const cmd = {
    id,
    kind: 'credits',
    requestId: randomUUID(),
    period: month,
    before: 65,
    delta: 50,
    reason: 'Service compensation',
  };
  assert.equal((await call(null, id)).status, 403);
  assert.equal((await call(cmd, id)).status, 403);
  assert.equal(reads, 0);
  assert.equal((await call({ ...cmd, actor })).status, 400);
  assert.equal((await call({ ...cmd, delta: -66 })).status, 409);
  assert.equal((await call({ ...cmd, period: '2020-01' })).status, 409);
  assert.equal((await call(cmd)).status, 200);
  assert.equal(row.total, row.used + row.remaining);
  assert.equal(row.remaining, 115);
  assert.equal((await call({ ...cmd, before: 115 })).status, 409);
  assert.equal((await call({ ...cmd, requestId: randomUUID() })).status, 409);
  assert.equal(row.adjustments.length, 1);
  const snapshot = await (await call()).json();
  assert.equal(snapshot.users[0].remaining, 115);
  assert.equal(snapshot.events[0].actor, actor);
  assert.ok(!JSON.stringify(snapshot).includes('private'));
  const change = {
    id,
    kind: 'access',
    requestId: randomUUID(),
    reason: 'Support',
    updated: 'v1',
    plan: 'Free',
    expires: null,
    allowance: 100,
  };
  assert.equal((await call({ ...change, updated: 'stale' })).status, 409);
  assert.equal((await call(change)).status, 200);
  assert.equal(updates[0].app_metadata.plan, 'free');
  assert.equal(logs[0].status, 'Applied');
  assert.equal(logs[0].actor, actor);
  user.app_metadata.plan = 'free';
  assert.equal((await call({ ...cmd, before: 115, requestId: randomUUID() })).status, 409);
  assert.equal((await call({ ...change, plan: 'Pro', requestId: randomUUID() })).status, 200);
  const upgraded = { ...user, ...updates.at(-1) };
  assert.equal(account(upgraded, row, new Date()).plan, 'Pro');
  upgraded.app_metadata.plan_expires_at = '2020-01-01T00:00:00Z';
  assert.equal(account(upgraded, row, new Date()).plan, 'Free');
});
