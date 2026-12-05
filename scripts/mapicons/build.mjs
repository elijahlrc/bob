// Bundles the map icon mock-up into one page (docs/MAP-ICONS.md): `node scripts/mapicons/build.mjs [out.html]`.
// Refresh the offers first with `npx tsx scripts/mapicons/data.ts > scripts/mapicons/data.json`.
/* global process, console */
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? join(here, 'sheet.out.html');
const r = await build({
  entryPoints: [join(here, 'sheet.ts')],
  bundle: true,
  write: false,
  outdir: join(here, 'out'),
  format: 'iife',
  target: 'es2022',
  minify: true,
  loader: { '.woff2': 'dataurl', '.woff': 'dataurl' },
  // The page keeps no paintings between visits (store.ts asks whether it is a dev build).
  define: { 'import.meta.env.DEV': 'true', __LEAF_VERSION__: '"mock"' },
});
const js = r.outputFiles
  .find((f) => f.path.endsWith('.js'))
  .text.replace(/<\/script/g, '<\\/script');
const css = r.outputFiles.find((f) => f.path.endsWith('.css')).text;
const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Next Map Icons</title>
<style>${css}</style>
</head>
<body>
<div id="page"></div>
<script>${js}</script>
</body>
</html>
`;
writeFileSync(out, page);
console.log(`${out}: ${Math.round(page.length / 1024)} KB`);
