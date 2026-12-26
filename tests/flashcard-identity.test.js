import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, newWorkspace } from '../shared/model.js';
import { distinctFlashcards } from '../shared/flashcard-identity.js';

test('repeated saves of an identical linked flashcard reuse the card and its schedule', () => {
  const note = applyAction(newWorkspace(), { type: 'note', item: { title: 'Map', body: 'Count values' } });
  const action = { type: 'card', item: { noteId: note.id, front: 'Why a map?', back: 'Count values', topic: 'DSA' } };
  const first = applyAction(note.state, action);
  first.state.cards[0].history.push({ id: 'existing-review' });
  first.state.cards[0].stage = 3;
  first.state.cards[0].due = '2027-04-01';
  const second = applyAction(first.state, action);
  assert.equal(second.id, first.id);
  assert.deepEqual(second.state.cards, first.state.cards);
  assert.equal(applyAction(second.state, { ...action, item: { ...action.item, back: 'A different answer' } }).state.cards.length, 2);
});

test('legacy duplicate display preserves records and chooses the copy with review progress', () => {
  const a = { id: 'a', noteId: 'note', front: 'Question', back: 'Answer\r\nNext', topic: 'Topic', history: [] };
  const b = { ...a, id: 'b', back: ' Answer\nNext ', history: [{ id: 'review' }] };
  const different = { ...a, id: 'c', front: 'Another question' };
  const source = [a, b, different, { ...a, id: 'standalone', noteId: undefined }];
  assert.deepEqual(distinctFlashcards(source).map(card => card.id), ['b', 'c', 'standalone']);
  assert.equal(source.length, 4);
});
