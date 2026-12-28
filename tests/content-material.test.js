import test from 'node:test';
import assert from 'node:assert/strict';
import { articleTextRuns } from '../shared/article-reader.js';
import { muiMarkdownTree } from '../src/markdown.js';

test('reader inline data preserves nested emphasis and links without losing text', () => {
  const runs = [{ text: 'Use ' }, { type: 'strong', children: [{ type: 'em', children: [{ text: 'the invariant' }] }] }, { type: 'link', url: 'https://example.com/guide', children: [{ type: 'code', children: [{ text: 'check()' }] }] }];
  assert.deepEqual(articleTextRuns(runs), [{ text: 'Use ' }, { bold: true, italic: true, text: 'the invariant' }, { url: 'https://example.com/guide', code: true, text: 'check()' }]);
});

test('markdown content retains heading semantics, external link attributes and code metadata', () => {
  const tree = { type: 'root', children: [
    { type: 'element', tagName: 'h1', children: [{ type: 'text', value: 'Assumptions' }] },
    { type: 'element', tagName: 'a', properties: { href: 'https://example.com' }, children: [] },
    { type: 'element', tagName: 'pre', children: [{ type: 'element', tagName: 'code', properties: { className: ['language-js'] }, children: [{ type: 'text', value: 'const value = 1;\n' }] }] },
  ] };
  muiMarkdownTree({ headingStart: 3 })(tree);
  assert.equal(tree.children[0].properties.component, 'h3');
  assert.equal(tree.children[1].properties.rel, 'noopener noreferrer');
  const code = tree.children[2];
  assert.equal(code.children[0].children[0].children[0].value, 'js');
  assert.equal(code.children[0].children[1].children[0].value, '1 lines');
  assert.equal(code.children[1].properties.component, 'pre');
  assert.equal(code.children[1].children[0].children[0].value, 'const value = 1;\n');
});
