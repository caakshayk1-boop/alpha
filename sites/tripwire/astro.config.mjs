import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import preact from '@astrojs/preact';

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
  // 31 Dec 2026 (owner: "lighter versions"): Preact with React compat, as Alpha since 6 Dec. The islands' source is unchanged;
  // only the runtime under them shrank (ReactDOM's client chunk was 53 KB gzip of a 113 KB home).
  integrations: [preact({ compat: true })],
  build: { format: 'directory', inlineStylesheets: 'never' },
  vite: {
    build: { assetsInlineLimit: 0 },
    resolve: { alias: { '@tw': `${APP}src`, '@twledger': `${APP}ledger` } },
    server: { fs: { allow: [APP, fileURLToPath(new URL('..', import.meta.url))] } },
  },
});
