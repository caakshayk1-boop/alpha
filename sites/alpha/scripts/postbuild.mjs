// After `astro build`: carry over the data files other sites and bots read from alpha.askakshay.com (they live in the repo's public/ and
// are written by the nightly jobs), write the sitemap, and stamp the release so the deploy guard can read the live commit.
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { auditSeo, SITEMAP_ORIGINS, writePublicSitemap } from '../../packages/ui/src/seo-sitemap.mjs';
import { writeHealth } from '../../packages/ui/src/health.mjs';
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
const pages = writePublicSitemap(dist, SITEMAP_ORIGINS.alpha, { skip: ['_astro','c','v1','og','icons','data','watchlist','journal','offline','markets','overview','map','rotation','flows','brief','news','board'] });
auditSeo(dist, SITEMAP_ORIGINS.alpha, { requiredPaths: ['/reads/spotlight/nhpc-2026-12-03/'], protectedPaths: ['/404.html','/watchlist/'] });
let commit = ''; try { commit = execSync('git rev-parse HEAD', { cwd: repo }).toString().trim(); } catch { commit = process.env.GITHUB_SHA ?? ''; }
const built_at = new Date().toISOString();
writeFileSync(join(dist, 'build.json'), JSON.stringify({ commit, built_at, site: 'alpha', generation: 'astro-2026-12', pages: pages }) + '\n');
// The health stamp rides the same commit and clock as build.json; its data date is the screen's own
// as-of, read from the summary this build just published (absent locally only if the data step did not run).
let data_as_of = null; try { data_as_of = JSON.parse(readFileSync(join(dist, 'data/summary.json'), 'utf8')).as_of ?? null; } catch { data_as_of = null; }
writeHealth(dist, { site: 'alpha', commit, built_at, data_as_of });
console.log(`postbuild: ${pages} pages in the sitemap, build ${commit.slice(0, 7) || 'unknown'}`);
