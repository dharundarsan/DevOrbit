// Preserve internal whitespace: it can be meaningful in code examples.
const text = value => (value || '').replace(/\r\n/g, '\n').trim();
export const linkedCardKey = card => card.noteId ? JSON.stringify([card.noteId, text(card.front), text(card.back), text(card.topic)]) : null;

// Older clients could save the same linked card repeatedly. Present one copy
// without deleting cards or losing any stored review history.
export function distinctFlashcards(cards) {
  const result = [], positions = new Map();
  for (const card of cards) {
    const key = linkedCardKey(card);
    if (!key || !positions.has(key)) {
      if (key) positions.set(key, result.length);
      result.push(card);
    } else {
      const index = positions.get(key);
      if ((card.history?.length || 0) > (result[index].history?.length || 0)) result[index] = card;
    }
  }
  return result;
}
