// Draws relics to a PNG to look at (docs/RELIC-ART.md): `node scripts/relics/render.mjs <out.png> <id> [id ...]`.
// Each relic gets a row: the icon at true size (44 px) on the effects bar's porphyry and the reward pick's lapis, the
// same four times larger, and the card's 96 px. Uses playwright-core's Chromium (or CHROME_PATH).
/* global process, console */
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [out, ...ids] = process.argv.slice(2);
if (!out || !ids.length) {
  console.error('usage: node scripts/relics/render.mjs <out.png> <id> [id ...]');
  process.exit(1);
}
const r = await build({
  entryPoints: [join(here, 'render.ts')],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2022',
});
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;padding:16px;background:#0c1129;color:#e0d9c2;font:14px/1.3 Georgia,serif}
.row{margin:0 0 18px}.label{margin:0 0 6px;color:#e2c681}
.pics{display:flex;gap:16px;align-items:center}
</style></head><body><div id="root"></div>
<script>window.RELIC_IDS=${JSON.stringify(ids)}</script><script>${js}</script></body></html>`;
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
);
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setContent(html);
  await page.waitForTimeout(150);
  await page.screenshot({ path: resolve(out), fullPage: true });
  if (errors.length) console.error(errors.join('\n'));
  console.log(
    `${resolve(out)}: ${ids.length} relic(s)${errors.length ? ', with errors above' : ''}`,
  );
} finally {
  await browser.close();
}
