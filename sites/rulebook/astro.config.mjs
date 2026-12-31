import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import { fileURLToPath } from 'node:url';

// The new Rulebook (2 Dec 2026), on the family system beside Alpha. Its tested logic (the ledger, accounting, gate, plan, screens and
// editions) stays in apps/lockedfree/src/lib and is imported unchanged as @rb; the data it reads stays in apps/lockedfree/ledger and feed.
// Every page is static; the Gate, the Plan and live prices are islands. Served by the same Worker (apps/lockedfree/worker.js).
const APP = fileURLToPath(new URL('../../apps/lockedfree/', import.meta.url));
process.env.RULEBOOK_DATA_DIR ||= `${APP}ledger`;
process.env.RULEBOOK_FEED_DIR ||= `${APP}feed`;
export default defineConfig({
  site: 'https://lockedfree.askakshay.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  // 31 Dec 2026 (owner: "lighter versions"): Preact with React compat, as Alpha since 6 Dec. The islands' source is unchanged;
  // only the runtime under them shrank (ReactDOM's client chunk was 53 KB gzip of a 113 KB home).
  integrations: [preact({ compat: true })],
  vite: {
    build: { assetsInlineLimit: 0 },
    resolve: { alias: { '@rb': `${APP}src/lib`, '@rbapp': `${APP}src/app`, '@rbledger': `${APP}ledger` } },
    server: { fs: { allow: [APP, fileURLToPath(new URL('..', import.meta.url))] } },
  },
});
