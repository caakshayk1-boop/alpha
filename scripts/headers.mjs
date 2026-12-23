// headers.mjs — the production header and redirect check (Pro §16 rows "Security headers", "Cache behaviour", "Legacy
// domains"). Run from a GitHub runner by smoke.yml: this repository's build containers cannot reach the site. Read-only
// HEAD/GET requests, no credentials. Prints one line per check and fails on any miss.
// Usage: node scripts/headers.mjs https://alpha.askakshay.com
const base = (process.argv[2] || 'https://alpha.askakshay.com').replace(/\/$/, '');
const SEC = {
  'content-security-policy': (v) => /frame-ancestors 'none'/.test(v) && (/default-src 'none'/.test(v) || (/default-src 'self'/.test(v) && /object-src 'none'/.test(v))),
  'strict-transport-security': (v) => /max-age=\d{8,}/.test(v),
  'x-frame-options': (v) => v.toUpperCase() === 'DENY',
  'x-content-type-options': (v) => v.toLowerCase() === 'nosniff',
  'referrer-policy': (v) => v.length > 0,
};
const rows = [];
const check = (name, ok, detail) => rows.push({ name, ok: !!ok, detail });
const get = (u, opt = {}) => fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(20000), ...opt });

async function security(label, url, wantStatus) {
  const r = await get(url);
  check(`${label}: status ${wantStatus}`, r.status === wantStatus, `${r.status}`);
  for (const [h, ok] of Object.entries(SEC)) { const v = r.headers.get(h) || ''; check(`${label}: ${h}`, v && ok(v), v ? v.slice(0, 90) : 'missing'); }
  return r;
}

const html = await security('HTML /', `${base}/`, 200);
check('HTML /: not cached as immutable', !/immutable/.test(html.headers.get('cache-control') || ''), html.headers.get('cache-control') || 'none');
// a page the browser may reuse for hours is a reader on yesterday's build (22 Oct 2026: the zone's Browser Cache TTL held pages 4h)
check('HTML /: revalidated on every load (no-cache, or max-age 60 or less)', /no-cache|no-store/.test(html.headers.get('cache-control') || '') || /max-age=([0-5]?\d|60)\b/.test(html.headers.get('cache-control') || ''), html.headers.get('cache-control') || 'none');
await security('404 page', `${base}/nope-not-a-page/`, 404);
const api = await security('JSON /api/quotes', `${base}/api/quotes`, 200);
check('JSON /api/quotes: content-type json', /application\/json/.test(api.headers.get('content-type') || ''), api.headers.get('content-type'));
// The Worker sends max-age=120. A larger value here is the Cloudflare zone's Browser Cache TTL overriding it (seen
// 21 Oct 2026: 14400). The site revalidates every data fetch (cache: 'no-cache'), so readers are safe either way, but the
// zone should say "Respect existing headers" (Caching → Configuration → Browser Cache TTL).
check('JSON /api/quotes: short browser cache (zone respects the Worker)', /max-age=(\d{1,3})\b/.test(api.headers.get('cache-control') || '') || /no-store/.test(api.headers.get('cache-control') || ''), api.headers.get('cache-control'));
const red = await get(`${base}/company/?s=TCS`);
check('Old company address: 301', red.status === 301, `${red.status}`);
check('Old company address: to /company/TCS/', /\/company\/TCS\/$/.test(red.headers.get('location') || ''), red.headers.get('location'));
const sw = await get(`${base}/sw.js`);
// The service worker must be revalidated on every load; no-store (what sites/alpha/public/_headers sends since the Astro move
// on 2 Dec 2026) is stricter than no-cache and passes too.
check('sw.js: revalidated (no-cache or no-store)', /no-cache|no-store/.test(sw.headers.get('cache-control') || ''), sw.headers.get('cache-control'));
const page = await (await get(`${base}/`)).text();
// Hashed build assets: /_astro/ for the Astro site served since 2 Dec 2026; /_next/static/ kept for the old export.
const asset = page.match(/\/(?:_astro|_next\/static)\/[^"'\s>]+\.(?:js|css)/)?.[0];
// Hashed files are revalidated, not kept for a year: a missing module can receive the same header, and a stored 404 or HTML page
// broke the price controls (902a63a, 22 Dec 2026). sites/alpha/public/sw.js keeps the good copies for repeat visits instead.
if (asset) {
  const dir = asset.split('/').slice(0, 2).join('/');
  const revalidated = (r) => /no-cache|no-store/.test(r.headers.get('cache-control') || '') && !/immutable/.test(r.headers.get('cache-control') || '');
  const a = await get(`${base}${asset}`), type = a.headers.get('content-type') || '';
  check(`Hashed asset ${dir}/: served as a script or stylesheet`, a.status === 200 && /javascript|text\/css/.test(type), `${a.status} ${type}`);
  check(`Hashed asset ${dir}/: revalidated (no-cache)`, revalidated(a), a.headers.get('cache-control') || 'none');
  const gone = await get(`${base}${dir}/not-a-real-file.js`);
  check(`Missing asset ${dir}/: 404 that no browser keeps`, gone.status === 404 && revalidated(gone), `${gone.status} ${gone.headers.get('cache-control') || 'none'}`);
}
else check('Hashed asset found on /', false, 'no /_astro/ or /_next/static/ script or stylesheet in the page');
for (const sub of /localhost|127\.0\.0\.1/.test(base) ? [] : ['signal', 'gems', 'vision']) {
  const host = base.replace('://alpha.', `://${sub}.`);
  // vision.askakshay.com is not routed to this Worker (21 Oct 2026 it answered 200 from elsewhere). Whether it should
  // redirect is the owner's decision, so it is reported, not failed, until that is settled.
  const warnOnly = sub === 'vision';
  try { const r = await get(`${host}/`); const ok = r.status === 301 && /alpha\.askakshay\.com/.test(r.headers.get('location') || ''); check(`${sub}. redirects to alpha${warnOnly && !ok ? ' (WARN only)' : ''}`, ok || warnOnly, `${r.status} ${r.headers.get('location') || ''}`); }
  catch (e) { check(`${sub}. redirects to alpha`, warnOnly, e.message); }
}
for (const r of rows) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  (${r.detail ?? ''})`);
const failed = rows.filter((r) => !r.ok).length;
console.log(`\nheaders: ${rows.length - failed} of ${rows.length} passed`);
process.exit(failed ? 1 : 0);
