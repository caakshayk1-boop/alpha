import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import react from '@astrojs/react';

// The one app (Phase B). It builds the system's figures at build time from the same modules the three live sites use,
// so every figure here is the live sites' own: Tripwire through @tw and @twsite, the Rulebook through @rb and @rbsite.
// The user's own ledger stays on the device (src/lib/ledger). Private preview only; see configs/app.json flags and GATES.md.
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TW = `${ROOT}apps/tripwire/`, RB = `${ROOT}apps/lockedfree/`;
process.env.TRIPWIRE_APP ||= TW;
process.env.RULEBOOK_DATA_DIR ||= `${RB}ledger`;
process.env.RULEBOOK_FEED_DIR ||= `${RB}feed`;
export default defineConfig({
  site: 'https://sitout-preview.invalid',
  output: 'static',
  trailingSlash: 'always',
  integrations: [react()],
  build: { format: 'directory', inlineStylesheets: 'never' },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  vite: {
    build: { assetsInlineLimit: 0 },
    resolve: { alias: {
      '@tw': `${TW}src`, '@twledger': `${TW}ledger`,
      '@rb': `${RB}src/lib`, '@rbapp': `${RB}src/app`, '@rbledger': `${RB}ledger`,
      '@twsite': `${ROOT}sites/tripwire/src`, '@rbsite': `${ROOT}sites/rulebook/src`,
    } },
    server: { fs: { allow: [ROOT] } },
  },
});
