// The built site's own audit (run after `npm run build`): every page Alpha has still answers, every internal link and asset in
// every page resolves to a built file, and no page shows NaN, undefined, null or [object Object] as text. Exit 1 on any failure.
// The 3 Dec 2026 purge retired the legacy workspaces (/brief/, /markets/, /flows/, /rotation/, /funds/, /news/,
// /tools/, /calendar/, /research/ and the /company/ finder stub) — they are deliberately absent from this list now;
// their data files (/rotation.json, /signals.json, the /data endpoints) still publish for the family pipeline.
// 21 Dec 2026: the market (heat map, overview, rotation, flows, brief, news) is Radar's job. Those addresses 301 to
// radar.askakshay.com and the board folds into /screen/; the checks below hold each of those rules in place.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const dist = new URL('../dist/', import.meta.url).pathname;
const fail = [];
const must = ['/', '/screen/', '/company/TCS/', '/reads/', '/compare/', '/watchlist/', '/about/', '/desk/', '/review/', '/pro/', '/status/', '/privacy/', '/404.html', '/sw.js', '/build.json', '/health.json', '/sitemap.xml', '/universe.json', '/field.json', '/data/summary.json', '/data/compare.json', '/signals.json', '/rotation.json', '/c/TCS.json'];
const file = (p) => { const f = join(dist, decodeURIComponent(p)); return p.endsWith('/') ? join(f, 'index.html') : f; };
for (const p of must) if (!existsSync(file(p))) fail.push(`missing ${p}`);
const redirectLines = readFileSync(join(dist, '_redirects'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));
const redirects = redirectLines.map((l) => l.split(/\s+/)[0]);
/* The nav's own names are redirects, not pages (review §1.2): each must be answered by _redirects
   to the page it names — a missing rule is a 404 for a remembered address. */
const redirectMap = new Map(redirectLines.map((l) => { const [from, to] = l.split(/\s+/); return [from, to]; }));
for (const [from, to] of [['/journal/', '/reads/'], ['/instruments/', '/status/'], ['/catalogue/', '/screen/'], ['/method/', '/about/'], ['/heatmap/', 'https://radar.askakshay.com/markets'], ['/map/', 'https://radar.askakshay.com/markets'], ['/markets/', 'https://radar.askakshay.com/markets'], ['/brief/', 'https://radar.askakshay.com/'], ['/news/', 'https://radar.askakshay.com/news'], ['/board/', '/screen/']]) {
  if (redirectMap.get(from) !== to) fail.push(`${from} must redirect to ${to}`);
}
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
  /* C15 (RULES pack): advice-like and hype phrases never ship. The list is deliberately exact —
     negations the site itself uses ("not a recommendation to buy or sell") do not trip it. */
  const hype = text.match(/swing v2|top picks?|multibagger|guaranteed returns?|sure-shot|buy now|sell now|jackpot|hot stocks?|stock tips?/i);
  if (hype) fail.push(`${rel} carries prohibited copy "${hype[0]}"`);
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    const u = m[1]; links++;
    if (u.startsWith('/api/') || u.startsWith('/cdn-cgi/') || redirects.includes(u)) continue;
    if (!existsSync(file(u)) && !existsSync(file(u + '/'))) fail.push(`${rel} links to ${u}, which is not built`);
  }
}
// The CSP allows fonts and images from 'self' only: an inlined data: URL in the built CSS would be blocked in production.
for (const n of readdirSync(join(dist, '_astro'))) if (n.endsWith('.css') && /url\(\s*["']?data:/.test(readFileSync(join(dist, '_astro', n), 'utf8'))) fail.push(`_astro/${n} inlines a data: URL, which the CSP blocks`);
// One-page reads must keep the independent seed and the existing publication structure in all feed states.
// The lead Spotlight's rendered block is the magazine cover PLUS its article body (the cover is the
// article's header since the dedupe, review §1.2): the date lives in the cover byline, the figures,
// checkpoint and evidence links in the body — all five must be present across the block, and the
// cover title must not be repeated inside the article.
const reads = readFileSync(file('/reads/'), 'utf8');
const body = reads.match(/<article\b[^>]*class="weekly-spot"[^>]*>[\s\S]*?<\/article>/g) ?? [];
if (body.length !== 1) fail.push('/reads/ should have one lead Spotlight');
const lead = body[0] ?? '';
const coverTitle = (reads.match(/<h1 class="mag-cover-h"[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '').replace(/<[^>]+>/g, '');
const block = reads.slice(Math.max(0, reads.indexOf('mag-cover-h')), reads.indexOf('</article>') + 10);
for (const p of ['<time datetime=', 'class="spot-figures', 'What to check next', '/reads/spotlight/']) {
  if (!block.includes(p)) fail.push('/reads/ Spotlight omits '+p);
}
if (coverTitle && lead.includes(coverTitle)) fail.push('/reads/ Spotlight repeats its cover title in the article body');
if ((lead.match(/href="https:\/\//g) ?? []).length < 3) fail.push('/reads/ Spotlight needs direct evidence links');
for (const marker of ['id="corrections"','id="research-spotlight"']) {
  if (!reads.includes(marker)) fail.push('/reads/ must retain '+marker);
}
/* The Earlier Spotlights section exists only when there are earlier spotlights (review §1.2);
   when it renders, its anchor id must be there. */
if (reads.includes('Earlier Spotlights') && !reads.includes('id="spotlight-archive"')) fail.push('/reads/ Earlier Spotlights must retain id="spotlight-archive"');
if (!existsSync(file('/reads/spotlight/nhpc-2026-12-03/'))) fail.push('missing independent NHPC one-page view');
/* The newer of the two leads (21 Dec 2026): the Spotlight precedes the edition, unless the edition is newer and is the cover. */
const editionCover = reads.includes('id="edition-cover-title"');
if (!editionCover && reads.includes('aria-label="This edition"') && reads.indexOf('class="weekly-spot"') > reads.indexOf('aria-label="This edition"')) {
  fail.push('/reads/ Spotlight should precede the regular edition');
}
for (const [,article] of reads.matchAll(/<article\b([^>]*id="spotlight-(\d{4}-\d\d-\d\d)"[^>]*)>/g)) {
  if (!/data-spotlight-evidence="[a-f0-9]{64}"/.test(article) || !/data-spotlight-edition="[a-f0-9]{64}"/.test(article)) {
    fail.push('/reads/ dated Spotlight must bind both published hashes');
  }
}
/* C02 (RULES pack): identity is unique and stable across the published datasets — one row per
   company in the screen, the lite feed and the universe, and the feeds agree on the count. */
{
  const screenJson = JSON.parse(readFileSync(file('/data/screen.json'), 'utf8'));
  const lite = JSON.parse(readFileSync(file('/data/screen-lite.json'), 'utf8'));
  const universe = JSON.parse(readFileSync(file('/universe.json'), 'utf8'));
  const syms = (rows, key) => { const seen = new Set(); for (const r of rows) { const s = key(r); if (seen.has(s)) fail.push(`duplicate company ${s} in a published dataset`); seen.add(s); } return seen.size; };
  const nScreen = syms(screenJson.rows ?? [], (r) => r.sym);
  const nLite = syms(lite.rows ?? [], (r) => r[0]);
  if (nScreen !== nLite) fail.push(`screen and screen-lite disagree: ${nScreen} vs ${nLite} companies`);
  if (universe.count !== (universe.rows ?? []).length) fail.push(`universe.json declares ${universe.count} but carries ${(universe.rows ?? []).length} rows`);
  syms(universe.rows ?? [], (r) => r[0]);
}
const uniq = [...new Set(fail)];
console.log(`${pages.length} pages, ${links} internal links checked`);
if (uniq.length) { console.error(uniq.slice(0, 40).join('\n')); console.error(`${uniq.length} problems`); process.exit(1); }
console.log('check: all pages present, every internal link resolves, no broken text');
