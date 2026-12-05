// The new Tripwire's built-site audit (after `npm run build`). It fails on:
//   - a missing page from the old Rulebook's addresses or the new ones;
//   - an internal link or asset that resolves to no built file (redirects in _redirects count);
//   - NaN, undefined or [object Object] shown as text;
//   - anything the site's CSP would block: an executable inline <script> (while script-src carries no
//     inline allowance — since the 5 Dec 2026 alignment with Alpha it does, and this rule tracks the
//     published policy in dist/_headers rather than a frozen copy of it), a <style> block (style-src
//     still carries no allowance; the one exemption is the framework's own island display shim,
//     whose exact text is matched below), a style="" attribute, a data: URL in CSS;
//   - a link to another askakshay site (Tripwire stands alone, owner's decision of 1 Dec 2026).
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const dist = new URL('../dist/', import.meta.url).pathname;
const fail = [];
const must = ['/', '/rules/', '/book/', '/record/', '/edition/', '/desk/', '/method/', '/status/', '/privacy/', '/terms/', '/404.html', '/sitemap.xml', '/robots.txt', '/sw.js', '/manifest.webmanifest', '/og.png', '/llms.txt', '/health.json', ...(process.env.CI ? ['/data/freshness.json', '/data/signals.json', '/data/screen.json'] : [])];
const file = (p) => { const f = join(dist, decodeURIComponent(p)); return p.endsWith('/') ? join(f, 'index.html') : f; };
for (const p of must) if (!existsSync(file(p))) fail.push(`missing ${p}`);
const redirects = (existsSync(join(dist, '_redirects')) ? readFileSync(join(dist, '_redirects'), 'utf8') : '').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/)[0]);
const pages = []; const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (n.endsWith('.html')) pages.push(p); } }; walk(dist);
// The published policy is the audit's yardstick: read the script-src the build actually ships.
const publishedCsp = existsSync(join(dist, '_headers')) ? readFileSync(join(dist, '_headers'), 'utf8') : '';
const scriptSrc = /script-src ([^;]*)/.exec(publishedCsp)?.[1] ?? '';
const inlineScriptBlocked = !scriptSrc.includes("'unsafe-inline'");
// Astro's island runtime emits exactly this display shim beside an island; style-src blocks it and
// the island hydrates and lays out without it (verified in Chromium, 5 Dec 2026). It is the only
// style block the audit lets pass, matched in full so no other style block can hide behind it.
const ISLAND_SHIM = 'astro-island,astro-slot,astro-static-slot{display:contents}';
let links = 0;
for (const pg of pages) {
  const html = readFileSync(pg, 'utf8'), rel = pg.slice(dist.length - 1);
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) if (inlineScriptBlocked && !/type="application\/(json|ld\+json)"/.test(m[1]) && !/\bsrc=/.test(m[1]) && m[2].trim()) fail.push(`${rel}: inline script (the CSP blocks it)`);
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)) if (m[1].trim() !== ISLAND_SHIM) fail.push(`${rel}: a <style> block (the CSP blocks it)`);
  if (/\sstyle="/.test(html)) fail.push(`${rel}: a style attribute (the CSP blocks it)`);
  if (/href="https?:\/\/(alpha|lockedfree|apexpro|signal|gems)\.askakshay\.com/.test(html)) fail.push(`${rel}: links to another askakshay site`);
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  const bad = text.match(/\b(NaN|undefined|\[object Object\])\b/); if (bad) fail.push(`${rel} shows "${bad[0]}"`);
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) { const u = m[1]; links++; if (u.startsWith('/api/') || u.startsWith('/data/') || redirects.includes(u)) continue; if (!existsSync(file(u)) && !existsSync(file(u + '/'))) fail.push(`${rel} links to ${u}, which is not built`); }
}
for (const n of readdirSync(join(dist, '_astro'))) if (n.endsWith('.css') && /url\(\s*["']?data:/.test(readFileSync(join(dist, '_astro', n), 'utf8'))) fail.push(`_astro/${n} inlines a data: URL`);
const uniq = [...new Set(fail)];
console.log(`${pages.length} pages, ${links} internal links checked`);
if (uniq.length) { console.error(uniq.slice(0, 40).join('\n')); console.error(`${uniq.length} problems`); process.exit(1); }
console.log('check: pages present, links resolve, no broken text, nothing the CSP would block, no links to other askakshay sites');
