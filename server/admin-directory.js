import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { AppError } from '../shared/model.js';

// The directory caches only fields returned by verified Auth sessions. Never take
// a plan, owner email or directory identifier from an editable profile.
export async function rememberAccount(db, user) {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.DEVORBIT_ADMIN_EMAIL) return;
  const { plan, ai_monthly_credits, plan_expires_at, provider } = user.app_metadata ?? {};
  const record = {
    email: user.email,
    created_at: user.created_at,
    last_sign_in_at: user.last_sign_in_at,
    email_confirmed_at: user.email_confirmed_at,
    updated_at: user.updated_at,
    app_metadata: { plan, ai_monthly_credits, plan_expires_at, provider },
  };
  await db.collection('admin_accounts').updateOne({ _id: user.id }, { $set: { record } }, { upsert: true });
}

function applyAccess(user, account) {
  if (!account?.access) return user;
  return { ...user, updated_at: account.revision, app_metadata: { ...user.app_metadata, ...account.access } };
}

export async function learnerAccess(db, user) {
  if (!user) return user;
  const account = await db
    .collection('admin_accounts')
    .findOne({ _id: user.id }, { projection: { access: 1, revision: 1 } });
  return applyAccess(user, account);
}

export function accountDirectory(db) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const auth =
    key &&
    createClient(process.env.SUPABASE_URL, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).auth.admin;
  const accounts = db.collection('admin_accounts');
  const projection = { _id: 1 };
  // Group by verified account ID before pagination. Do not fetch private workspace data.
  const sources = [
    { $project: projection },
    ...['profiles', 'admin_accounts'].map((coll) => ({
      $unionWith: { coll, pipeline: [{ $project: projection }] },
    })),
    {
      $match: {
        _id: { $regex: '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' },
      },
    },
    { $group: { _id: '$_id' } },
  ];
  async function enrich(users) {
    const query = { _id: { $in: users.map((u) => u.id) } };
    const [entries, profiles] = await Promise.all([
      accounts.find(query).toArray(),
      db
        .collection('profiles')
        .find(query, { projection: { displayName: 1, handle: 1 } })
        .toArray(),
    ]);
    const byId = new Map(entries.map((e) => [e._id, e]));
    const names = new Map(profiles.map((p) => [p._id, p.displayName || p.handle]));
    return users.map((u) => {
      const entry = byId.get(u.id);
      const identity = auth
        ? u
        : {
            ...entry?.record,
            id: u.id,
            workspaceOnly: !entry?.record,
            updated_at: entry?.record?.updated_at || 'workspace',
          };
      return applyAccess({ ...identity, canSuspend: !!auth, profileName: names.get(u.id) }, entry);
    });
  }
  return {
    async listUsers({ page, perPage }) {
      if (auth) {
        const result = await auth.listUsers({ page, perPage });
        if (!result.error) result.data.users = await enrich(result.data.users);
        return result;
      }
      const rows = await db
        .collection('workspaces')
        .aggregate([
          ...sources,
          { $sort: { _id: 1 } },
          { $skip: (page - 1) * perPage },
          { $limit: perPage + 1 },
        ])
        .toArray();
      const users = await enrich(rows.slice(0, perPage).map((r) => ({ id: r._id })));
      return { data: { users, hasNext: rows.length > perPage } };
    },
    async getUserById(id) {
      if (auth) {
        const result = await auth.getUserById(id);
        if (!result.error && result.data.user) [result.data.user] = await enrich([result.data.user]);
        return result;
      }
      const found = await Promise.all(
        ['workspaces', 'profiles', 'admin_accounts'].map((coll) =>
          db.collection(coll).findOne({ _id: id }, { projection }),
        ),
      );
      if (!found.some(Boolean)) return { data: { user: null } };
      const [user] = await enrich([{ id }]);
      return { data: { user } };
    },
    async updateUserById(id, change, expected) {
      if (change.ban_duration) {
        if (!auth) throw new AppError(503, 'Supabase admin access is required to suspend accounts.');
        return auth.updateUserById(id, change);
      }
      // Keep earlier workspace grants effective if full Auth administration is enabled later.
      const prior = await accounts.findOne({ _id: id }, { projection: { revision: 1 } });
      if (auth && !prior?.revision) return auth.updateUserById(id, change);
      const revision = prior?.revision;
      if (revision && revision !== expected) return { error: true };
      try {
        const result = await accounts.updateOne(
          { _id: id, revision: revision || { $exists: false } },
          { $set: { access: change.app_metadata, revision: randomUUID() } },
          { upsert: !prior },
        );
        return { error: !(result.matchedCount || result.upsertedCount) };
      } catch (error) {
        if (error.code === 11000) return { error: true };
        throw error;
      }
    },
  };
}
