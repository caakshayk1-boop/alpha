import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';

// The new Alpha (1 Dec 2026): every page is static HTML built from the day's data; live prices, search and the screen's filters are small
// islands. Deployed as Cloudflare Workers static assets beside the API Worker, on alpha.askakshay.com.
// Phase 4 perf (6 Dec 2026): the islands run on Preact with React compat instead of ReactDOM — the
// ReactDOM renderer chunk alone was 176KB raw of the ~254KB home route, over the family's 200KB/route
// budget before any island code. Compat keeps every island's source and behaviour unchanged; only the
// runtime underneath them shrank. Tripwire/Rulebook keep @astrojs/react — this is Alpha's config only.
export default defineConfig({
  site: 'https://alpha.askakshay.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  integrations: [preact({ compat: true })],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  // No data: URLs: the site's CSP allows fonts and images from 'self' only, so small font subsets must ship as files, not inline.
  vite: { build: { assetsInlineLimit: 0 } },
});
