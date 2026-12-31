import assert from 'node:assert/strict';
import { createFingerprintAsync } from '@expo/fingerprint';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

// Verify the consuming packages, including their adapters, when the overrides change.
const result = await createFingerprintAsync(process.cwd(), { platforms: ['android', 'ios'] });
assert(result.hash && result.sources.length);
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => route.abort());
  await page.setContent('<div id="root"></div>');
  await page.addScriptTag({ path: fileURLToPath(new URL('../.expo/svg/preview.js', import.meta.url)) });
  const mark = page.locator('#root svg path');
  await mark.waitFor({ timeout: 5000 }).catch(error => { throw new Error(errors.join(', ') || error.message); });
  assert.equal(await mark.evaluate(el => getComputedStyle(el).fill), 'rgb(107, 56, 212)');
  assert.deepEqual(errors, []);
  console.log('Expo fingerprinting and SVG child selector rendering passed');
} finally {
  await browser.close();
}
