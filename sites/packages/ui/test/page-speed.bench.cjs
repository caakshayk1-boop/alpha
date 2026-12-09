/* Page-speed benchmark for the family (9 Dec 2026), the score evo optimizes. Serves each site's built dist over real local
   HTTP (gzip, like the live CDN), opens a fixed set of pages in Chrome as a mid-range phone on a slow connection (4x CPU
   slow-down, 150 ms latency, 1.6 Mbps down), every API answering 503 so only the page itself is measured, and records
   Largest Contentful Paint, layout shift, total blocking time and bytes. Each page runs RUNS times; its median counts.
   score = mean over pages of (LCP + TBT) in ms; lower is better. Prints one JSON line last: {"score": n, "pages": {...}}.
   Run from the repo root:  NODE_PATH="$PWD/node_modules" node sites/packages/ui/test/page-speed.bench.cjs */
const { createServer } = require('node:http');
const { existsSync, readFileSync, statSync } = require('node:fs');
const { join, resolve, extname } = require('node:path');
const { gzipSync } = require('node:zlib');
const { chromium } = require('playwright');

const root = resolve(__dirname, '../../../');
const RUNS = Number(process.env.RUNS ?? 3);
const PAGES = {
  alpha: ['/', '/markets/', '/screen/', '/company/RELIANCE/', '/research/'],
  tripwire: ['/', '/book/', '/record/'],
  rulebook: ['/', '/screens/', '/record/'],
};
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

function serve(dist) {
  const cache = new Map();
  const server = createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.startsWith('/api/')) { res.writeHead(503, { 'content-type': 'application/json' }); return res.end('{}'); }
    if (p.endsWith('/')) p += 'index.html';
    const f = join(dist, p);
    if (!existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); return res.end(); }
    const type = MIME[extname(f)] ?? 'application/octet-stream';
    const compress = /text|javascript|json|svg|manifest/.test(type);
    if (!cache.has(f)) { const raw = readFileSync(f); cache.set(f, compress ? gzipSync(raw) : raw); }
    const headers = { 'content-type': type, 'cache-control': 'no-store' };
    if (compress) headers['content-encoding'] = 'gzip';
    res.writeHead(200, headers); res.end(cache.get(f));
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

async function measure(browser, origin, path) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'en-IN' });
  const page = await context.newPage();
  /* outside requests (other sites' feeds, fonts on other hosts) fail fast: only this site's own bytes are measured */
  await page.route('**/*', (route) => (route.request().url().startsWith(origin) ? route.continue() : route.abort()));
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  let bytes = 0;
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  await page.addInitScript(() => {
    window.__m = { lcp: 0, cls: 0, tbt: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.tbt += Math.max(0, e.duration - 50); }).observe({ type: 'longtask', buffered: true });
  });
  await page.goto(origin + path, { waitUntil: 'load', timeout: 90000 });
  await page.waitForTimeout(2500); // let late paints, hydration and long tasks land
  const m = await page.evaluate(() => window.__m);
  await context.close();
  return { ...m, bytes };
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const out = {};
  try {
    for (const [site, paths] of Object.entries(PAGES)) {
      const dist = join(root, site, 'dist');
      if (!existsSync(dist)) throw new Error(`${site}: no build at ${dist}`);
      const server = await serve(dist);
      const origin = `http://127.0.0.1:${server.address().port}`;
      for (const path of paths) {
        const runs = [];
        for (let i = 0; i < RUNS; i++) runs.push(await measure(browser, origin, path));
        const r = { lcp: Math.round(median(runs.map((x) => x.lcp))), tbt: Math.round(median(runs.map((x) => x.tbt))),
          cls: +median(runs.map((x) => x.cls)).toFixed(4), kb: Math.round(median(runs.map((x) => x.bytes)) / 1024) };
        out[`${site}${path}`] = r;
        console.error(`${site}${path}: LCP ${r.lcp} ms, TBT ${r.tbt} ms, CLS ${r.cls}, ${r.kb} KB`);
      }
      server.close();
    }
  } finally { await browser.close(); }
  const vals = Object.values(out);
  const score = Math.round(vals.reduce((a, r) => a + r.lcp + r.tbt, 0) / vals.length);
  console.log(JSON.stringify({ score, pages: out }));
})().catch((e) => { console.error(e); process.exit(1); });
