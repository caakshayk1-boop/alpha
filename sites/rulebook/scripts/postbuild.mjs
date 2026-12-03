// After `astro build`: stamp the release so a deploy can be traced to its commit.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { auditSeo, SITEMAP_ORIGINS } from '../../packages/ui/src/seo-sitemap.mjs';
import { execSync } from 'node:child_process';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
auditSeo(dist, SITEMAP_ORIGINS.rulebook, { requiredPaths: ['/record/'], allowEmpty: process.env.RULEBOOK_DEMO === '1', protectedPaths: ['/terminal/','/editions/','/404.html'] });
let commit = ''; try { commit = execSync('git rev-parse HEAD').toString().trim(); } catch { commit = process.env.GITHUB_SHA ?? ''; }
writeFileSync(new URL('../dist/build.json', import.meta.url), JSON.stringify({ commit, built_at: new Date().toISOString(), site: 'rulebook', generation: 'astro-2026-12' }) + '\n');
console.log(`postbuild: build ${commit.slice(0, 7) || 'unknown'}`);
