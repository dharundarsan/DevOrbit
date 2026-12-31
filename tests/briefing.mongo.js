import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { database } from '../server/store.js';
import { dispatchRevisionDigests, registerRevisionDevice } from '../server/revision-push.js';
import { newWorkspace } from '../shared/model.js';
import { briefingDefaults } from '../shared/briefing.js';
import { briefingCandidates } from '../server/feed/briefing.js';

test('stored sources, opt-in, one delivery across devices and concurrent dispatches', async t => {
  process.env.MONGODB_URI = process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017';
  process.env.MONGODB_DB = 'briefing_test_' + randomUUID().replaceAll('-', '');
  process.env.CRON_SECRET = randomUUID();
  process.env.RADAR_BRIEFING_PUSH = 'false';
  const db = await database();
  t.after(() => db.dropDatabase());
  const now = new Date();
  now.setUTCHours(9,1,0,0);
  const send = () => dispatchRevisionDigests('Bearer ' + process.env.CRON_SECRET,now);
  const messages = [];
  t.mock.method(globalThis,'fetch',async (url,init) => {
    assert.match(String(url),/push\/send/);
    messages.push(...JSON.parse(init.body));
    return Response.json({data:[{status:'ok',id:'ticket'}]});
  });
  const data = newWorkspace();
  data.preferences.briefing = {...briefingDefaults,enabled:true};
  const accounts = db.collection('workspaces');
  await accounts.insertOne({_id:'owner',data});
  for (const token of ['ExpoPushToken[abcdefghijk]', 'ExpoPushToken[abcdefghijl]']) await registerRevisionDevice('owner',{token});
  await assert.rejects(dispatchRevisionDigests('invalid',now));
  const timestamp = new Date(+now - 60000).toISOString();
  await db.collection('feed_cache').insertMany([
    {_id:'public-news',checkedAt:+now,groups:[{key:'dev',status:'live',items:[{
      id:'a'.repeat(28),title:'React updates for developers',url:'https://example.org/news',
      source:'DEV Community',sources:['DEV Community'],timestamp,topics:['React'],timestampKind:'published'
    }]}]},
    {_id:'github-radar',items:[{name:'test/library',release:{id:1,tag:'v2',url:'https://github.com/test/library/releases/tag/v2',publishedAt:timestamp}}]}
  ]);
  assert.equal((await briefingCandidates({storedOnly:true,now})).items.length,2);
  assert.equal((await send()).queued,0);
  process.env.RADAR_BRIEFING_PUSH = 'true';
  for (const changes of [{enabled:false},{quietEnd:'10:00'},{topics:['Swift']},{}]) {
    await accounts.updateOne({_id:'owner'},{$set:{'data.preferences.briefing':{...data.preferences.briefing,...changes}}});
    if(Object.keys(changes).length) assert.equal((await send()).queued,0);
  }
  await Promise.all([send(),send(),send()]);
  assert.equal(messages.length,1);
  assert.equal(messages[0].data.kind,'daily-briefing');
  assert.equal(messages[0].data.owner,'owner');
  assert.equal((await send()).queued,0);
});

