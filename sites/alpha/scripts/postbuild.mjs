// After `astro build`: carry over the data files other sites and bots read from alpha.askakshay.com (they live in the repo's public/ and
// are written by the nightly jobs), write the sitemap, and stamp the release so the deploy guard can read the live commit.
import { cpSync, existsSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { execSync, execFileSync } from 'node:child_process';
import { join } from 'node:path';
const dist = new URL('../dist/', import.meta.url).pathname, repo = new URL('../../../', import.meta.url).pathname;
// The per-company snapshots (public/c/, git-ignored) and the hub manifest (public/v1/) are written by the old build's shard step; run it
// here so the snapshot the Worker falls back to (/c/<SYM>.json) ships with this build too. In CI a failed shard stops the build.
execFileSync(process.execPath, ['scripts/shard.mjs'], { cwd: repo, stdio: 'inherit' });
for (const f of ['signals.json', 'rotation.json', 'engines.json', 'signal_brief.json', 'v1', 'og', 'c', 'manifest.webmanifest']) {
  const src = join(repo, 'public', f);
  if (existsSync(src)) cpSync(src, join(dist, f), { recursive: true });
}
const pages = [];
const walk = (d, base = '') => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (!['_astro', 'c', 'v1', 'og', 'icons', 'data', 'watchlist', 'journal'].includes(n)) walk(p, `${base}${n}/`); } else if (n === 'index.html') pages.push(base); } };
walk(dist);
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.sort().map((p) => `<url><loc>https://alpha.askakshay.com/${p}</loc></url>`).join('\n')}\n</urlset>\n`);
let commit = ''; try { commit = execSync('git rev-parse HEAD', { cwd: repo }).toString().trim(); } catch { commit = process.env.GITHUB_SHA ?? ''; }
writeFileSync(join(dist, 'build.json'), JSON.stringify({ commit, built_at: new Date().toISOString(), site: 'alpha', generation: 'astro-2026-12', pages: pages.length }) + '\n');
console.log(`postbuild: ${pages.length} pages in the sitemap, build ${commit.slice(0, 7) || 'unknown'}`);
