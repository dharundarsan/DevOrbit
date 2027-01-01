import test from 'node:test';
import assert from 'node:assert/strict';
import { newWorkspace, applyAction } from '../shared/model.js';
import { briefingDefaults, briefingWindow, selectBriefing, muteTopic, visibleReels } from '../shared/briefing.js';

const now = new Date('2026-10-01T18:31:00Z');
function item(id, hours = 1, source = 'DEV') {
  return { id, source, title: 'React ' + id, url: 'https://example.org/' + id,
    timestamp: new Date(+now - hours * 3600000).toISOString() };
}
test('local midnight, one lead per event, source cap and earlier context', () => {
  const state = newWorkspace('Asia/Kolkata');
  state.preferences.feed = { topics: ['React'] };
  const result = selectBriefing([{ ...item('a'), storyId:'1' }, { ...item('b'), storyId:'1' }, item('c'),
    item('d'), item('e',25,'Blog'),item('f',36,'News')], state, now);
  assert.equal(result.day, '2026-10-02');
  assert.deepEqual(result.stories.map(row => row.article.id), ['a','c','e']);
  assert.match(result.stories[0].stamp, /Oct/);
  assert.ok(result.stories[2].older);
  assert.deepEqual(state.articles, {});
});
test('no updates for undated, stale, observed, future, muted or hidden stories', () => {
  let state = newWorkspace();
  state.articles.h = { hidden: true };
  state.articles.r = { read: true };
  assert.equal(selectBriefing([item('h'),item('r'),item('x',-1),item('y',73),
    {...item('z'),timestampKind:'observed'}, {...item('a'),timestamp:null}], state, now, true).stories.length, 0);
  state = applyAction(state, muteTopic(state,'React')).state;
  assert.equal(selectBriefing([item('a')],state,now).stories.length,0);
  assert.deepEqual(visibleReels([item('a')],state,'latest'),[]);
  assert.equal(visibleReels([item('a')],state,'saved').length,1);
});
test('preferences validate and filter independently of device consent', () => {
  const action = { type: 'briefing-preferences', ...briefingDefaults, topics:['Rust'] };
  assert.throws(() => applyAction(newWorkspace(), {...action,time:'24:01'}));
  const {state} = applyAction(newWorkspace(),action);
  assert.equal(selectBriefing([item('a')],state,now).stories.length,0);
  assert.equal(briefingWindow(state.preferences,now),null);
});
test('overnight quiet hours, bounded TTL, missing and repeated DST hours', () => {
  const window = (time, date, options = {}) => briefingWindow({timezone:'America/New_York',
    briefing:{...briefingDefaults,enabled:true,time,...options}},new Date(date));
  assert.equal(window('23:01','2026-01-02T04:02Z'),null);
  assert.equal(window('06:50','2026-01-02T11:52Z'),null);
  assert.equal(window('21:55','2026-01-02T02:57:15Z').ttl,165);
  assert.equal(window('09:00','2026-01-02T14:15Z'),null);
  const all = {quietEnd:'22:00'};
  assert.equal(window('23:55','2026-01-02T04:59:45Z',all).ttl,15);
  assert.equal(window('02:30','2026-03-08T07:30Z',all),null);
  assert.equal(window('01:30','2026-11-01T05:31Z',all).day,window('01:30','2026-11-01T06:31Z',all).day);
});


test('a hidden evidence source cannot supply an excerpt or learning prompt', () => {
  const state = newWorkspace();
  const story = {...item('lead'),related:[item('other')],brief:{sourceArticleIds:['other'],
    summary:'Permitted quote',developerImpact:'Test a new feature',learningSuggestion:'Build a demo'}};
  const edition = () => selectBriefing([story],state,now);
  assert.equal(edition().suggestion,'Build a demo');
  state.articles.other = { hidden:true };
  assert.equal(edition().stories[0].brief,null);
  assert.notEqual(edition().suggestion,'Build a demo');
});
