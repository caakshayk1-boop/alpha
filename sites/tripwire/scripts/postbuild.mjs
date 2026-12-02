// After `astro build`: carry the data files other services read from tripwire.askakshay.com/data/ (Alpha's family Worker, the deploy's own
// freshness check, the Desk's watch rules). They are written by the existing data step, apps/tripwire/build.mjs (run first: npm run tripwire:build),
// so their contents and checks are unchanged. Then the sitemap and a release stamp.
import { cpSync, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
const dist = new URL('../dist/', import.meta.url).pathname, repo = new URL('../../../', import.meta.url).pathname;
const old = join(repo, 'apps/tripwire/dist/data');
if (existsSync(old)) cpSync(old, join(dist, 'data'), { recursive: true });
else if (process.env.CI) { console.error('postbuild: apps/tripwire/dist/data is missing; run npm run tripwire:build first'); process.exit(1); }
else console.warn('postbuild: apps/tripwire/dist/data is missing (local build); /data/ will be empty');
const pages = []; const walk = (d, base = '') => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (!['_astro', 'data'].includes(n)) walk(p, `${base}${n}/`); } else if (n === 'index.html') pages.push(base); } }; walk(dist);
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.sort().map((p) => `<url><loc>https://tripwire.askakshay.com/${p}</loc></url>`).join('\n')}\n</urlset>\n`);
let commit = ''; try { commit = execSync('git rev-parse HEAD', { cwd: repo }).toString().trim(); } catch { commit = process.env.GITHUB_SHA ?? ''; }
writeFileSync(join(dist, 'build.json'), JSON.stringify({ commit, built_at: new Date().toISOString(), site: 'tripwire', generation: 'astro-2026-12', pages: pages.length }) + '\n');
console.log(`postbuild: ${pages.length} pages, data ${existsSync(old) ? 'copied' : 'absent'}, build ${commit.slice(0, 7) || 'unknown'}`);
