// After `astro build`: carry the data files other services read from tripwire.askakshay.com/data/ (Alpha's family Worker, the deploy's own
// freshness check, the Desk's watch rules). They are written by the existing data step, apps/tripwire/build.mjs (run first: npm run tripwire:build),
// so their contents and checks are unchanged. Then the sitemap and a release stamp.
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { auditSeo, SITEMAP_ORIGINS, writePublicSitemap } from '../../packages/ui/src/seo-sitemap.mjs';
import { writeHealth } from '../../packages/ui/src/health.mjs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
const dist = new URL('../dist/', import.meta.url).pathname, repo = new URL('../../../', import.meta.url).pathname;
const old = join(repo, 'apps/tripwire/dist/data');
if (existsSync(old)) cpSync(old, join(dist, 'data'), { recursive: true });
else if (process.env.CI) { console.error('postbuild: apps/tripwire/dist/data is missing; run npm run tripwire:build first'); process.exit(1); }
else console.warn('postbuild: apps/tripwire/dist/data is missing (local build); /data/ will be empty');
const pages = writePublicSitemap(dist, SITEMAP_ORIGINS.tripwire, { skip: ['_astro','data'] });
auditSeo(dist, SITEMAP_ORIGINS.tripwire, { requiredPaths: ['/record/'], protectedPaths: ['/404.html'] });
let commit = ''; try { commit = execSync('git rev-parse HEAD', { cwd: repo }).toString().trim(); } catch { commit = process.env.GITHUB_SHA ?? ''; }
const built_at = new Date().toISOString();
writeFileSync(join(dist, 'build.json'), JSON.stringify({ commit, built_at, site: 'tripwire', generation: 'astro-2026-12', pages: pages }) + '\n');
// The health stamp rides the same commit and clock as build.json; its data date is the nightly screen's
// own as-of, read from the data file copied above (null on a local build where the data step did not run).
let data_as_of = null; try { data_as_of = JSON.parse(readFileSync(join(dist, 'data/screen.json'), 'utf8')).as_of ?? null; } catch { data_as_of = null; }
writeHealth(dist, { site: 'tripwire', commit, built_at, data_as_of });
console.log(`postbuild: ${pages} pages, data ${existsSync(old) ? 'copied' : 'absent'}, build ${commit.slice(0, 7) || 'unknown'}`);
