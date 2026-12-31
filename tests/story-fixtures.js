export const source = { id: 'test', name: 'Example', policy: { metadata: true, excerpt: true, ai: true,
  terms: 'https://example.test/license', aiReview: 'fixture only', reviewedAt: '2026-12-25', reviewer: 'fixture', retention: 'archive' } };
export const item = { id: 'a'.repeat(28), title: 'React releases version 19.2 with server rendering improvements',
  timestamp: '2026-12-29T10:00:00Z', timestampKind: 'published', providerId: 'test', source: 'Example',
  description: 'This release may improve server rendering performance for applications using shared caches. Results depend on how many components use the same data.',
  topics: ['React'], categories: ['Frontend Development'], url: 'https://example.test/first' };
export const other = { ...item, id: 'b'.repeat(28), title: 'React ships version 19.2 with server rendering improvements', url: 'https://example.test/second' };
export const selection = { sourceArticleIds: [item.id], sentence: 0, category: item.categories[0], tags: ['React'], action: 'compatibility', confidence: 'supported' };
