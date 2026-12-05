// The new Rulebook's built-site audit (after `npm run build`). It fails on:
//   - a missing page from the old Rulebook's addresses or the new ones;
//   - an internal link or asset that resolves to no built file (redirects in _redirects count);
//   - NaN, undefined or [object Object] shown as text;
//   - anything the site's CSP would block, judged against the CSP the build actually ships (dist/_headers):
//     an executable inline <script> when script-src lacks 'unsafe-inline', a <style> block or a style=""
//     attribute when style-src lacks it, a data: URL in CSS. (Since 5 Dec 2026 the policy is Alpha's —
//     script-src and style-src both carry 'unsafe-inline', because Astro's island runtime is inline on
//     every island page, Alpha's included. Tighten the policy and this audit fails again, as it should.)
//   - a link to another askakshay site (Rulebook stands alone, owner's decision of 1 Dec 2026).
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const dist = new URL('../dist/', import.meta.url).pathname;
const fail = [];
const must = ['/', '/calls/', '/screens/', '/record/', '/practice/', '/gate/', '/plan/', '/terminal/', '/editions/', '/method/', '/about/', '/status/', '/privacy/', '/terms/', '/404.html', '/sitemap.xml', '/robots.txt', '/sw.js', '/manifest.webmanifest', '/health.json', '/data/hub.json', '/data/freshness.json', '/data/snapshot.json', '/data/search.json', '/data/universe.json', '/editions/feed.xml', '/og/default.png'];
const file = (p) => { const f = join(dist, decodeURIComponent(p)); return p.endsWith('/') ? join(f, 'index.html') : f; };
for (const p of must) if (!existsSync(file(p))) fail.push(`missing ${p}`);
const redirects = readFileSync(join(dist, '_redirects'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(/\s+/)[0]);
// The CSP the build ships, parsed from dist/_headers: the inline rules below test against this policy,
// not against a remembered one. A missing or unreadable policy fails closed (nothing is permitted inline).
const cspLine = (existsSync(join(dist, '_headers')) ? readFileSync(join(dist, '_headers'), 'utf8') : '').split('\n').map((l) => l.trim()).find((l) => l.startsWith('Content-Security-Policy:')) ?? '';
const policy = Object.fromEntries(cspLine.replace('Content-Security-Policy:', '').split(';').map((s) => s.trim()).filter(Boolean).map((d) => { const [k, ...v] = d.split(/\s+/); return [k, v]; }));
const allowsInline = (name) => (policy[name] ?? policy['default-src'] ?? []).includes("'unsafe-inline'");
const scriptInlineOk = allowsInline('script-src'), styleInlineOk = allowsInline('style-src');
const pages = []; const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (n.endsWith('.html')) pages.push(p); } }; walk(dist);
let links = 0;
for (const pg of pages) {
  const html = readFileSync(pg, 'utf8'), rel = pg.slice(dist.length - 1);
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) if (!scriptInlineOk && !/type="application\/(json|ld\+json)"/.test(m[1]) && !/\bsrc=/.test(m[1]) && m[2].trim()) fail.push(`${rel}: inline script (the CSP blocks it)`);
  if (!styleInlineOk && /<style[\s>]/.test(html)) fail.push(`${rel}: a <style> block (the CSP blocks it)`);
  if (!styleInlineOk && /\sstyle="/.test(html)) fail.push(`${rel}: a style attribute (the CSP blocks it)`);
  if (/href="https?:\/\/(alpha|tripwire|apexpro|signal|gems)\.askakshay\.com/.test(html)) fail.push(`${rel}: links to another askakshay site`);
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  const bad = text.match(/\b(NaN|undefined|\[object Object\])\b/); if (bad) fail.push(`${rel} shows "${bad[0]}"`);
  // Copy lint (release check C15): the claims the 30 Nov audit found drifting between pages. The feed's build
  // time is stated once, from the build's own date on Data status; the screens' cadence is weekly, stated on
  // Screens and Method. A page that reintroduces a rival version fails here instead of in front of a reader.
  for (const phrase of ['built each morning', 'built each evening', 'each trading night', 'daily screens', '05:45']) if (text.toLowerCase().includes(phrase)) fail.push(`${rel}: drifted claim "${phrase}" (stated once, in Method and on Data status)`);
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) { const u = m[1]; links++; if (u.startsWith('/api/') || redirects.includes(u)) continue; if (!existsSync(file(u)) && !existsSync(file(u + '/'))) fail.push(`${rel} links to ${u}, which is not built`); }
}
for (const n of readdirSync(join(dist, '_astro'))) if (n.endsWith('.css') && /url\(\s*["']?data:/.test(readFileSync(join(dist, '_astro', n), 'utf8'))) fail.push(`_astro/${n} inlines a data: URL`);
const uniq = [...new Set(fail)];
console.log(`${pages.length} pages, ${links} internal links checked`);
if (uniq.length) { console.error(uniq.slice(0, 40).join('\n')); console.error(`${uniq.length} problems`); process.exit(1); }
console.log('check: pages present, links resolve, no broken text, nothing the CSP would block, no links to other askakshay sites');
