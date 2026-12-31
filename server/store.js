import { MongoClient } from 'mongodb';
import { AppError, applyAction, newWorkspace } from '../shared/model.js';

let connection;
export const mongoConfigured = () => Boolean(process.env.MONGODB_URI);

export async function database() {
  if (!mongoConfigured()) throw new AppError(503, 'MongoDB is not configured.');
  if (!connection) {
    const client = new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 8, serverSelectionTimeoutMS: 5500 });
    connection = client.connect().then(async () => {
      const db = client.db(process.env.MONGODB_DB || 'devgrowth');
      await Promise.all([
        db.collection('article_enrichments').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db.collection('repository_snapshots').createIndex({ repoId: 1, bucket: 1 }, { unique: true }),
        db.collection('repository_snapshots').createIndex({ observedAt: 1 }, { expireAfterSeconds: 30 * 86400 }),
        db.collection('profiles').createIndex({ handle: 1 }, { unique: true }),
        db.collection('publications').createIndex({ owner: 1, enrollmentId: 1 }, { unique: true }),
        db.collection('publications').createIndex({ visible: 1, publishedAt: -1 }),
        db.collection('relationships').createIndex({ users: 1, updatedAt: -1 }),
        db.collection('battles').createIndex({ users: 1, createdAt: -1 }),
        db.collection('battles').createIndex({ state: 1, completedAt: -1 }),
        db.collection('leetcode_history').createIndex({ owner: 1, handle: 1, slug: 1, at: -1, id: -1 }),
        db.collection('revision_devices').createIndex({ owner: 1 }),
        db.collection('revision_devices').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db.collection('revision_deliveries').createIndex({ status: 1, checkAt: 1 }),
        db.collection('revision_deliveries').createIndex({ owner: 1 }),
        db.collection('revision_deliveries').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db.collection('rate_limits').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      ]);
      return db;
    }).catch(async error => {
      connection = undefined;
      await client.close();
      throw error;
    });
  }
  return connection;
}

export async function limit(key, max, minutes) {
  const db = await database();
  const bucket = Math.floor(Date.now() / (minutes * 60000));
  const doc = await db.collection('rate_limits').findOneAndUpdate(
    { _id: `${key}:${bucket}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 2) * minutes * 60000) } },
    { upsert: true, returnDocument: 'after' },
  );
  if (doc.count > max) throw new AppError(429, 'Too many requests. Try again later.');
}

export async function readWorkspace(userId) {
  const db = await database();
  return (await db.collection('workspaces').findOne({ _id: userId }))?.data ?? newWorkspace();
}

export async function initializeWorkspace(userId, timezone) {
  const db = await database();
  const workspace = await db.collection('workspaces').findOneAndUpdate(
    { _id: userId }, { $setOnInsert: { data: newWorkspace(timezone) } }, { upsert: true, returnDocument: 'after' },
  );
  return workspace.data;
}

export async function mutateWorkspace(userId, action, options) {
  const db = await database();
  const items = db.collection('workspaces');
  for (let attempt = 0; attempt < 6; attempt++) {
    const old = await items.findOne({ _id: userId });
    const result = applyAction(old?.data ?? newWorkspace(), action, options);
    if (Buffer.byteLength(JSON.stringify(result.state)) > 6_000_000) throw new AppError(409, 'Workspace storage limit reached. Export and remove items to continue.');
    if (old) {
      const saved = await items.updateOne({ _id: userId, 'data.version': old.data.version }, { $set: { data: result.state } });
      if (saved.matchedCount) return result;
    } else {
      try { await items.insertOne({ _id: userId, data: result.state }); return result; }
      catch (error) { if (error.code !== 11000) throw error; }
    }
  }
  throw new AppError(409, 'Your workspace changed. Retry the action.');
}
