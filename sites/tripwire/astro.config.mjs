import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import react from '@astrojs/react';

// The new Tripwire (2 Dec 2026), on the family system beside Alpha and Rulebook. Its job is the rules: what fired at the close, the paper
// book and the public record. Its tested logic (apps/tripwire/src: the ledger view, the auto book, the scoreboard, the rules) and its
// nightly ledger (apps/tripwire/ledger) are imported unchanged as @tw and @twledger. Every page is static; the Worker is the same one.
// React joined on 5 Dec 2026 for one island — the per-name book chart (the family's shared chart
// is a React component, and the book's levels and markers are drawn by it, as on Alpha and Rulebook).
const APP = fileURLToPath(new URL('../../apps/tripwire/', import.meta.url));
process.env.TRIPWIRE_APP ||= APP;
export default defineConfig({
  site: 'https://tripwire.askakshay.com',
  output: 'static',
  trailingSlash: 'always',
  // 31 Dec 2026: back on React after one morning on Preact. On the owner's iPhone, taps on the home's rows did nothing
  // under Preact (Chrome was fine); React is what these islands ran on, tapped, before that day.
  integrations: [react()],
  build: { format: 'directory', inlineStylesheets: 'never' },
  vite: {
    build: { assetsInlineLimit: 0 },
    resolve: { alias: { '@tw': `${APP}src`, '@twledger': `${APP}ledger` } },
    server: { fs: { allow: [APP, fileURLToPath(new URL('..', import.meta.url))] } },
  },
});
