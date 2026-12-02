// The old Next.js Alpha's test gates (a11y, visual, integrity) still exercise ./out through the Worker. Since 2 Dec 2026 wrangler.jsonc
// serves the new Alpha (sites/alpha/dist), so these gates start `wrangler dev` with a copy of it that points the assets back at ./out.
import { readFileSync, writeFileSync } from 'node:fs';
export function legacyConfig() {
  const path = '.wrangler-legacy.jsonc';
  const src = readFileSync('wrangler.jsonc', 'utf8');
  const out = src.replace(/"directory":\s*"\.\/sites\/alpha\/dist"/, '"directory": "./out"');
  if (out === src) throw new Error('wrangler.jsonc: assets directory not found; update scripts/legacy-config.mjs');
  writeFileSync(path, out);
  return path;
}
