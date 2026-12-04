import preact from '@preact/preset-vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';

/**
 * Dev server only: the tree editor (tree-editor.html) saves its patch through here: the hand-written tree's to
 * src/data/passives/edits.json, the old generated tree's (tree-editor.html?tree=old) to src/data/tree/treeEdits.json.
 */
function treeEditSave(): Plugin {
  return {
    name: 'tree-edit-save',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__tree-edits', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('POST only');
          return;
        }
        const next = new URL(req.url ?? '', 'http://x').searchParams.get('tree') !== 'old';
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          try {
            const patch = JSON.parse(body) as { version?: number };
            if (patch.version !== 1) throw new Error('not a tree edit file');
            writeFileSync(
              resolve(
                import.meta.dirname,
                next ? 'src/data/passives/edits.json' : 'src/data/tree/treeEdits.json',
              ),
              JSON.stringify(patch, null, 2) + '\n',
            );
            res.end('ok');
          } catch (e) {
            res.statusCode = 400;
            res.end(String(e));
          }
        });
      });
    },
  };
}

/** The commit a build was made from (`GITHUB_SHA`, set by the deploy workflow and the itch.io build); `local` otherwise. */
const BUILD_ID = process.env.GITHUB_SHA?.slice(0, 7) ?? 'local';

/**
 * The Gold Leaf painter's version: a hash of its source and the ramps. The paintings players keep between sessions
 * (src/ui/leaf/store.ts) are dropped when it changes, and kept across deploys that do not touch the painter.
 */
const LEAF_VERSION = (() => {
  const h = createHash('sha1');
  const dir = resolve(import.meta.dirname, 'src/ui/leaf');
  // The folders under it too (the relic drawings, src/ui/leaf/relics): a changed drawing must not show stale.
  for (const f of readdirSync(dir, { recursive: true })
    .map((f) => String(f).replaceAll('\\', '/'))
    .filter((f) => f.endsWith('.ts'))
    .sort())
    h.update(f).update(readFileSync(resolve(dir, f)));
  h.update(readFileSync(resolve(import.meta.dirname, 'src/data/palette.ts')));
  return h.digest('hex').slice(0, 10);
})();

/**
 * `version.json` beside the game: `{"build":"<id>"}`, which a tab open on an older build fetches to learn that a newer one is out
 * (`src/update.ts`). Written into `dist/` by the build; the dev server answers `local`, so the check is a no-op there.
 */
function buildVersion(): Plugin {
  return {
    name: 'build-version',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ build: BUILD_ID }) + '\n',
      });
    },
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify({ build: BUILD_ID }) + '\n');
      });
    },
  };
}

export default defineConfig({
  plugins: [preact(), treeEditSave(), buildVersion()],
  // Relative asset paths so `dist/` works when hosted under a sub-path (e.g. GitHub Pages).
  base: './',
  // The commit a build was made from (set by the deploy workflow), so run statistics can be told apart by balance version.
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
    __LEAF_VERSION__: JSON.stringify(LEAF_VERSION),
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  // Pre-bundle Preact and its hooks together so the dev server never serves two copies.
  optimizeDeps: { include: ['preact', 'preact/hooks', 'preact/jsx-runtime', 'phaser'] },
  build: {
    // Phaser alone is ~1.2 MB minified; don't warn about the engine chunk.
    chunkSizeWarningLimit: 2000,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    // The timing tests (the sim speed floors) need cores to themselves: on a machine with many cores, one worker per core
    // starves them. Eight is as fast overall.
    maxWorkers: 8,
    // Many tests play whole bot campaigns: a second or two here, several times that on a slow or busy machine.
    testTimeout: 60000,
  },
});
