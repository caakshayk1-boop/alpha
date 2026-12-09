/* Clock-controlled proof of the tape's state (AK's instruction, 6 Dec 2026): the five session
   scenarios, run against all three built sites in real Chromium with Playwright's clock, the
   feeds intercepted with scenario stamps. The tape must say Closed on a Sunday, Open with a
   fresh feed, Delayed only for a stale feed in-session, Pre-open before the open, and Closing
   auction inside the window that exists from Mon 7 Dec 2026. A second, real-clock pass proves
   the drift: the tape line moves on Alpha and Rulebook (it already did on Tripwire), stills
   under reduced motion, and the tape band never changes height (CLS 0 on the tape).
   Run from sites/:  node packages/ui/test/tape-state.browser.cjs
   Screenshots land in TAPE_SHOTS (default ~/workspace/your_files/tape-truth-shots-2026-12-06). */
const assert = require('node:assert/strict');
const { existsSync, readFileSync, statSync, mkdirSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { chromium } = require('playwright');
const outputPath = process.env.SITES_DIST_ROOT ?? resolve(__dirname, '../../../');
const shots = process.env.TAPE_SHOTS ?? require('node:path').join(require('node:os').tmpdir(), 'tape-truth-shots-2026-12-06');
mkdirSync(shots, { recursive: true });

/* The homes are app homes since 8 Dec 2026 and carry no tape; each site's tape is checked on an inner page. */
const PAGE = { alpha: '/overview/', tripwire: '/record/', rulebook: '/calls/' };
const IDS = ['nifty', 'banknifty', 'vix', 'usdinr', 'myrinr', 'usdidr', 'aedinr', 'inridr', 'myridr', 'gold', 'silver', 'brent'];
const alphaFixture = asOf => ({
  schema: 'askakshay-market-ticker/1',
  quotes: IDS.map((id, i) => ({ id, value: 100 + i, change: i % 2 ? -0.57 : 0.12, asOf, basis: 'Delayed quote', source: 'Fixture source', sourceUrl: null, unit: '', decimals: 2 })),
  movers: { asOf: asOf.slice(0, 10), coverage: 970, total: 981, up: [{ symbol: 'GAIN1', change: 1 }], down: [{ symbol: 'LOSS1', change: -1 }] },
});
const stripFixture = (iso, fetchedIso) => {
  const ts = Date.parse(iso) / 1000;
  const q = price => ({ price, prevClose: price - 1, ts });
  return { fetched_at: fetchedIso, quotes: { NIFTY: q(25698.9), BANKNIFTY: q(64118.75), INDIAVIX: q(15.06), USDINR: q(92.98), GOLD: q(3783.3), SILVER: q(46.12), BRENT: q(91.63) } };
};

/* name, clock (UTC), data stamp (ISO), expected label on all three tapes, Alpha status fragment */
const SCENARIOS = [
  ['a-sunday-closed', '2026-12-06T04:30:00Z', '2026-12-04T10:00:00Z', 'Closed · Fri 4 Dec close', 'Market closed. Showing the published close of 4 Dec 2026'],
  ['b-open-fresh', '2026-12-09T05:30:00Z', '2026-12-09T05:28:00Z', 'Open · 10:58 IST', 'Market open.'],
  ['c-open-stale', '2026-12-09T05:30:00Z', '2026-12-08T10:00:00Z', 'Delayed · Tue 8 Dec close', 'has not updated since 8 Dec 2026, 15:30 IST'],
  ['d-pre-open', '2026-12-09T03:35:00Z', '2026-12-08T10:00:00Z', 'Pre-open · opens 09:15 IST', 'Pre-open — the market opens at 09:15 IST'],
  ['e-closing-auction', '2026-12-07T10:05:00Z', '2026-12-07T10:04:00Z', 'Closing auction · 15:34 IST', 'Closing auction'],
];

async function serve(page, site, stampIso, fetchedIso) {
  const root = join(outputPath, site, 'dist');
  const origin = 'https://' + site + '.test';
  await page.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.hostname === 'alpha.askakshay.com' && u.pathname === '/api/ticker') return route.fulfill({ json: stripFixture(stampIso, fetchedIso) });
    if (u.origin !== origin) return route.fulfill({ status: 404 });
    if (u.pathname === '/api/market-ticker') return route.fulfill({ json: alphaFixture(stampIso) });
    if (u.pathname.startsWith('/api/')) return route.fulfill({ status: 503, body: '{}' });
    const p = join(root, u.pathname, u.pathname.endsWith('/') ? 'index.html' : '');
    return existsSync(p) && statSync(p).isFile() ? route.fulfill({ path: p }) : route.fulfill({ status: 404 });
  });
  return origin;
}

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  try {
    for (const [name, clockIso, stampIso, label, statusBit] of SCENARIOS) {
      for (const site of ['alpha', 'tripwire', 'rulebook']) {
        const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'en-IN' });
        page.setDefaultTimeout(12000);
        await page.clock.install({ time: new Date(clockIso) });
        const origin = await serve(page, site, stampIso, clockIso);
        await page.goto(origin + PAGE[site]);
        const sel = site === 'alpha' ? '[data-ticker-state]' : site === 'tripwire' ? '[data-ticker-label]' : '[data-tape-tag]';
        await page.waitForFunction(
          ([s, want]) => document.querySelector(s)?.textContent?.trim() === want,
          [sel, label], { timeout: 12000 },
        );
        if (site === 'alpha') {
          const status = await page.locator('[data-ticker-status]').textContent();
          assert.ok(status.includes(statusBit), `alpha ${name}: status "${status}" should include "${statusBit}"`);
          assert.ok(!(await page.locator('[data-market-ticker]').innerText()).includes('Delayed quotes and dated reference rates'), `alpha ${name}: the retired static Delayed sentence is gone`);
        }
        await page.screenshot({ path: join(shots, `${name}-${site}.png`), clip: { x: 0, y: 0, width: 390, height: 260 } });
        await page.close();
        console.log(`tape state ${name} ${site}: "${label}" ✓`);
      }
    }

    /* The drift, on a real clock: the line moves where it overflows; reduced motion stills it;
       the band's height never changes while data lands. */
    for (const site of ['alpha', 'tripwire', 'rulebook']) {
      const trackSel = site === 'alpha' ? '[data-ticker-preview]' : site === 'tripwire' ? '[data-ticker-items]' : '[data-tape-track]';
      const bandSel = site === 'alpha' ? '[data-market-ticker]' : site === 'tripwire' ? '[data-ticker-strip]' : '[data-tape]';
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'en-IN' });
      page.setDefaultTimeout(12000);
      const origin = await serve(page, site, '2026-12-04T10:00:00Z', new Date().toISOString());
      await page.goto(origin + PAGE[site]);
      await page.waitForTimeout(1200);
      const h1 = (await page.locator(bandSel).boundingBox()).height;
      const s1 = await page.evaluate(s => document.querySelector(s)?.scrollLeft ?? 0, trackSel);
      await page.waitForTimeout(1500);
      const s2 = await page.evaluate(s => document.querySelector(s)?.scrollLeft ?? 0, trackSel);
      const h2 = (await page.locator(bandSel).boundingBox()).height;
      assert.ok(s2 > s1, `${site}: the tape drifts (scrollLeft ${s1} → ${s2})`);
      assert.equal(h2, h1, `${site}: the tape band keeps its height (${h1}px)`);
      await page.screenshot({ path: join(shots, `drift-${site}.png`), clip: { x: 0, y: 0, width: 390, height: 260 } });
      await page.close();

      const still = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'en-IN', reducedMotion: 'reduce' });
      still.setDefaultTimeout(12000);
      const origin2 = await serve(still, site, '2026-12-04T10:00:00Z', new Date().toISOString());
      await still.goto(origin2 + PAGE[site]);
      await still.waitForTimeout(1200);
      const r1 = await still.evaluate(s => document.querySelector(s)?.scrollLeft ?? 0, trackSel);
      await still.waitForTimeout(1200);
      const r2 = await still.evaluate(s => document.querySelector(s)?.scrollLeft ?? 0, trackSel);
      assert.equal(r2, r1, `${site}: reduced motion stills the drift (${r1} → ${r2})`);
      await still.close();
      console.log(`tape drift ${site}: moves, band steady, reduced-motion still ✓`);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
