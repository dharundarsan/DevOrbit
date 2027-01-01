import {adminRouter, isAdmin} from './admin.js';
import {learnerAccess, rememberAccount} from './admin-directory.js';
import { briefingCandidates } from './feed/briefing.js';
import { readRadar } from './github-radar.js';
import express from 'express';
import {resourceMetadata} from './library-metadata.js';
import {savedResourceImports} from '../shared/learning-library.js';
import {articleAIAccess,answerArticleAI} from './article-ai.js';
import { decide, intelligenceConfigured } from './intelligence.js';
import { randomUUID, createHash } from 'node:crypto';
import { z } from 'zod';
import { AppError, actionSchema, problemSlug, required, safeURL, timezoneSchema, validate } from '../shared/model.js';
import { neetcodeIdBySlug } from '../shared/neetcode.js';
import { battleModes, changeRelationship, communityList, communityProfile, listBattles, notifications, publicationView, publish, saveProfile, standings, updateBattle } from './community.js';
import { articlePreview, askMentor, listArticles, mentorConfigured, searchGitHub } from './content.js';
import { authConfigured, authRouter, deleteIdentity, identity, nativeAuthConfig, oauthProviders, origin } from './auth.js';
import { leetcodeHistoryPageSchema, readLeetCodeHistory, readLeetCodeHistorySolution, readLeetCodeProgress } from './practice.js';
import { briefingPushConfigured, dispatchRevisionDigests, registerRevisionDevice, removeRevisionDevice, revisionPushConfigured } from './revision-push.js';
import { database, initializeWorkspace, limit, mongoConfigured, mutateWorkspace, readWorkspace } from './store.js';

const app = express();
app.disable('x-powered-by');
app.use('/api/v1', async (req, res, next) => {
  res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  res.locals.traceId = randomUUID();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const sameOrigin = req.get('Origin') === origin() && req.get('X-DevGrowth-Request') === '1';
    if (!sameOrigin) {
      const authRoute = /^\/auth(?:\/|$)/i.test(req.path);
      if (!req.get('Authorization') || authRoute) throw new AppError(403, 'Same-origin requests are required.');
      await identity(req, res);
    }
    if (!req.is('application/json')) return next(new AppError(415, 'Use application/json.'));
  }
  next();
});
app.use('/api/v1', express.json({ limit: '2mb', strict: true }));
const api = express.Router();
app.use('/api/v1', api);
api.use('/admin',adminRouter());

api.get('/config', (_req, res) => res.json({
  auth: authConfigured(), database: mongoConfigured(), oauth: authConfigured() ? oauthProviders() : [],
  nativeAuth: mongoConfigured() ? nativeAuthConfig() : null,
  mentor: mentorConfigured(), battleModes, accountDeletion: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  revisionPush: revisionPushConfigured(), briefingPush: briefingPushConfigured(),
  intelligence: intelligenceConfigured(),
}));
api.get('/health', async (_req, res) => {
  if (mongoConfigured()) await (await database()).command({ ping: 1 });
  res.json({ status: 'up', authConfigured: authConfigured(), storageConfigured: mongoConfigured() });
});

api.use('/auth', async (req, _res, next) => {
  if (req.method === 'POST' && mongoConfigured() && ['/login', '/register', '/forgot-password'].includes(req.path)) {
    const address = req.get('x-vercel-forwarded-for') || req.socket.remoteAddress || 'local';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';
    const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 32);
    await limit('auth:ip:' + hash(address), 35, 15);
    if (email) await limit('auth:email:' + hash(email), 10, 15);
  }
  next();
}, authRouter);

api.get('/session', async (req, res) => {
  if (req.query.guest === '1') return res.json({ user: null });
  const user = await identity(req, res, false);
  if (!user) return res.json({ user: null });
  const db = await database();
  await rememberAccount(db, user);
  const stored = await db.collection('profiles').findOne({ _id: user.id });
  const profile = stored ? { handle: stored.handle, displayName: stored.displayName, bio: stored.bio, role: stored.role, stack: stored.stack, visibility: stored.visibility, ranked: stored.ranked } : null;
  res.json({
    user: {
      ...(isAdmin(user) ? { admin: true } : {}),
      id: user.id, email: user.email, profile, suggestion: { displayName: String(user.user_metadata?.display_name || user.user_metadata?.full_name || user.user_metadata?.name || '').slice(0, 80),
        handle: String(user.user_metadata?.handle || user.email?.split('@')[0] || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30) },
    },
  });
});
api.put('/profile', async (req, res) => res.json(await saveProfile(await identity(req, res), req.body)));

api.get('/workspace', async (req, res) => res.json(await readWorkspace((await identity(req, res)).id)));
api.get('/library/imports',async(req,res)=>{
 const user=await identity(req,res),state=await readWorkspace(user.id);
 const ids=Object.entries(state.articles??{}).filter(([,item])=>item.saved).map(([id])=>id).slice(0,300);
 const articles=ids.length?await(await database()).collection('articles').find({_id:{$in:ids}},{projection:{title:1,url:1,author:1,source:1}}).toArray():[];
 res.json({items:savedResourceImports(state,articles)});
});
api.get('/library/metadata',async(req,res)=>{
 const user=await identity(req,res,false);
 if(mongoConfigured())await limit('library-metadata:'+(user?.id??req.ip),15,60);
 const {url}=validate(z.object({url:z.string().trim().url().max(1000)}),req.query);
 res.json(await resourceMetadata(url));
});
api.put('/workspace', async (req, res) => {
  const user = await identity(req, res);
  const { timezone } = validate(z.object({ timezone: timezoneSchema }), req.body);
  res.json(await initializeWorkspace(user.id, timezone));
});
api.put('/revision/device', async (req, res) => {
  const { id } = await identity(req, res);
  await limit('revision-device:' + id, 20, 60);
  res.json(await registerRevisionDevice(id, req.body));
});
api.delete('/revision/device', async (req, res) => res.json(await removeRevisionDevice((await identity(req, res)).id, req.body)));
api.get('/revision/dispatch', async (req, res) => res.json(await dispatchRevisionDigests(req.get('Authorization'))));
api.get('/practice/leetcode/history/:slug', async (req, res) => {
  const { id } = await identity(req, res);
  const slug = validate(z.string().regex(problemSlug), req.params.slug);
  const page = validate(leetcodeHistoryPageSchema, req.query.page);
  res.json(await readLeetCodeHistory(id, slug, page));
});
api.get('/practice/leetcode/history/:slug/solution', async (req, res) => {
  const { id } = await identity(req, res);
  res.json(await readLeetCodeHistorySolution(id, validate(z.string().regex(problemSlug), req.params.slug)));
});
api.post('/workspace/actions', async (req, res) => {
  const user = await identity(req, res);
  const action = validate(actionSchema, req.body);
  const db = await database();
  const options = { rankable: true };
  if (action.type === 'briefing-preferences' && action.enabled && !briefingPushConfigured()) {
    throw new AppError(503, 'Scheduled briefing delivery is unavailable.');
  }
  if (action.type === 'guest-import') {
    if (action.owner !== user.id) throw new AppError(409, 'Your account changed. Review your guest progress again.');
    options.account = true;
  }
  if (action.type === 'neetcode-sync') {
    options.account = true;
    options.neetcodeIdBySlug = neetcodeIdBySlug;
  }
  if (action.type === 'leetcode-sync') {
    options.account = true;
    const { connectors } = await readWorkspace(user.id);
    if (!connectors.leetcode?.handle) throw new AppError(409, 'Link your LeetCode profile before syncing.');
    await limit('leetcode-sync:' + user.id, 8, 5);
    options.leetcodeProgress = await readLeetCodeProgress(connectors.leetcode.handle);
  }
  if (action.type === 'article-open') throw new AppError(403, 'Open the original source to record this interaction.');
  if (action.type === 'adopt') {
    const record = await db.collection('publications').findOne({ _id: action.id, visible: true });
    if (record) options.publication = publicationView(record);
  }
  if (action.type === 'article') {
    const article = await db.collection('articles').findOne({ _id: action.id }, { projection: { title: 1, url: 1 } });
    if (!article) throw new AppError(404, 'This article is unavailable.');
    options.articleTitle = article.title;
    options.articleURL = article.url;
  }
  if (action.type === 'article-reactions') {
    if (action.owner !== user.id) throw new AppError(409, 'Your account changed. Sign in again to sync your Reel changes.');
    const ids = [...new Set(action.changes.map(change => change.id))];
    const available = await db.collection('articles').distinct('_id', { _id: { $in: ids } });
    if (available.length !== ids.length) throw new AppError(404, 'A Reel in this update is unavailable.');
  }
  res.json(await mutateWorkspace(user.id, action, options));
});

api.get('/feed/briefing', async (_req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.json(await briefingCandidates());
});
api.get('/articles', async (req, res) => {
  const mode = req.query.mode;
  const user = ['saved', 'read', 'for-you'].includes(mode) ? await identity(req, res, false) : null;
  const workspace = user ? await readWorkspace(user.id) : null;
  const ids = Object.entries(workspace?.articles ?? {}).filter(([, item]) => item[mode]).map(([id]) => id);
  if (workspace && mode === 'read' && req.query.order === 'activity') {
    const readAt = id => workspace.events[`read:${id}`]?.at ?? '';
    ids.sort((a, b) => readAt(b).localeCompare(readAt(a)));
  }
  res.set('Cache-Control', 'private, no-store');
  res.json(await listArticles(req.query, ids, workspace));
});
api.get('/articles/:id/preview', async (req, res) => {
  const id = validate(z.string().regex(/^[a-f0-9]{28}$/), req.params.id);
  const preview = await articlePreview(id);
  if (preview.article?.brief) res.set('Cache-Control', 'no-store');
  else if (preview.html) res.set('Cache-Control', 'public, max-age=300');
  res.json(preview);
});
api.get('/articles/:id/open', async (req, res) => {
  const id = validate(z.string().regex(/^[a-f0-9]{28}$/), req.params.id);
  const db = await database();
  const article = await db.collection('articles').findOne({ _id: id }, { projection: { url: 1 } });
  const url = safeURL(article?.url);
  if (!url) throw new AppError(404, 'This article is unavailable.');
  const user = await identity(req, res, false);
  if (user) await mutateWorkspace(user.id, { type: 'article-open', id }, { rankable: true });
  if (req.query.format === 'json') return res.json({ url });
  res.redirect(303, url);
});
api.get('/github/radar', async (req, res) => {
  const user = await identity(req, res, false);
  res.set('Cache-Control', 'private, no-store');
  res.json(await readRadar(user ? await readWorkspace(user.id) : null));
});
api.get('/github', async (req, res) => res.json(await searchGitHub(req.query)));
api.post('/mentor', async (req, res) => {
  const user = await identity(req, res);
  await limit('mentor:' + user.id, 15, 60);
  const controller = new AbortController();
  const cancel = () => { if (!res.writableEnded) controller.abort(); };
  res.once('close', cancel);
  try {
    const result = await askMentor(req.body, { userId: user.id, signal: controller.signal });
    if (!controller.signal.aborted) res.json(result);
  } finally { res.off('close', cancel); }
});
async function articleAccount(req,res,required) {
  const user = await identity(req,res,required);
  return user && mongoConfigured() ? learnerAccess(await database(),user) : user;
}
api.get('/article-ai/access',async(req,res)=>res.json(await articleAIAccess(await articleAccount(req,res,false))));
api.post('/article-ai',async(req,res)=>{
 const user=await articleAccount(req,res,true);await limit('article-ai:'+user.id,15,60);
 const controller=new AbortController();
 const cancel=()=>{if(!res.writableEnded)controller.abort();};
 res.once('close',cancel);
 try{const result=await answerArticleAI(user,req.body,{signal:controller.signal});if(!res.destroyed)res.json(result);}
 catch(error){if(!controller.signal.aborted)throw error;}
 finally{res.removeListener('close',cancel);}
});
api.post('/intelligence/decide', async (req, res) => {
  const user = await identity(req, res);
  await limit('intelligence:' + user.id, 30, 60);
  res.json(await decide(req.body));
});

api.get('/publications', async (_req, res) => {
  if (!mongoConfigured()) return res.json([]);
  const db = await database();
  const rows = await db.collection('publications').find({ visible: true }).sort({ publishedAt: -1 }).limit(30).toArray();
  res.json(rows.map(publicationView));
});
api.get('/publications/:id', async (req, res) => {
  const id = validate(z.uuid(), req.params.id);
  if (!mongoConfigured()) throw new AppError(404, 'This plan is unavailable.');
  const row = await (await database()).collection('publications').findOne({ _id: id, visible: true });
  if (!row) throw new AppError(404, 'This plan is unavailable.');
  res.json(publicationView(row));
});
api.get('/my-publications', async (req, res) => {
  const user = await identity(req, res);
  const rows = await (await database()).collection('publications').find({ owner: user.id }).sort({ publishedAt: -1 }).limit(30).toArray();
  res.json(rows.map(row => ({ ...publicationView(row), visible: row.visible, enrollmentId: row.enrollmentId })));
});
api.post('/publications', async (req, res) => res.json(await publish(await identity(req, res), req.body)));
api.delete('/publications/:id', async (req, res) => {
  const user = await identity(req, res);
  const id = validate(z.uuid(), req.params.id);
  const updated = await (await database()).collection('publications').updateOne({ _id: id, owner: user.id }, { $set: { visible: false } });
  if (!updated.matchedCount) throw new AppError(404, 'This plan is unavailable.');
  res.json({ ok: true });
});

api.get('/developers', async (req, res) => res.json(await communityList(await identity(req, res), req.query.q)));
api.get('/profiles/:handle', async (req, res) => {
  if (!mongoConfigured()) throw new AppError(404, 'This profile is unavailable.');
  res.json(await communityProfile(req.params.handle, (await identity(req, res, false))?.id));
});
api.post('/relationships', async (req, res) => res.json(await changeRelationship(await identity(req, res), req.body)));
api.get('/notifications', async (req, res) => res.json(await notifications(await identity(req, res), false)));
api.put('/notifications/read', async (req, res) => res.json(await notifications(await identity(req, res), true)));
api.get('/battles', async (req, res) => res.json(await listBattles(await identity(req, res))));
api.get('/battles/:id', async (req, res) => res.json(await updateBattle(await identity(req, res), { action: 'view', id: req.params.id })));
api.post('/battles/actions', async (req, res) => res.json(await updateBattle(await identity(req, res), req.body)));
api.get('/leaderboard', async (req, res) => {
  if (!mongoConfigured()) return res.json({ items: [], mine: null });
  res.json(await standings(await identity(req, res, false), req.query.period, req.query.scope));
});

api.post('/reports', async (req, res) => {
  const user = await identity(req, res);
  const report = validate(z.object({ kind: z.enum(['plan', 'profile', 'battle']), target: required(80), reason: required(500, 10) }), req.body);
  await limit('report:' + user.id, 15, 60);
  const db = await database();
  const id = createHash('sha256').update([user.id, report.kind, report.target].join(':')).digest('hex');
  const result = await db.collection('reports').updateOne({ _id: id }, { $setOnInsert: { ...report, reporter: user.id, status: 'open', at: new Date() } }, { upsert: true });
  res.status(result.upsertedCount ? 201 : 200).json({ ok: true });
});

api.delete('/account', async (req, res) => {
  const user = await identity(req, res);
  validate(z.object({ confirmation: z.literal('DELETE') }), req.body);
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new AppError(503, 'Account deletion is unavailable until the Supabase admin key is configured.');
  const db = await database();
  await Promise.all([
    db.collection('profiles').deleteOne({ _id: user.id }),
    db.collection('admin_accounts').deleteOne({ _id: user.id }),
    db.collection('workspaces').deleteOne({ _id: user.id }),
    db.collection('leetcode_history').deleteMany({ owner: user.id }),
    db.collection('revision_devices').deleteMany({ owner: user.id }),
    db.collection('revision_deliveries').deleteMany({ owner: user.id }),
    db.collection('relationships').deleteMany({ users: user.id }),
    db.collection('publications').deleteMany({ owner: user.id }),
    db.collection('battles').deleteMany({ users: user.id }),
    db.collection('reports').updateMany({ reporter: user.id }, { $unset: { reporter: '' } }),
  ]);
  await deleteIdentity(user.id);
  res.json({ ok: true });
});

app.use((_req, _res, next) => next(new AppError(404, 'API route not found.')));
app.use((error, _req, res, _next) => {
  const status = error.status || (error.name?.startsWith('Mongo') ? 503 : 500);
  if (status >= 500) console.error(JSON.stringify({ traceId: res.locals.traceId, status, error: error.name }));
  res.status(status).json({
    code: error.code && typeof error.code === 'string' ? error.code : 'request_failed',
    message: status >= 500 && !(error instanceof AppError) ? 'The service is temporarily unavailable.' : error.message,
    traceId: res.locals.traceId,
  });
});

export default app;
