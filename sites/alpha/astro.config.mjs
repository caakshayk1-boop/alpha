import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// The new Alpha (1 Dec 2026): every page is static HTML built from the day's data; live prices, search and the screen's filters are small
// React islands. Deployed as Cloudflare Workers static assets beside the API Worker, on alpha.askakshay.com.
export default defineConfig({
  site: 'https://alpha.askakshay.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  integrations: [react()],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  // No data: URLs: the site's CSP allows fonts and images from 'self' only, so small font subsets must ship as files, not inline.
  vite: { build: { assetsInlineLimit: 0 } },
});
