import { randomUUID, randomInt } from 'node:crypto';
import { z } from 'zod';
import { AppError, handleSchema, optional, required, validate } from '../shared/model.js';
import { database, limit, readWorkspace } from './store.js';

export const publicProfile = profile => ({
  handle: profile.handle, displayName: profile.displayName, bio: profile.bio, stack: profile.stack, role: profile.role, visibility: profile.visibility,
});

const profileSchema = z.object({
  handle: handleSchema, displayName: required(80, 2), bio: optional(400), role: optional(80), stack: optional(180),
  visibility: z.enum(['public', 'private']), ranked: z.boolean(),
});

export async function saveProfile(user, payload) {
  const db = await database();
  const profile = validate(profileSchema, payload);
  try {
    await db.collection('profiles').updateOne({ _id: user.id }, { $set: { ...profile, updatedAt: new Date() } }, { upsert: true });
  } catch (error) {
    if (error.code === 11000) throw new AppError(409, 'That handle is already taken.');
    throw error;
  }
  return profile;
}

function pair(a, b) {
  return [a, b].sort().join(':');
}
const notFound = () => new AppError(404, 'This item is unavailable.');
const friendshipError = () => new AppError(403, 'This action requires an accepted friendship.');
const stringId = z.uuid();

export async function communityProfile(handle, viewer) {
  const db = await database();
  const profile = await db.collection('profiles').findOne({ handle: validate(handleSchema, handle) });
  if (!profile || (profile.visibility !== 'public' && profile._id !== viewer)) throw notFound();
  if (viewer && await db.collection('relationships').findOne({ _id: pair(profile._id, viewer), 'blocks.0': { $exists: true } })) throw notFound();
  const plans = await db.collection('publications').find({ owner: profile._id, visible: true }, { projection: { _id: 1, 'plan.title': 1 } }).sort({ publishedAt: -1 }).limit(20).toArray();
  return { ...publicProfile(profile), plans: plans.map(row => ({ id: row._id, title: row.plan.title })) };
}

export async function communityList(user, query) {
  const db = await database();
  const pairs = await db.collection('relationships').find({ users: user.id }).sort({ updatedAt: -1 }).limit(300).toArray();
  const others = rows => rows.map(row => row.users.find(id => id !== user.id));
  const blocked = new Set(others(pairs.filter(row => row.blocks?.length)));
  const search = String(query || '').trim().toLowerCase().slice(0, 80).replace(/[.*+?^{}$()|[\]\\]/g, '\\$&');
  const people = await db.collection('profiles').find({
    _id: { $nin: [user.id, ...blocked] }, visibility: 'public',
    ...(search ? { $or: [{ handle: { $regex: search } }, { displayName: { $regex: search, $options: 'i' } }, { stack: { $regex: search, $options: 'i' } }] } : {}),
  }).sort({ handle: 1 }).limit(40).toArray();
  const relevant = pairs.filter(row => !row.blocks?.length && ['accepted', 'pending'].includes(row.state));
  const blockedByMe = pairs.filter(row => row.blocks?.includes(user.id));
  const peopleById = new Map((await db.collection('profiles').find({ _id: { $in: others([...relevant, ...blockedByMe]) } }).toArray()).map(profile => [profile._id, profile]));
  const connections = relevant.flatMap(row => {
    const profile = peopleById.get(row.users.find(id => id !== user.id));
    return profile ? [{ ...publicProfile(profile), status: row.state, direction: row.sender === user.id ? 'outgoing' : 'incoming' }] : [];
  });
  return {
    people: people.map(profile => ({ ...publicProfile(profile), status: relevant.find(row => row.users.includes(profile._id))?.state || null })),
    connections, blocked: others(blockedByMe).flatMap(id => {
      const profile = peopleById.get(id);
      return profile ? [{ handle: profile.handle, displayName: profile.displayName }] : [];
    }),
  };
}

export async function changeRelationship(user, body) {
  const input = validate(z.object({ handle: handleSchema, action: z.enum(['request', 'accept', 'decline', 'cancel', 'remove', 'block', 'unblock']) }), body);
  const db = await database();
  const target = await db.collection('profiles').findOne({ handle: input.handle });
  const signedProfile = await db.collection('profiles').findOne({ _id: user.id });
  if (!signedProfile) throw new AppError(403, 'Set up your DevOrbit profile first.');
  if (!target || target._id === user.id) throw notFound();
  await limit('relationship:' + user.id, 30, 30);
  const list = db.collection('relationships');
  const relationship = { _id: pair(user.id, target._id) };
  const updatedAt = new Date();
  if (input.action === 'block') {
    await list.updateOne(relationship, { $set: { updatedAt, state: 'removed' }, $setOnInsert: { users: [user.id, target._id] }, $addToSet: { blocks: user.id } }, { upsert: true });
    return { ok: true };
  }
  if (input.action === 'unblock') {
    await list.updateOne(relationship, { $set: { updatedAt }, $pull: { blocks: user.id } });
    return { ok: true };
  }
  const unblocked = { ...relationship, 'blocks.0': { $exists: false } };
  if (input.action === 'request') {
    if (target.visibility !== 'public') throw notFound();
    try {
      await list.updateOne({ ...unblocked, state: { $nin: ['accepted', 'pending'] } }, {
        $set: { updatedAt, state: 'pending', sender: user.id, receiver: target._id },
        $setOnInsert: { users: [user.id, target._id] }, $unset: { readBy: '' },
      }, { upsert: true });
    } catch (error) {
      if (error.code === 11000) throw new AppError(409, 'The request cannot be sent. Check your existing requests.');
      throw error;
    }
  } else {
    const from = input.action === 'remove' ? { state: 'accepted' } : { state: 'pending', [input.action === 'cancel' ? 'sender' : 'receiver']: user.id };
    const state = { accept: 'accepted', decline: 'declined', cancel: 'canceled', remove: 'removed' }[input.action];
    const result = await list.updateOne({ ...unblocked, ...from }, { $set: { state, updatedAt }, $unset: { readBy: '' } });
    if (!result.matchedCount) throw new AppError(409, 'This relationship state has changed.');
  }
  return { ok: true };
}

const challenges = {
  'Tech quiz': { minutes: 3, xp: 30, sets: [
    [
      ['Which data structure optimizes repeated lookup by a unique key?', ['Stack', 'Hash map', 'Linked list', 'Queue'], 1, 'A hash map maps keys to values with average constant-time lookup.'],
      ['What does an HTTP 429 response usually mean?', ['The resource moved', 'Authentication succeeded', 'Too many requests', 'The body is too large'], 2, '429 signals a rate limit. A Retry-After header may indicate when to retry.'],
      ['What does a database index typically trade for faster reads?', ['Storage and write overhead', 'Mandatory replication', 'Higher network latency', 'Smaller identifiers'], 0, 'Indexes must be stored and maintained when rows change.'],
    ],
    [
      ['Which property ensures a transaction is all-or-nothing?', ['Isolation', 'Durability', 'Atomicity', 'Consistency'], 2, 'Atomicity groups operations into one all-or-nothing unit.'],
      ['What is a queue useful for?', ['Absorbing bursts of asynchronous work', 'Removing all failed operations', 'Guaranteeing zero latency', 'Eliminating storage'], 0, 'A queue decouples intake from processing so workers can catch up.'],
      ['Which traversal finds shortest paths in an unweighted graph?', ['Depth-first', 'Binary search', 'Postorder', 'Breadth-first'], 3, 'BFS explores paths in increasing edge count.'],
    ],
  ] },
  'Bug hunt': { minutes: 5, xp: 40, sets: [
    [
      ['A loop visits indexes with i <= items.length. Which change prevents an out-of-range access?', ['Start at -1', 'Use i < items.length', 'Advance by 2', 'Invert the list'], 1, 'The last valid index in a zero-based array is length − 1.'],
      ['Two requests read counter = 7, then each saves 8. What prevents the lost update?', ['Add another read', 'Retry every request twice', 'Use an atomic increment', 'Sort requests by ID'], 2, 'The read-modify-write must happen atomically.'],
      ['An empty sum is initialized to 1. What is the identity value for addition?', ['0', '-1', '1', 'The first item'], 0, 'Adding zero leaves the value unchanged.'],
    ],
    [
      ['A function sums cents but first divides each value by 100 using integer division. What avoids losing fractional dollars?', ['Truncate each item', 'Sum cents before converting', 'Round every up', 'Use a string accumulator'], 1, 'Keep exact integer cents through the calculation and format at the boundary.'],
      ['A cache key uses only article number even though multiple publishers share numbers. Which key fixes collisions?', ['Length of title', 'Publisher and article number', 'Publication year', 'A global constant'], 1, 'The combined key identifies the article in its publisher namespace.'],
      ['A loop removes items as it walks forward and skips adjacent matches. What is a straightforward fix?', ['Walk backward', 'Remove the bounds check', 'Increase the step', 'Replace each match with null'], 0, 'Reverse iteration avoids skipping the next unvisited item after a removal.'],
    ],
  ] },
  'System design': { minutes: 8, xp: 40, sets: [
    [
      ['A thumbnail task may be delivered twice. How do you avoid duplicate output?', ['Drop all retries', 'Use a stable object key', 'Run every task synchronously', 'Create a new output name each time'], 1, 'A stable identity supports idempotent reprocessing.'],
      ['A catalog read can be stale for 60 seconds. Which simple option fits?', ['Never expire entries', 'Cache with an appropriate TTL', 'Serialize all writes', 'Use global transactions for reads'], 1, 'A bounded TTL reduces repeated reads while honoring freshness constraints.'],
      ['How do you protect a dependency from retry storms?', ['Fixed retries without limits', 'Start a new retry for each timeout', 'Use bounded backoff with jitter', 'Retry only at midnight'], 2, 'Backoff limits pressure and jitter prevents clients retrying in lockstep.'],
    ],
    [
      ['Orders must survive worker restarts. What should a background worker acknowledge?', ['A task after recording its durable outcome', 'All tasks at startup', 'Tasks before reading their body', 'Only failed tasks'], 0, 'Acknowledging after a durable outcome prevents a crash from silently dropping work.'],
      ['A service approaches its capacity. Which signal is most directly connected to backlog?', ['Number of source files', 'Repository stars', 'Age of the oldest queued job', 'Average title length'], 2, 'Queue age shows how long pending work is waiting.'],
      ['What keeps a public request ID from creating duplicate state transitions?', ['Trust each click', 'A unique idempotency key backed by durable storage', 'Store the key in browser memory', 'Retry with a new key'], 1, 'A durable uniqueness constraint applies across replicas and retries.'],
    ],
  ] },
};
export const battleModes = Object.entries(challenges).map(([name, { minutes }]) => ({ name, minutes }));
const challengeFor = battle => challenges[battle.mode].sets[battle.variant];
const weekStart = date => {
  const start = new Date(date);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
  return start;
};

function resultFor(battle, now) {
  const answers = challengeFor(battle);
  const attempts = battle.users.map(user => {
    const submission = battle.submissions[user];
    const score = submission ? answers.reduce((total, row, index) => total + Number(row[2] === submission.choices[index]), 0) : 0;
    return { user, score, elapsed: submission ? new Date(submission.at) - new Date(battle.startedAt) : null };
  }).sort((a, b) => b.score - a.score || (a.elapsed ?? Infinity) - (b.elapsed ?? Infinity));
  const winner = attempts[0].elapsed !== null && (attempts[1].elapsed === null || attempts[0].score !== attempts[1].score || attempts[0].elapsed !== attempts[1].elapsed) ? attempts[0].user : null;
  return { state: 'finalized', completedAt: now, result: { winner, attempts, xp: challenges[battle.mode].xp, contested: attempts.every(row => row.elapsed !== null) } };
}

async function advanceBattle(list, original) {
  let entry = original;
  const now = new Date();
  for (let attempts = 0; attempts < 3; attempts++) {
    let update;
    if (['invited', 'lobby'].includes(entry.state) && entry.expiresAt <= now) update = { state: 'expired' };
    if (entry.state === 'active' && (entry.deadline <= now || Object.keys(entry.submissions).length === 2)) update = resultFor(entry, now);
    if (!update) return entry;
    const next = await list.findOneAndUpdate({ _id: entry._id, version: entry.version }, { $set: update, $inc: { version: 1 } }, { returnDocument: 'after' });
    if (next) return next;
    entry = await list.findOne({ _id: entry._id });
    if (!entry) throw notFound();
  }
  return entry;
}

async function battleView(db, entry, current) {
  const profiles = await db.collection('profiles').find({ _id: { $in: entry.users } }).toArray();
  const who = id => profiles.find(profile => profile._id === id)?.displayName || 'Former learner';
  const opponent = entry.users.find(id => id !== current);
  const finalized = entry.state === 'finalized';
  return {
    id: entry._id, mode: entry.mode, opponent: who(opponent), state: entry.state, incoming: entry.receiver === current,
    createdAt: entry.createdAt, deadline: entry.deadline, ready: entry.ready?.includes(current), opponentReady: entry.ready?.includes(opponent),
    submitted: Boolean(entry.submissions?.[current]), questions: ['active', 'finalized'].includes(entry.state) ? challengeFor(entry).map(([prompt, choices, correct, explanation]) => ({
      prompt, choices, ...(finalized ? { correct, explanation } : {}),
    })) : [],
    result: finalized ? {
      winner: entry.result.winner ? who(entry.result.winner) : null, won: entry.result.winner === current, contested: entry.result.contested,
      scores: entry.result.attempts.map(({ user, ...row }) => ({ ...row, name: who(user) })),
    } : null,
  };
}

export async function listBattles(user) {
  const db = await database();
  const list = db.collection('battles');
  const rows = await list.find({ users: user.id }).sort({ createdAt: -1 }).limit(25).toArray();
  return Promise.all(rows.map(async row => battleView(db, await advanceBattle(list, row), user.id)));
}

export async function updateBattle(user, payload, retries = 3) {
  const data = validate(z.discriminatedUnion('action', [
    z.object({ action: z.literal('invite'), handle: handleSchema, mode: z.enum(Object.keys(challenges)), id: stringId }),
    z.object({ action: z.enum(['accept', 'decline', 'ready', 'forfeit', 'view']), id: stringId }),
    z.object({ action: z.literal('submit'), id: stringId, choices: z.array(z.number().int().min(0).max(3)).length(3) }),
  ]), payload);
  const db = await database();
  const list = db.collection('battles');
  const now = new Date();
  if (data.action === 'invite') {
    const target = await db.collection('profiles').findOne({ handle: data.handle });
    if (!target || !await db.collection('relationships').findOne({ _id: pair(user.id, target._id), state: 'accepted', 'blocks.0': { $exists: false } })) throw friendshipError();
    await limit('battle-invite:' + user.id, 10, 30);
    const variantCount = challenges[data.mode].sets.length;
    const variant = randomInt(variantCount);
    const entry = { _id: data.id, users: [user.id, target._id], sender: user.id, receiver: target._id, mode: data.mode, variant, createdAt: now, expiresAt: new Date(now.getTime() + 600000), state: 'invited', version: 0, ready: [], submissions: {}, ruleVersion: 1 };
    try { await list.insertOne(entry); } catch (error) {
      if (error.code !== 11000 || !await list.findOne({ _id: data.id, sender: user.id, receiver: target._id, mode: data.mode })) throw error;
    }
    return battleView(db, await list.findOne({ _id: data.id }), user.id);
  }
  const match = await list.findOne({ _id: data.id, users: user.id });
  if (!match) throw notFound();
  const entry = await advanceBattle(list, match);
  if (data.action === 'view') return battleView(db, entry, user.id);
  if (!await db.collection('relationships').findOne({ _id: pair(...entry.users), 'blocks.0': { $exists: false } })) throw friendshipError();
  let update;
  if (['accept', 'decline'].includes(data.action) && entry.state === 'invited' && entry.receiver === user.id) {
    update = { state: data.action === 'accept' ? 'lobby' : 'declined' };
  }
  if (data.action === 'ready' && entry.state === 'lobby') {
    const ready = [...new Set([...entry.ready, user.id])];
    update = ready.length === 2 ? { ready, state: 'active', startedAt: now, deadline: new Date(now.getTime() + challenges[entry.mode].minutes * 60000) } : { ready };
  }
  if (data.action === 'submit' && entry.state === 'active' && now < entry.deadline && !entry.submissions[user.id]) {
    update = { submissions: { ...entry.submissions, [user.id]: { choices: data.choices, at: now } } };
  }
  if (data.action === 'forfeit' && ['active', 'lobby', 'invited'].includes(entry.state)) update = { state: 'forfeited', completedAt: now };
  if (!update) throw new AppError(409, 'That action is unavailable in the current match state.');
  const updated = await list.findOneAndUpdate({ _id: entry._id, version: entry.version }, { $set: update, $inc: { version: 1 } }, { returnDocument: 'after' });
  if (!updated && retries > 0) return updateBattle(user, payload, retries - 1);
  if (!updated) throw new AppError(409, 'The match changed. Refresh and try again.');
  return battleView(db, await advanceBattle(list, updated), user.id);
}

export async function standings(user, period, scope) {
  const db = await database();
  const start = period === 'weekly' ? weekStart(new Date()) : null;
  let eligible;
  if (scope === 'friends') {
    if (!user) throw new AppError(401, 'Sign in to see friends rankings.');
    const relations = await db.collection('relationships').find({ users: user.id, state: 'accepted', 'blocks.0': { $exists: false } }).toArray();
    eligible = [user.id, ...relations.map(relation => relation.users.find(id => id !== user.id))];
  }
  const profiles = await db.collection('profiles').find({ ranked: true, visibility: 'public', ...(eligible ? { _id: { $in: eligible } } : {}) }).toArray();
  const scores = new Map(profiles.map(profile => [profile._id, { ...publicProfile(profile), xp: 0, wins: 0, breakdown: { Reading: 0, Review: 0, Battle: 0 } }]));
  const workspaces = db.collection('workspaces');
  const withLedger = workspaces.find({ _id: { $in: profiles.map(profile => profile._id) }, 'data.xp': { $exists: true } }, { projection: { 'data.xp': 1 } });
  for await (const workspace of withLedger) {
    const score = scores.get(workspace._id);
    for (const entry of Object.values(workspace.data.xp)) {
      if (start && entry.at < start.toISOString()) continue;
      score.xp += entry.points;
      score.breakdown[entry.kind] += entry.points;
    }
  }
  const cursor = db.collection('battles').find({ state: 'finalized', 'result.contested': true, 'result.winner': { $ne: null }, ...(start ? { completedAt: { $gte: start } } : {}) }).sort({ completedAt: 1, _id: 1 });
  const counted = new Map();
  for await (const match of cursor) {
    const matchup = pair(...match.users);
    const dayKey = matchup + ':' + match.completedAt.toISOString().slice(0, 10);
    const seen = counted.get(dayKey) ?? new Set();
    const signature = match.mode + ':' + match.variant;
    if (seen.has(signature) || seen.size >= 3) continue;
    seen.add(signature);
    counted.set(dayKey, seen);
    const score = scores.get(match.result.winner);
    if (!score) continue;
    const earned = match.result.xp ?? challenges[match.mode].xp;
    score.xp += earned;
    score.breakdown.Battle += earned;
    score.wins++;
  }
  const rows = [...scores.values()].filter(profile => profile.xp).sort((a, b) => b.xp - a.xp || a.handle.localeCompare(b.handle));
  let rank = 0;
  rows.forEach((row, index) => {
    if (index === 0 || rows[index - 1].xp !== row.xp) rank = index + 1;
    row.rank = rank;
  });
  return { items: rows.slice(0, 80), mine: user ? rows.find(row => row.handle === scores.get(user.id)?.handle) ?? null : null, startsAt: start };
}

export async function notifications(user, markRead) {
  const db = await database();
  const relations = db.collection('relationships');
  const battles = db.collection('battles');
  const requests = { receiver: user.id, state: 'pending', 'blocks.0': { $exists: false } };
  const accepted = { sender: user.id, state: 'accepted', 'blocks.0': { $exists: false } };
  const invites = { receiver: user.id, state: 'invited', expiresAt: { $gt: new Date() } };
  const personalRelations = { $or: [requests, accepted] };
  if (markRead) await Promise.all([
    relations.updateMany(personalRelations, { $addToSet: { readBy: user.id } }),
    battles.updateMany(invites, { $addToSet: { readBy: user.id } }),
  ]);
  const [requestRows, inviteRows] = await Promise.all([
    relations.find(personalRelations).sort({ updatedAt: -1 }).limit(20).toArray(),
    battles.find(invites).sort({ createdAt: -1 }).limit(20).toArray(),
  ]);
  return [
    ...requestRows.map(row => ({ id: row._id, text: row.state === 'pending' ? 'New friend request' : 'Friend request accepted', at: row.updatedAt, unread: !row.readBy?.includes(user.id), path: '/app/friends' })),
    ...inviteRows.map(row => ({ id: row._id, text: 'New ' + row.mode.toLowerCase() + ' invitation', at: row.createdAt, unread: !row.readBy?.includes(user.id), path: '/app/battles/' + row._id })),
  ].sort((a, b) => b.at - a.at);
}

export async function publish(user, input) {
  const data = validate(z.object({ id: stringId, reflection: required(1200, 20) }), input);
  const workspace = await readWorkspace(user.id);
  const enrollment = workspace.enrollments.find(item => item.id === data.id);
  if (!enrollment?.completedAt) throw new AppError(409, 'Complete this plan before publishing.');
  const db = await database();
  const profile = await db.collection('profiles').findOne({ _id: user.id });
  if (!profile) throw new AppError(403, 'Set up your DevOrbit profile first.');
  const list = db.collection('publications');
  const row = { _id: randomUUID(), enrollmentId: data.id, owner: user.id, plan: enrollment.plan, author: profile.displayName, reflection: data.reflection, publishedAt: new Date() };
  const filter = { owner: user.id, enrollmentId: row.enrollmentId };
  let record;
  try { record = await list.findOneAndUpdate(filter, { $setOnInsert: row, $set: { visible: true } }, { upsert: true, returnDocument: 'after' }); }
  catch (error) { if (error.code !== 11000) throw error; record = await list.findOne(filter); }
  return { id: record._id };
}

export const publicationView = ({ _id, author, reflection, publishedAt, plan }) => ({
  ...plan, id: _id, origin: 'community', author, reflection, publishedAt,
});
