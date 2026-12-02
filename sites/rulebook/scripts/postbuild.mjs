// After `astro build`: stamp the release so a deploy can be traced to its commit.
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
let commit = ''; try { commit = execSync('git rev-parse HEAD').toString().trim(); } catch { commit = process.env.GITHUB_SHA ?? ''; }
writeFileSync(new URL('../dist/build.json', import.meta.url), JSON.stringify({ commit, built_at: new Date().toISOString(), site: 'rulebook', generation: 'astro-2026-12' }) + '\n');
console.log(`postbuild: build ${commit.slice(0, 7) || 'unknown'}`);
