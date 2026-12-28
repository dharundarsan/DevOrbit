import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { compactCatalog } from '../scripts/compact-catalog.js';

const root = resolve(import.meta.dirname, '..');

test('web practice catalog preserves every problem, provider slug and collection membership', async () => {
  const source = await readFile(resolve(root, 'shared/neetcode.json'), 'utf8');
  const data = JSON.parse(source);
  const code = compactCatalog(data);
  assert.ok(code.length < JSON.stringify(data).length * 0.7);
  const module = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
  assert.deepEqual(module.default, data);
});
async function sources(folder) {
  const files = [];
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (entry.name === 'fonts') continue;
    const path = resolve(folder, entry.name);
    if (entry.isDirectory()) files.push(...await sources(path));
    else if (['.js', '.jsx', '.json', '.css'].includes(extname(path))) files.push(path);
  }
  return files;
}

test('web icon subset includes every known icon name referenced by app/shared sources', async () => {
  const manifest = JSON.parse(await readFile(resolve(root, 'shared/assets/fonts/web/icons.json'), 'utf8'));
  const available = new Set(manifest.available), included = new Set(manifest.included);
  const files = [...await sources(resolve(root, 'src')), ...await sources(resolve(root, 'shared'))];
  const missing = new Set();
  for (const file of files) {
    const text = await readFile(file, 'utf8');
    for (const [name] of text.matchAll(/[a-z][a-z0-9_]*/g)) {
      if (available.has(name) && !included.has(name)) missing.add(name);
    }
  }
  assert.deepEqual([...missing], [], 'Regenerate web fonts with scripts/build-web-fonts.py after adding icons.');
  const iconFont = resolve(root, 'shared/assets/fonts/web/MaterialSymbols.woff2');
  const buffer = await readFile(iconFont);
  assert.equal(buffer.toString('ascii', 0, 4), 'wOF2');
  assert.ok((await stat(iconFont)).size < 60000, 'Keep the icon subset below 60 KB.');
});

test('route registry and planning clock do not eagerly import the multi-screen learning barrel', async () => {
  const shell = await readFile(resolve(root, 'src/main.jsx'), 'utf8');
  assert.doesNotMatch(shell, /(?:from\s*|import\()['"]\.\/learning\.jsx/);
  assert.match(shell, /from ['"]\.\/planning-clock\.js['"]/);
  const clock = await readFile(resolve(root, 'src/planning-clock.js'), 'utf8');
  assert.doesNotMatch(clock, /@mui|\.jsx/);
});
