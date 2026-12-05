// After `astro build`: stamp the release so a deploy can be traced to its commit.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { auditSeo, SITEMAP_ORIGINS } from '../../packages/ui/src/seo-sitemap.mjs';
import { writeHealth } from '../../packages/ui/src/health.mjs';
import { execSync } from 'node:child_process';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const repo = fileURLToPath(new URL('../../../', import.meta.url));
auditSeo(dist, SITEMAP_ORIGINS.rulebook, { requiredPaths: ['/record/'], allowEmpty: process.env.RULEBOOK_DEMO === '1', protectedPaths: ['/terminal/','/editions/','/404.html'] });
let commit = ''; try { commit = execSync('git rev-parse HEAD').toString().trim(); } catch { commit = process.env.GITHUB_SHA ?? ''; }
const built_at = new Date().toISOString();
writeFileSync(new URL('../dist/build.json', import.meta.url), JSON.stringify({ commit, built_at, site: 'rulebook', generation: 'astro-2026-12' }) + '\n');
// The health stamp rides the same commit and clock as build.json; its data date is the ledger's own
// as-of, read from the same ledger file the site itself is built from.
let data_as_of = null; try { data_as_of = JSON.parse(readFileSync(join(repo, 'apps/lockedfree/ledger/ledger.json'), 'utf8')).as_of ?? null; } catch { data_as_of = null; }
writeHealth(dist, { site: 'rulebook', commit, built_at, data_as_of });
console.log(`postbuild: build ${commit.slice(0, 7) || 'unknown'}`);
