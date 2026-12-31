import { briefingCandidates, briefingMessage } from './feed/briefing.js';
import { briefingWindow } from '../shared/briefing.js';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { AppError, localDay, validate } from '../shared/model.js';
import { defaultRevisionDigest, revisionCounts } from '../shared/revision.js';
import { distinctFlashcards } from '../shared/flashcard-identity.js';
import { database, mongoConfigured } from './store.js';
import { learningReminder, routineFor } from '../shared/planning.js';

const tokenSchema = z.object({ token: z.string().regex(/^(ExpoPushToken|ExponentPushToken)\[[\w-]{10,200}\]$/) });
const channelId = 'smart-revision';
const minute = 60_000;
const dayMs = 24 * 60 * minute;
export const revisionPushConfigured = () => mongoConfigured() && Boolean(process.env.CRON_SECRET);

export const briefingPushConfigured = () => revisionPushConfigured() && process.env.RADAR_BRIEFING_PUSH === 'true';

export async function registerRevisionDevice(owner, input) {
  if (!revisionPushConfigured()) throw new AppError(503, 'Mobile push delivery is unavailable on this server.');
  const { token } = validate(tokenSchema, input);
  const devices = (await database()).collection('revision_devices');
  const registeredAt = new Date();
  await devices.updateOne({ _id: token }, { $set: { owner, registeredAt, expiresAt: new Date(+registeredAt + 180 * dayMs) } }, { upsert: true });
  return { ok: true };
}

export async function removeRevisionDevice(owner, input) {
  const { token } = validate(tokenSchema, input);
  await (await database()).collection('revision_devices').deleteOne({ _id: token, owner });
  return { ok: true };
}

export function revisionDigest(state, now) {
  if (state.activePlan && routineFor(state).review && routineFor(state).windows.some(window => window.remind)) return null;
  const preferences = state.revision?.digest ?? defaultRevisionDigest;
  if (!preferences.enabled) return null;
  const localTime = new Intl.DateTimeFormat('en-GB', { timeZone: state.preferences.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
  if (localTime < preferences.time) return null;
  const day = localDay(now, state.preferences.timezone);
  const { revisionDue, revisionSuggested } = revisionCounts(state, day);
  const due = distinctFlashcards(state.cards).filter(card => card.due <= day).length;
  const details = [revisionDue && `${revisionDue} problem ${revisionDue === 1 ? 'review' : 'reviews'} due`, due && `${due} ${due === 1 ? 'flashcard' : 'flashcards'} due`,
    revisionSuggested && `${revisionSuggested} practice ${revisionSuggested === 1 ? 'suggestion' : 'suggestions'}`].filter(Boolean);
  if (!details.length) return null;
  return { day, body: details.join(' · '), destination: revisionDue ? 'session' : due ? 'flashcards' : 'revision' };
}

async function expo(path, body) {
  const response = await fetch(`https://exp.host/--/api/v2/push/${path}`, {
    method: 'POST', signal: AbortSignal.timeout(8_000), redirect: 'error',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(process.env.EXPO_ACCESS_TOKEN && { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }) },
    body: JSON.stringify(body),
  });
  if (response.status === 429) return { limited: true };
  if (!response.ok) return { error: `Expo HTTP ${response.status}` };
  return await response.json();
}

const expiredDevice = (devices, row) => devices.deleteOne({ _id: row.token, owner: row.owner, registeredAt: row.registeredAt });

async function sendBatch(devices, deliveries, batch, now) {
  const claimed = [];
  for (const { row, message } of batch) {
    try { await deliveries.insertOne(row); }
    catch (error) { if (error.code === 11000) continue; throw error; }
    claimed.push({ row, message });
  }
  if (!claimed.length) return 0;
  const reply = await expo('send', claimed.map(item => item.message)).catch(() => ({ error: 'Expo request failed' }));
  if (reply.limited) {
    await deliveries.deleteMany({ _id: { $in: claimed.map(item => item.row._id) } });
    return 0;
  }
  let queued = 0;
  await Promise.all(claimed.map(async ({ row }, index) => {
    const ticket = reply.data?.[index];
    if (ticket?.status === 'ok' && ticket.id) {
      queued++;
      await deliveries.updateOne({ _id: row._id }, { $set: { status: 'ticketed', ticket: ticket.id, checkAt: new Date(+now + 15 * minute) } });
      return;
    }
    const error = ticket?.details?.error ?? reply.error ?? 'Expo returned no push ticket';
    await deliveries.updateOne({ _id: row._id }, { $set: { status: 'failed', error } });
    if (error === 'DeviceNotRegistered') await expiredDevice(devices, row);
  }));
  return queued;
}

async function checkReceipts(devices, deliveries, now) {
  const pending = await deliveries.find({ status: 'ticketed', checkAt: { $lte: now } }).sort({ checkAt: 1 }).limit(300).toArray();
  if (!pending.length) return;
  const reply = await expo('getReceipts', { ids: pending.map(row => row.ticket) }).catch(() => ({}));
  await Promise.all(pending.map(async row => {
    const receipt = reply.data?.[row.ticket];
    if (!receipt && +now - +row.createdAt < 23 * 60 * minute) {
      await deliveries.updateOne({ _id: row._id, status: 'ticketed' }, { $set: { checkAt: new Date(+now + 15 * minute) } });
      return;
    }
    const delivered = receipt?.status === 'ok';
    const error = receipt?.details?.error ?? 'Expo receipt unavailable';
    await deliveries.updateOne({ _id: row._id, status: 'ticketed' }, { $set: delivered ? { status: 'accepted' } : { status: 'failed', error } });
    if (!delivered && error === 'DeviceNotRegistered') await expiredDevice(devices, row);
  }));
}

export async function dispatchRevisionDigests(authorization, now = new Date()) {
  if (!revisionPushConfigured()) throw new AppError(503, 'Mobile push delivery is unavailable on this server.');
  const expected = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  const actual = Buffer.from(authorization ?? '');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new AppError(401, 'Invalid scheduler credentials.');
  const db = await database();
  const devices = db.collection('revision_devices');
  const deliveries = db.collection('revision_deliveries');
  await checkReceipts(devices, deliveries, now);
  const cursor = devices.find({ expiresAt: { $gt: now } }).sort({ owner: 1, registeredAt: -1 });
  let owner;
  let digest;
  let planReminder;
  let briefingPool;
  let planClaimed = false;
  let sent = 0;
  const batch = [];
  for await (const { _id: token, owner: deviceOwner, registeredAt } of cursor) {
    if (owner !== deviceOwner) {
      owner = deviceOwner;
      const workspace = await db.collection('workspaces').findOne({ _id: owner }, { projection: { data: 1 } });
      digest = workspace?.data ? revisionDigest(workspace.data, now) : null;
      planReminder = workspace?.data ? learningReminder(workspace.data, now) : null;
      planClaimed = false;
      if (briefingPushConfigured() && workspace?.data && briefingWindow(workspace.data.preferences, now)) {
        try {
          briefingPool ??= (await briefingCandidates({ storedOnly: true, now })).items;
          const briefing = briefingMessage(workspace.data, briefingPool, now);
          if (briefing) {
            const row = { _id: 'briefing:' + owner + ':' + briefing.day, owner, token, registeredAt, createdAt: now,
              expiresAt: new Date(+now + 7 * dayMs), status: 'claimed' };
            batch.push({ row, message: { to: token, title: 'Your Daily Tech Briefing is ready', body: briefing.body,
              channelId: 'daily-briefing', ttl: briefing.ttl, data: { kind: 'daily-briefing', owner, day: briefing.day } } });
            if (batch.length === 100) sent += await sendBatch(devices, deliveries, batch.splice(0), now);
          }
        } catch (error) { console.warn('Briefing unavailable', error.name); }
      }
    }
    if (planReminder && !planClaimed) {
      planClaimed = true;
      const row = { _id: `plan:${owner}:${planReminder.id}:${planReminder.snoozeKey ?? 'initial'}`, owner, token, registeredAt, createdAt: now, expiresAt: new Date(+now + 7 * dayMs), status: 'claimed' };
      batch.push({ row, message: { to: token, title: planReminder.title, body: planReminder.body, channelId: 'learning-plans', categoryId: 'learningPlan', ttl: Math.min(planReminder.remaining * 60, 3600),
        data: { kind: 'learning-plan', owner, enrollmentId: planReminder.enrollmentId, windowKey: planReminder.id } } });
      if (batch.length === 100) sent += await sendBatch(devices, deliveries, batch.splice(0), now);
    }
    if (!digest) continue;
    const row = { _id: `${owner}:${token}:${digest.day}`, owner, token, registeredAt, createdAt: now, expiresAt: new Date(+now + 7 * dayMs), status: 'claimed' };
    const message = { to: token, title: 'Your DevOrbit revision', body: digest.body, channelId, ttl: 4 * 60 * 60,
      data: { kind: 'smart-revision', destination: digest.destination, owner } };
    batch.push({ row, message });
    if (batch.length === 100) sent += await sendBatch(devices, deliveries, batch.splice(0), now);
  }
  sent += await sendBatch(devices, deliveries, batch, now);
  return { queued: sent };
}
