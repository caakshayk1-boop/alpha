import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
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
  // 31 Dec 2026: back on React after one morning on Preact. On the owner's iPhone, taps on the home's rows did nothing
  // under Preact (Chrome was fine); React is what these islands ran on, tapped, before that day.
  integrations: [react()],
  vite: {
    build: { assetsInlineLimit: 0 },
    resolve: { alias: { '@rb': `${APP}src/lib`, '@rbapp': `${APP}src/app`, '@rbledger': `${APP}ledger` } },
    server: { fs: { allow: [APP, fileURLToPath(new URL('..', import.meta.url))] } },
  },
});
