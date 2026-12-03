// The built site's own audit (run after `npm run build`): every page Alpha has still answers, every internal link and asset in
// every page resolves to a built file, and no page shows NaN, undefined, null or [object Object] as text. Exit 1 on any failure.
// The 3 Dec 2026 purge retired the legacy workspaces (/brief/, /markets/, /flows/, /map/, /rotation/, /funds/, /news/,
// /tools/, /calendar/, /research/ and the /company/ finder stub) — they are deliberately absent from this list now;
// their data files (/rotation.json, /signals.json, the /data endpoints) still publish for the family pipeline.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const dist = new URL('../dist/', import.meta.url).pathname;
const fail = [];
const must = ['/', '/screen/', '/company/TCS/', '/reads/', '/compare/', '/watchlist/', '/journal/', '/about/', '/desk/', '/pro/', '/status/', '/privacy/', '/404.html', '/sw.js', '/build.json', '/sitemap.xml', '/universe.json', '/field.json', '/data/summary.json', '/data/compare.json', '/signals.json', '/rotation.json', '/c/TCS.json'];
const file = (p) => { const f = join(dist, decodeURIComponent(p)); return p.endsWith('/') ? join(f, 'index.html') : f; };
for (const p of must) if (!existsSync(file(p))) fail.push(`missing ${p}`);
const redirects = readFileSync(join(dist, '_redirects'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/)[0]);
const pages = [];
const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (n.endsWith('.html')) pages.push(p); } };
walk(dist);
let links = 0;
for (const pg of pages) {
  const html = readFileSync(pg, 'utf8');
  const rel = pg.slice(dist.length - 1);
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
  const bad = text.match(/\b(NaN|undefined|\[object Object\])\b|>\s*null\s*</);
  if (bad) fail.push(`${rel} shows "${bad[0]}"`);
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const u = m[1]; links++;
    if (u.startsWith('/api/') || u.startsWith('/cdn-cgi/') || redirects.includes(u)) continue;
    if (!existsSync(file(u)) && !existsSync(file(u + '/'))) fail.push(`${rel} links to ${u}, which is not built`);
  }
}
// The CSP allows fonts and images from 'self' only: an inlined data: URL in the built CSS would be blocked in production.
for (const n of readdirSync(join(dist, '_astro'))) if (n.endsWith('.css') && /url\(\s*["']?data:/.test(readFileSync(join(dist, '_astro', n), 'utf8'))) fail.push(`_astro/${n} inlines a data: URL, which the CSP blocks`);
// One-page reads must keep the independent seed and the existing publication structure in all feed states.
const reads = readFileSync(file('/reads/'), 'utf8');
const body = reads.match(/<article\b[^>]*class="weekly-spot"[^>]*>[\s\S]*?<\/article>/g) ?? [];
if (body.length !== 1) fail.push('/reads/ should have one lead Spotlight');
const lead = body[0] ?? '';
for (const p of ['<time datetime=', 'class="spot-figures', 'What to check next', '/reads/spotlight/']) {
  if (!lead.includes(p)) fail.push('/reads/ Spotlight omits '+p);
}
if ((lead.match(/href="https:\/\//g) ?? []).length < 3) fail.push('/reads/ Spotlight needs direct evidence links');
for (const marker of ['id="corrections"','id="spotlight-archive"','id="research-spotlight"']) {
  if (!reads.includes(marker)) fail.push('/reads/ must retain '+marker);
}
if (!existsSync(file('/reads/spotlight/nhpc-2026-12-03/'))) fail.push('missing independent NHPC one-page view');
if (reads.includes('aria-label="This edition"') && reads.indexOf('class="weekly-spot"') > reads.indexOf('aria-label="This edition"')) {
  fail.push('/reads/ Spotlight should precede the regular edition');
}
for (const [,article] of reads.matchAll(/<article\b([^>]*id="spotlight-(\d{4}-\d\d-\d\d)"[^>]*)>/g)) {
  if (!/data-spotlight-evidence="[a-f0-9]{64}"/.test(article) || !/data-spotlight-edition="[a-f0-9]{64}"/.test(article)) {
    fail.push('/reads/ dated Spotlight must bind both published hashes');
  }
}
const uniq = [...new Set(fail)];
console.log(`${pages.length} pages, ${links} internal links checked`);
if (uniq.length) { console.error(uniq.slice(0, 40).join('\n')); console.error(`${uniq.length} problems`); process.exit(1); }
console.log('check: all pages present, every internal link resolves, no broken text');
