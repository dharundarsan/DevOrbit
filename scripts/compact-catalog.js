// Most catalog rows repeat the same words in the title and two URL slugs.
// Store exceptions verbatim so punctuation and provider-specific URLs survive.
function titleSlug(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function compactCatalog(data) {
  const topics = Object.fromEntries(Object.entries(data.topics).map(([topic, rows]) => [
    topic, rows.map(([id, title, difficulty, slug, mask]) => {
      const row = [title, difficulty, mask];
      if (id !== titleSlug(title) || slug !== id) row.push(id);
      if (slug !== id) row.push(slug);
      return row;
    })
  ]));
  return `const data = ${JSON.stringify({ ...data, topics })};
${titleSlug.toString()}
for (const [topic, rows] of Object.entries(data.topics)) {
  data.topics[topic] = rows.map(([title, difficulty, mask, id = titleSlug(title), slug = id]) =>
    [id, title, difficulty, slug, mask]);
}
export default data;`;
}
