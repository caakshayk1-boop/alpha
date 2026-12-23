// Radar has no build step of its own, so it carries a built copy of the family's chart and position summary. Run from this repository, with the
// Radar checkout as the argument:  node scripts/build-radar-chart.mjs ../radar-design/apps/radar/dist
// It writes power-chart.mjs and power-chart.css there. Never edit those two by hand.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const out = process.argv[2]; if (!out) { console.error('Give the path of Radar\'s dist folder.'); process.exit(1); }
const sites = fileURLToPath(new URL('../sites/', import.meta.url)), note = 'Built from sites/packages/ui/src/power-chart and position in the main branch by scripts/build-radar-chart.mjs. Do not edit.';
execFileSync('npx', ['--no-install', 'esbuild', '../scripts/radar-chart-entry.ts', '--bundle', '--format=esm', '--minify', '--target=es2022', `--banner:js=// ${note}`, `--outfile=${out}/power-chart.mjs`, '--log-level=warning'], { cwd: sites, stdio: 'inherit' });
const sheet = (name) => readFileSync(new URL(`../sites/packages/ui/src/${name}.css`, import.meta.url));
const css = execFileSync('npx', ['--no-install', 'esbuild', '--loader=css', '--minify'], { cwd: sites, input: Buffer.concat([sheet('power-chart'), sheet('position')]) });
const radar = new URL('./radar-chart.css', import.meta.url);
writeFileSync(`${out}/power-chart.css`, `/* ${note} */\n${css}${readFileSync(radar, 'utf8')}`);
