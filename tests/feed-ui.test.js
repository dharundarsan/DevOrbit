import test from 'node:test';
import assert from 'node:assert/strict';
import { newWorkspace, applyAction } from '../shared/model.js';
import { articleOptions, selectFeedArticles, feedSummary, rankFeed, studyCard, practiceNote } from '../shared/feed.js';

const story = { id: 'abc', title: 'Cache invalidation', topics: ['databases'], source: 'DEV Community',
  url: 'https://example.com/cache', timestamp: '2026-12-24T09:00:00Z', minutes: 4, description: 'Choose a cache lifetime.' };

test('guest Saved and Read retain stories outside the live feed and respect filters', () => {
  const state = newWorkspace('UTC');
  state.articles[story.id] = { saved: true, read: true, story: articleOptions(story).story };
  state.articles.other = { read: true, story: { ...story, id: 'other' } };
  state.events['read:abc'] = { at: '2026-12-24T10:00:00Z' };
  state.events['read:other'] = { at: '2026-12-24T11:00:00Z' };
  assert.deepEqual(selectFeedArticles(state, [], { mode: 'saved', guest: true }), [state.articles.abc.story]);
  assert.deepEqual(selectFeedArticles(state, [], { mode: 'saved', guest: true, query: 'DATAbases' }), [state.articles.abc.story]);
  assert.equal(selectFeedArticles(state, [], { mode: 'saved', guest: true, source: 'Hacker News' }).length, 0);
  assert.equal(selectFeedArticles(state, [], { mode: 'saved', guest: false }).length, 0);
  assert.deepEqual(selectFeedArticles(state, [], { mode: 'read', guest: true }).map(item => item.id), ['other', 'abc']);
  state.articles.abc.hidden = true;
  assert.equal(selectFeedArticles(state, [story], { mode: 'latest' }).length, 0);
  assert.equal(selectFeedArticles(state, [story], { mode: 'saved' }).length, 1);
});

test('For you boosts selected interests without changing source records or Latest order', () => {
  const unrelated = { ...story, id: 'other', title: 'React components', topics: ['react'] };
  const input = [story, unrelated];
  assert.equal(rankFeed(input, ['databases'], ['react'])[0].article.id, 'other');
  assert.deepEqual(input, [story, unrelated]);
  assert.equal(rankFeed(input, [], [])[0].article.id, 'abc');
  const tail = { ...story, title: 'Tail latency in production', topics: [] };
  const ai = { ...story, id: 'ai', title: 'Building AI-assisted tools', topics: [] };
  const ranked = rankFeed([tail, ai], [], ['AI']);
  assert.equal(ranked[0].article.id, 'ai');
  assert.equal(ranked[1].match, undefined);
});

test('feed totals use workspace dates, practice saves a note, and revision saves a valid card', () => {
  const now = new Date('2026-12-24T23:30:00Z');
  let state = newWorkspace('Asia/Kolkata');
  state.events['read:abc'] = { day: '2026-12-25', at: now.toISOString() };
  state.events['read:old'] = { day: '2026-11-30', at: '2026-11-30T12:00:00Z' };
  state = applyAction(state, practiceNote(story, ' Use a short TTL. '), { now }).state;
  assert.equal(state.notes[0].body, 'Use a short TTL.');
  assert.equal(state.notes[0].url, story.url);
  state = applyAction(state, studyCard(story), { now }).state;
  const summary = feedSummary(state, [story], now);
  assert.equal(summary.today, 1);
  assert.equal(summary.month, 1);
  assert.equal(summary.revisions, 1);
  assert.equal(summary.minutes, 4);
  assert.equal(state.cards[0].due, '2026-12-25');
});
