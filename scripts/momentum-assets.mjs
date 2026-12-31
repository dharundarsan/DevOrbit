// Run with node scripts/momentum-assets.mjs after changing the master path.
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import { logoPath, momentum } from '../shared/momentum.js';

const asset = name => new URL('../mobile app/assets/' + name + '.png', import.meta.url);
const svg = (fill, width, style = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 72" width="${width}" height="${width * .72}">${style}<path fill="${fill}" d="${logoPath}"/></svg>`;
await writeFile(new URL('../public/devorbit.svg', import.meta.url),
  svg(momentum.light.mark, 100, '<style>@media(prefers-color-scheme:dark){path{fill:' + momentum.dark.mark + '}}</style>') + '\n');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  for (const [name, size, background, fill] of [
    ['icon', 672, momentum.light.mark, '#ffffff'],
    ['adaptive-icon', 540, 'transparent', '#ffffff'],
    ['splash-light', 960, 'transparent', momentum.light.mark],
    ['splash-dark', 960, 'transparent', momentum.dark.mark],
  ]) {
    await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${background}">${svg(fill, size)}</body>`);
    await page.screenshot({ path: fileURLToPath(asset(name)), omitBackground: true });
  }
} finally {
  await browser.close();
}
