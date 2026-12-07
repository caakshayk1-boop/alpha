// The family route matrix (blueprint Phase 0, playbook §21 availability): the permanent guard behind the
// routes the reader actually navigates. Run after a site's build, as the last step of its `check` script:
//   node ../scripts/route-matrix.mjs <alpha|tripwire|rulebook>
// The primary routes are enumerated from the site's OWN built navigation — the tab bar rendered on the
// home page, plus home itself and the legal pages the footer links — never from a list kept here, so a
// renamed or added destination is guarded the day it ships. For every primary route this asserts:
//   - the route resolves to a built page (the static host's 200);
//   - the page carries exactly one <h1>;
//   - no internal link or asset on the page points at a route that is not built (redirect sources in
//     _redirects count as answered, as in the sites' own checks);
// and that the build's health stamp shipped, parses, and agrees with build.json (one release, two stamps).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const site = process.argv[2];
if (!['alpha', 'tripwire', 'rulebook'].includes(site)) { console.error('usage: node route-matrix.mjs <alpha|tripwire|rulebook>'); process.exit(2); }
const dist = new URL(`../${site}/dist/`, import.meta.url).pathname;
const fail = [];
const file = (p) => { const f = join(dist, decodeURIComponent(p)); return p.endsWith('/') ? join(f, 'index.html') : f; };

if (!existsSync(file('/'))) { console.error(`${site}: dist/index.html is missing — run the build first`); process.exit(1); }
const home = readFileSync(file('/'), 'utf8');

/* Primary routes, from the built navigation itself. */
const tabBlock = home.match(/<nav\b[^>]*\bclass="tabbar-m"[\s\S]*?<\/nav>/)?.[0] ?? '';
if (!tabBlock) fail.push('home page renders no tab bar to enumerate routes from');
const tabRoutes = [...tabBlock.matchAll(/href="(\/[^"#?]*)/g)].map((m) => m[1]);
const legalRoutes = [...home.matchAll(/href="(\/(?:privacy|terms)\/)"/g)].map((m) => m[1]);
const routes = [...new Set(['/', ...tabRoutes, ...legalRoutes])];

const redirects = (existsSync(join(dist, '_redirects')) ? readFileSync(join(dist, '_redirects'), 'utf8') : '')
  .split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/)[0]);

let links = 0;
for (const route of routes) {
  if (!existsSync(file(route))) { fail.push(`${route} is a primary route but is not built`); continue; }
  const html = readFileSync(file(route), 'utf8');
  const h1 = (html.match(/<h1[\s>]/g) ?? []).length;
  if (h1 !== 1) fail.push(`${route} carries ${h1} <h1> elements, not exactly one`);
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const u = m[1]; links++;
    if (u.startsWith('/api/') || u.startsWith('/cdn-cgi/') || redirects.includes(u)) continue;
    if (!existsSync(file(u)) && !existsSync(file(u + '/'))) fail.push(`${route} links to ${u}, which is not built`);
  }
}

/* The health stamp: shipped, parseable, and consistent with the release stamp beside it. */
let health = null;
try { health = JSON.parse(readFileSync(join(dist, 'health.json'), 'utf8')); } catch { fail.push('/health.json is missing or does not parse'); }
if (health) {
  if (health.status !== 'ok') fail.push(`/health.json reports status "${health.status}", not "ok"`);
  if (health.site !== site) fail.push(`/health.json names site "${health.site}", not "${site}"`);
  let build = null;
  try { build = JSON.parse(readFileSync(join(dist, 'build.json'), 'utf8')); } catch { fail.push('/build.json is missing or does not parse'); }
  if (build) {
    if (health.commit !== build.commit) fail.push('/health.json and /build.json disagree on the commit');
    if (health.built_at !== build.built_at) fail.push('/health.json and /build.json disagree on built_at');
  }
  if (health.data_as_of != null && !/^\d{4}-\d{2}-\d{2}$/.test(health.data_as_of)) fail.push(`/health.json data_as_of "${health.data_as_of}" is not a date`);
}

const uniq = [...new Set(fail)];
console.log(`${site}: ${routes.length} primary routes (${routes.join(' ')}), ${links} internal links checked`);
if (uniq.length) { console.error(uniq.slice(0, 40).join('\n')); console.error(`${uniq.length} problems`); process.exit(1); }
console.log(`${site}: route matrix green — every primary route built, one h1 each, no dead links, health stamp consistent`);
