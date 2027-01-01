import express from 'express';
import { accountDirectory } from './admin-directory.js';
import { adminAnalytics } from './admin-analytics.js';
import { z } from 'zod';
import { AppError, validate } from '../shared/model.js';
import { identity } from './auth.js';
import { database } from './store.js';
import { creditAllowance, creditPeriod, hasProAccess, readAICredits } from './article-ai.js';

// Only accept the verified Auth identity. Profile and user_metadata are editable.
export function isAdmin(user) {
  const owner = process.env.DEVORBIT_ADMIN_EMAIL?.trim().toLowerCase();
  if (!owner || !user?.id || !user.email_confirmed_at || user.is_anonymous) return false;
  if (user.email?.toLowerCase() !== owner || Date.parse(user.banned_until) > Date.now()) return false;
  const pin = process.env.DEVORBIT_ADMIN_ID?.trim();
  return !pin || user.id === pin;
}
const amount = z.number().int().min(0).max(1000000);
const base = { id: z.uuid(), requestId: z.uuid(), reason: z.string().trim().min(3).max(300) };
const changes = z.discriminatedUnion('kind', [
  z
    .object({
      ...base,
      kind: z.literal('credits'),
      period: z.string(),
      before: amount,
      delta: z
        .number()
        .int()
        .min(-1000000)
        .max(1000000)
        .refine((n) => n !== 0),
    })
    .strict(),
  z
    .object({
      ...base,
      kind: z.literal('access'),
      updated: z.string(),
      plan: z.enum(['Free', 'Pro']),
      expires: z.iso.datetime().nullable(),
      allowance: amount,
    })
    .strict(),
  z.object({ ...base, kind: z.literal('status'), updated: z.string(), suspend: z.boolean() }).strict(),
]);

export function account(u, row, now) {
  const pro = hasProAccess(u, now),
    allowance = creditAllowance(u);
  const name = [
    u.profileName,
    u.user_metadata?.display_name,
    u.user_metadata?.full_name,
    u.user_metadata?.name,
    u.email,
    u.id,
  ].find((v) => typeof v === 'string' && v.trim());
  return {
    id: u.id,
    name: name.slice(0, 90),
    email: u.email || u.id,
    plan: pro ? 'Pro' : u.workspaceOnly && !u.app_metadata?.plan ? 'Unknown' : 'Free',
    canSuspend: u.canSuspend && !isAdmin(u),
    expires: u.app_metadata?.plan_expires_at ?? null,
    allowance,
    status: u.workspaceOnly
      ? 'Workspace'
      : Date.parse(u.banned_until) > +now
        ? 'Suspended'
        : u.email_confirmed_at
          ? 'Active'
          : 'Pending',
    remaining: pro ? (row?.remaining ?? allowance) : 0,
    total: pro ? (row?.total ?? allowance) : 0,
    joined: u.created_at,
    last: u.last_sign_in_at,
    updated: u.updated_at,
    provider: u.app_metadata?.provider,
  };
}

// Store the adjustment alongside the balance in the same atomic write.
export async function adjust(db, user, cmd, actor, now) {
  const { period } = creditPeriod(now);
  if (!hasProAccess(user, now)) throw new AppError(409, 'Grant Pro access before adjusting credits.');
  const after = cmd.before + cmd.delta;
  if (period !== cmd.period || after < 0 || after > 1000000)
    throw new AppError(409, 'Check the credit period and amount.');
  await readAICredits(user, { db, now });
  const entry = {
    id: cmd.requestId,
    actor,
    target: user.id,
    email: user.email,
    at: now,
    kind: 'credits',
    before: cmd.before,
    after,
    delta: cmd.delta,
    reason: cmd.reason,
    status: 'Applied',
  };
  const result = await db.collection('article_ai_credits').updateOne(
    {
      _id: user.id + ':' + period,
      remaining: cmd.before,
      total: { $lte: 1000000 - cmd.delta },
      'adjustments.id': { $ne: cmd.requestId },
    },
    { $inc: { remaining: cmd.delta, total: cmd.delta }, $push: { adjustments: entry } },
  );
  if (!result.modifiedCount)
    throw new AppError(
      409,
      'Balance changed, limit reached or adjustment already applied. Refresh before retrying.',
    );
}

export function adminRouter({ verify = identity, store = database, directory = accountDirectory } = {}) {
  const router = express.Router();
  router.use(async (req, res, next) => {
    const actor = await verify(req, res);
    if (!isAdmin(actor)) throw new AppError(403, 'Administrator access required.');
    res.locals.actor = actor;
    next();
  });
  router.get('/analytics', async (req, res) => {
    const db = await store();
    res.json(await adminAnalytics(db, directory(db), account));
  });
  router.get('/', async (req, res) => {
    const page = validate(z.coerce.number().int().positive().max(100000), req.query.page ?? 1);
    const now = new Date(),
      cycle = creditPeriod(now),
      db = await store();
    const { data, error } = await directory(db).listUsers({ page, perPage: 100 });
    if (error) throw new AppError(502, 'Unable to read the account directory.');
    const credits = db.collection('article_ai_credits');
    const [rows, events, adjustments] = await Promise.all([
      credits
        .find(
          { _id: { $in: data.users.map((u) => u.id + ':' + cycle.period) } },
          { projection: { total: 1, remaining: 1 } },
        )
        .toArray(),
      db.collection('admin_actions').find().sort({ at: -1 }).limit(100).toArray(),
      credits
        .aggregate([
          { $match: { 'adjustments.0': { $exists: true } } },
          { $project: { adjustments: 1 } },
          { $unwind: '$adjustments' },
          { $replaceWith: '$adjustments' },
          { $sort: { at: -1 } },
          { $limit: 100 },
        ])
        .toArray(),
    ]);
    const balances = new Map(rows.map((r) => [r._id, r]));
    res.json({
      ...cycle,
      actor: res.locals.actor.email,
      users: data.users.map((u) => account(u, balances.get(u.id + ':' + cycle.period), now)),
      workspaceDirectory: data.hasNext !== undefined,
      next:
        data.hasNext ?? (data.lastPage ? page < data.lastPage : !!data.nextPage || data.users.length === 100),
      events: [...events, ...adjustments].sort((a, b) => b.at - a.at),
    });
  });
  router.get('/users/:id', async (req, res) => {
    const id = validate(z.uuid(), req.params.id);
    const db = await store();
    const { data, error } = await directory(db).getUserById(id);
    if (error || !data.user) throw new AppError(404, 'Account unavailable.');
    const now = new Date();
    const size = (field) => ({ $size: { $ifNull: ['$data.' + field, []] } });
    const [row, summary, profile] = await Promise.all([
      db
        .collection('article_ai_credits')
        .findOne({ _id: id + ':' + creditPeriod(now).period }, { projection: { remaining: 1, total: 1 } }),
      db
        .collection('workspaces')
        .aggregate([
          { $match: { _id: id } },
          {
            $project: {
              _id: 0,
              plans: size('enrollments'),
              projects: size('projects'),
              cards: size('cards'),
              resources: size('resources'),
            },
          },
        ])
        .toArray(),
      db.collection('profiles').findOne({ _id: id }, { projection: { displayName: 1 } }),
    ]);
    const user = account(data.user, row, now);
    if (profile?.displayName) user.name = profile.displayName;
    res.json({ ...user, learning: summary[0] ?? { plans: 0, projects: 0, cards: 0, resources: 0 } });
  });
  router.post('/', async (req, res) => {
    const cmd = validate(changes, req.body),
      actor = res.locals.actor.id,
      now = new Date();
    const db = await store(),
      admin = directory(db);
    const { data, error } = await admin.getUserById(cmd.id);
    if (error || !data.user) throw new AppError(404, 'Account unavailable.');
    const user = data.user;
    if (cmd.kind === 'credits') await adjust(db, user, cmd, actor, now);
    else {
      if (user.updated_at !== cmd.updated)
        throw new AppError(409, 'Account changed. Refresh and review again.');
      if (cmd.kind === 'status' && (user.id === actor || isAdmin(user)))
        throw new AppError(403, 'Administrator accounts cannot be suspended here.');
      if (cmd.kind === 'status' && user.canSuspend === false)
        throw new AppError(503, 'Supabase admin access is required for suspension.');
      if (cmd.plan === 'Pro' && cmd.expires && Date.parse(cmd.expires) <= +now)
        throw new AppError(400, 'Choose a future expiry.');
      const change =
        cmd.kind === 'status'
          ? { ban_duration: cmd.suspend ? '876000h' : 'none' }
          : {
              app_metadata: {
                plan: cmd.plan.toLowerCase(),
                plan_expires_at: cmd.plan === 'Pro' ? cmd.expires : null,
                ai_monthly_credits: cmd.allowance,
              },
            };
      const prev = account(user, null, now);
      const log = db.collection('admin_actions');
      try {
        await log.insertOne({
          _id: cmd.requestId,
          id: cmd.requestId,
          at: now,
          actor,
          target: user.id,
          email: user.email,
          kind: cmd.kind,
          reason: cmd.reason,
          before: cmd.kind === 'status' ? prev.status : prev.plan,
          after: cmd.kind === 'status' ? (cmd.suspend ? 'Suspended' : 'Reactivated') : cmd.plan,
          expires: cmd.expires,
          allowance: cmd.allowance,
          status: 'Pending',
        });
      } catch (e) {
        if (e.code === 11000)
          throw new AppError(409, 'Request already recorded. Refresh to check its status.');
        throw e;
      }
      const result = await admin.updateUserById(user.id, change, cmd.updated);
      await log.updateOne({ _id: cmd.requestId }, { $set: { status: result.error ? 'Failed' : 'Applied' } });
      if (result.error) throw new AppError(502, 'Supabase could not update the account.');
    }
    res.json({ ok: true });
  });
  return router;
}
