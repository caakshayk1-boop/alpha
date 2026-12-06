/* The AOTP-Clean Wave 2 heroes + persistent strips, proven in Chromium (DESIGN.md §13.7):
   the strip stands on an interior page of each site and pins directly under the header with
   the pinned stack inside the §13.5 budget; the hero figures agree with the same page's own
   published surfaces (the trace, spot-checked in the browser); the homes shift by less than
   0.01 of layout; and each home's island JS is weighed the same way the pre-Wave-2 snapshot
   weighed it. Screenshots land in AOTP2_SHOTS (default
   ~/workspace/your_files/aotp-wave2-shots-2026-12-06).
   Run from sites/:  node packages/ui/test/aotp-wave2.browser.cjs */
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { chromium } = createRequire('/home/hatch/workspace/alpha-sites/package.json')('playwright');
const { createServer } = require('node:http');
const { readFile, mkdir } = require('node:fs/promises');
const { join, extname } = require('node:path');

const roots = {
  alpha: join(__dirname, '..', '..', '..', 'alpha', 'dist'),
  tripwire: join(__dirname, '..', '..', '..', 'tripwire', 'dist'),
  rulebook: join(__dirname, '..', '..', '..', 'rulebook', 'dist'),
};
const interior = { alpha: '/board/', tripwire: '/record/', rulebook: '/calls/' };
/* The §13.5 pinned-stack budgets (header + 44px strip) at a phone width; Alpha's is its
   tabled 120px, Tripwire's and Rulebook's are the 96px the merge/compaction were built to. */
const budget390 = { alpha: 120, tripwire: 96, rulebook: 96 };
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.xml': 'text/xml', '.txt': 'text/plain', '.webp': 'image/webp' };
const shots = process.env.AOTP2_SHOTS ?? '/home/hatch/workspace/your_files/aotp-wave2-shots-2026-12-06';

(async () => {
  await mkdir(shots, { recursive: true });
  const ports = {}; const servers = [];
  for (const [name, root] of Object.entries(roots)) {
    const server = createServer(async (req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      try { const d = await readFile(join(root, p)); res.writeHead(200, { 'content-type': mime[extname(p)] ?? 'application/octet-stream' }); res.end(d); }
      catch { res.writeHead(404); res.end('nf'); }
    });
    await new Promise((r) => server.listen(0, r));
    ports[name] = server.address().port; servers.push(server);
  }
  const browser = await chromium.launch();
  const report = [];
  for (const site of Object.keys(roots)) {
    const base = `http://127.0.0.1:${ports[site]}`;
    /* — the home: JS weight (the snapshot's method), CLS, hero traces, screenshots — */
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const jsBytes = new Map();
    page.on('response', async (res) => {
      const url = res.url();
      if (url.includes('/_astro/') && url.endsWith('.js')) { try { const buf = await res.body(); jsBytes.set(url.split('/').pop(), buf.length); } catch { /* cached */ } }
    });
    await page.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; })
        .observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(base + '/', { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(500);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    const cls = await page.evaluate(() => window.__cls);
    const jsTotal = [...jsBytes.values()].reduce((a, n) => a + n, 0);
    assert.ok(cls < 0.01, `${site}: home CLS ${cls} < 0.01`);
    assert.equal(await page.locator('.hero-ring').count(), 1, `${site}: one hero ring on the home`);
    assert.equal(await page.locator('[data-hero-strip]').count(), 1, `${site}: one persistent strip on the home`);
    /* Hero traces: the ring's centre against the same edition's own published surface. */
    if (site === 'alpha') {
      const ringPct = await page.locator('.hero-ring .hr-centre b').innerText();
      const bodyText = await page.evaluate(() => document.body.innerText);
      const below = bodyText.slice(bodyText.indexOf('The edition at a glance'));
      assert.ok(below.includes(ringPct), `alpha: the glance below repeats the ring's ${ringPct}`);
      report.push(`alpha trace: ring centre ${ringPct} == the edition-at-a-glance breadth figure`);
    }
    if (site === 'tripwire') {
      const ringR = await page.locator('.hero-ring .hr-centre b').innerText();
      const stripR = await page.locator('[data-hero-strip] .hs-item:nth-child(2) .hs-figure').innerText();
      const bookR = await page.locator('.book-strip > div:nth-child(2) b').innerText();
      assert.equal(ringR, bookR, 'tripwire: ring centre == the book strip’s closed-book R');
      assert.equal(stripR, bookR, 'tripwire: the persistent strip’s R == the book strip’s R');
      const gateWord = await page.locator('[data-hero-strip] .hs-item:nth-child(1) .hs-figure').innerText();
      const chip = await page.locator('.hero-gate .chip').innerText();
      assert.ok(chip.toLowerCase().includes(gateWord.toLowerCase()), 'tripwire: strip gate word == the hero gate chip');
      report.push(`tripwire trace: ring centre ${ringR} == book strip R == persistent strip R; gate "${gateWord}" in strip and hero`);
    }
    if (site === 'rulebook') {
      const ringFig = await page.locator('.hero-ring .hr-centre b').innerText();
      const stripFig = await page.locator('[data-hero-strip] .hs-item:nth-child(1) .hs-figure').innerText();
      assert.equal(stripFig, ringFig, 'rulebook: the persistent strip’s book value == the ring centre');
      const legendFigs = await page.locator('.hero-legend .hl-figure').allInnerTexts();
      report.push(`rulebook trace: ring centre ${ringFig} == persistent strip book value; legend figures ${legendFigs.join(' / ')}`);
    }
    await page.screenshot({ path: join(shots, `${site}-home-1440.png`) });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + '/', { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(shots, `${site}-home-390.png`) });
    report.push(`${site}: home island JS ${jsTotal} bytes raw; CLS ${cls.toFixed(4)}`);
    await page.close();

    /* — an interior page: the strip stands, pins under the header, inside budget — */
    for (const width of [390, 1440]) {
      const p2 = await browser.newPage({ viewport: { width, height: 844 } });
      await p2.goto(base + interior[site], { waitUntil: 'networkidle' }).catch(() => {});
      await p2.waitForTimeout(600);
      assert.equal(await p2.locator('[data-hero-strip]').count(), 1, `${site}: strip stands on ${interior[site]}`);
      await p2.evaluate(() => window.scrollTo(0, 1400));
      await p2.waitForTimeout(600);
      const m = await p2.evaluate(() => {
        const hdr = document.querySelector('.hdr');
        const strip = document.querySelector('[data-hero-strip]');
        const hr = hdr.getBoundingClientRect(); const sr = strip.getBoundingClientRect();
        return { hdrBottom: hr.bottom, stripTop: sr.top, stripBottom: sr.bottom, stripH: sr.height };
      });
      assert.ok(Math.abs(m.stripTop - m.hdrBottom) <= 1.5, `${site} @${width}: strip pins under the header (gap ${m.stripTop - m.hdrBottom})`);
      assert.ok(Math.abs(m.stripH - 44) <= 1, `${site} @${width}: strip is 44px (got ${m.stripH})`);
      if (width === 390) assert.ok(m.stripBottom <= budget390[site] + 1, `${site} @390: pinned stack ${m.stripBottom} <= ${budget390[site]}`);
      report.push(`${site} ${interior[site]} @${width}: header bottom ${m.hdrBottom.toFixed(1)}, strip ${m.stripTop.toFixed(1)}–${m.stripBottom.toFixed(1)} (stack ${m.stripBottom.toFixed(1)}px)`);
      await p2.screenshot({ path: join(shots, `${site}-interior-${width}.png`) });
      await p2.close();
    }
  }
  await browser.close();
  for (const s of servers) s.close();
  console.log(report.join('\n'));
  console.log('aotp-wave2.browser: all passes green');
})().catch((e) => { console.error(e); process.exit(1); });
