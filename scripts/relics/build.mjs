// Bundles the relic art review sheet into one page (docs/RELIC-ART.md): `node scripts/relics/build.mjs <out.html>`.
/* global process, console */
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? join(here, 'sheet.out.html');
const r = await build({
  entryPoints: [join(here, 'sheet.ts')],
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2022',
  minify: true,
});
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const page = readFileSync(join(here, 'sheet.html'), 'utf8').replace('/*SHEET*/', () => js);
writeFileSync(out, page);
console.log(`${out}: ${Math.round(page.length / 1024)} KB`);
