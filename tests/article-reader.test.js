import test from 'node:test';
import assert from 'node:assert/strict';
import { articleBlocks, decodeArticleText, readerTakeaways, readerPracticeNote } from '../shared/article-reader.js';
import { applyAction, newWorkspace } from '../shared/model.js';

test('the reader preserves prose, headings, code, lists and safe inline links as text data', () => {
  const body = '<p>A <strong>canonical</strong> <code>&lt;link&gt;</code> &amp; URL.</p>' +
    '<h2>Implementation</h2><pre><code class="language-ts">const url = &quot;/posts&quot;;\nreturn url;</code></pre>' +
    '<li>Test the <a href="/checks">resource</a>.</li><blockquote>Keep redirects.</blockquote>';
  const blocks = articleBlocks(body, 'https://example.com/article');
  assert.deepEqual(blocks.map(block => block.type), ['paragraph', 'heading', 'code', 'list', 'quote']);
  assert.equal(blocks[0].text, 'A canonical <link> & URL.');
  assert.equal(blocks[2].text, 'const url = "/posts";\nreturn url;');
  assert.equal(blocks[2].language, 'ts');
  assert.equal(blocks[3].runs.find(run => run.type === 'a').url, 'https://example.com/checks');
  assert.equal(articleBlocks(Array.from({ length: 12 }, (_, i) => '<p>Paragraph ' + i + '</p>').join('')).length, 12);
  const formatted = articleBlocks('<p>First\n    line<br>Second line.</p><pre class="language-js">one\n  two</pre>');
  assert.equal(formatted[0].text, 'First line\nSecond line.');
  assert.equal(formatted[1].text, 'one\n  two');
  assert.equal(formatted[1].language, 'js');
});

test('active upstream markup and unsafe links cannot become reader elements or executable URLs', () => {
  const blocks = articleBlocks('<script><p>secret</p></script><iframe src="https://example.com"><p>frame</p></iframe>' +
    '<svg><text>drawing</text></svg><p onclick="bad()">Read <a href="jav&#x61;script:alert(1)">this</a>' +
    ' <img src="x" onerror="bad()"> and <code>&lt;script&gt;example&lt;/script&gt;</code></p>', 'https://example.com');
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].runs.find(run => run.type === 'a').url, '');
  assert.equal(blocks[0].text.includes('secret'), false);
  assert.equal(blocks[0].text.includes('frame'), false);
  assert.equal(blocks[0].text.includes('<script>example</script>'), true);
  assert.equal(decodeArticleText('&#x1f680; &#0; &#xD800;'), '🚀  ');
});

test('takeaways use supplied text and the two-question drill creates a valid Vault note', () => {
  const article = { id: 'a'.repeat(28), title: 'Canonical URLs', url: 'https://example.com/post', description: 'Use canonical URLs. Test link helpers.' };
  assert.deepEqual(readerTakeaways(article, []), ['Use canonical URLs.', 'Test link helpers.']);
  assert.deepEqual(readerTakeaways({ ...article, description: '' }, articleBlocks('<p>Author takeaway.</p>')), ['Author takeaway.']);
  const action = readerPracticeNote(article, ' Resolve the slug. ', ' Check a missing slug. ');
  const { state } = applyAction(newWorkspace(), action);
  assert.equal(state.notes[0].body, 'Application\nResolve the slug.\n\nTrade-off or edge case\nCheck a missing slug.');
  assert.equal(state.notes[0].url, article.url);
});
