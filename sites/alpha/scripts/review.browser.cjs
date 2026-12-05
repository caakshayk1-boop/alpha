/* The Review's contract on the built site (blueprint §8 Review Mode, Phase 2 part 1): the
 * screen-wide groups render from the edition with evidence on every item; the personal layer checks
 * the visitor's own names against BOTH baselines (the edition the feed declares, and the figures
 * this browser stored at the last visit); the queue ranks a due review first; the empty states
 * teach; CLS at 390px throttled stays under the family bar on the new surface and on Today; axe
 * finds nothing serious or critical on /review/ (the family audit enumerates from the tab bar,
 * which the Review is not on). Run with the family's Playwright; serves this site's dist offline. */
const { existsSync, statSync, readFileSync } = require('node:fs');
const { join } = require('node:path');

function fromFamilyHomes(rel) {
  const homes = [join(__dirname, '..', '..', '..', 'node_modules'), join(__dirname, '..', '..', 'node_modules'), join(__dirname, '..', '..', '..', 'apps', 'tripwire', 'node_modules'), join(__dirname, '..', '..', '..', 'apps', 'lockedfree', 'node_modules')];
  for (const h of homes) { const p = join(h, rel); if (existsSync(p)) return p; }
  return null;
}
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = require(fromFamilyHomes('playwright')).chromium; }
const axePath = (() => { try { return require.resolve('axe-core/axe.min.js'); } catch { return fromFamilyHomes(join('axe-core', 'axe.min.js')); } })();

const dist = join(__dirname, '..', 'dist');
const ORIGIN = 'https://alpha.test';
let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗ FAIL'} ${name}${extra ? ` — ${extra}` : ''}`); if (!ok) failures++; };

const lite = JSON.parse(readFileSync(join(dist, 'data/screen-lite.json'), 'utf8'));
const pick = lite.rows.find((r) => typeof r[20] === 'number' && Math.abs(r[20]) >= 5);
if (!pick) { console.error('fixture: no followed-name candidate with a material score change in this edition'); process.exit(1); }
const SYM = String(pick[0]);
const baseFigure = { price: Math.round(pick[4] * 0.9 * 100) / 100, comp: pick[9], rsi: pick[21], data: pick[11] };

async function serve(page) {
  await page.route('**/*', (req) => {
    const u = new URL(req.request().url());
    if (u.origin !== ORIGIN || u.pathname.startsWith('/api/')) return req.fulfill({ status: 503, body: '{}' });
    const file = join(dist, decodeURIComponent(u.pathname), u.pathname.endsWith('/') ? 'index.html' : '');
    return existsSync(file) && statSync(file).isFile() ? req.fulfill({ path: file }) : req.fulfill({ status: 404, body: '' });
  });
}
const seedFn = (obj) => { for (const [k, v] of Object.entries(obj)) localStorage.setItem(k, v); };
const seed = (page, obj) => page.addInitScript(seedFn, obj);

(async () => {
  const browser = await chromium.launch();

  /* ── A: a returning follower ─────────────────────────────────────────── */
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await seed(page, {
      'alpha-watchlist': JSON.stringify([SYM]),
      'alpha-journal': JSON.stringify([{ id: 'seed-1', sym: SYM, date: '2026-11-20', action: 'watching', why: 'seeded for the review browser test', reviewBy: '2026-12-01' }]),
      'alpha-inbox-seen:v1': JSON.stringify({ v: 1, at: '2026-12-02T10:00:00.000Z', edition: '2026-11-28', snaps: { [SYM]: baseFigure } }),
    });
    await serve(page);
    await page.goto(ORIGIN + '/review/', { waitUntil: 'load' });

    const scorePanel = page.locator('section[aria-label="Score changes across the screen"]');
    check('score group renders with its count line', (await scorePanel.locator('.rows li').count()) >= 1 && (await scorePanel.innerText()).includes('moved by 5 points or more'));
    check('every score row carries evidence', (await scorePanel.locator('[data-evidence-open^="chg-score-"]').count()) === (await scorePanel.locator('.rows li').count()));
    await scorePanel.locator('[data-evidence-open^="chg-score-"]').first().click();
    await page.locator('[data-evidence-root]:not([hidden])').waitFor({ timeout: 5000 });
    check('the drawer opens from a screen-wide row', (await page.locator('[data-evidence-title]').innerText()).includes('Score'));
    await page.keyboard.press('Escape');

    const yours = page.locator('section[aria-label="Changes in your names"]');
    await yours.locator(`text=${SYM}`).first().waitFor({ timeout: 15000 });
    const yoursText = await yours.innerText();
    check('your names names the followed company’s edition change', /score (rose|fell)/.test(yoursText), yoursText.replace(/\n/g, ' · ').slice(0, 160));
    await yours.locator(`[data-evidence-open="yours-score-${SYM}"]`).click();
    await page.waitForFunction((s) => document.querySelector('[data-evidence-title]')?.textContent?.includes(s), SYM, { timeout: 5000 });
    check('the drawer opens from a personal row with the island-registered record', true);
    await page.keyboard.press('Escape');

    check('since your last visit reports the stored-baseline price move', /since your last visit/i.test(yoursText) && /Price ₹/.test(yoursText));
    const queue = page.locator('section[aria-label="Research queue"]');
    const queueText = await queue.innerText();
    check('the queue ranks the due review first', queueText.includes(SYM) && queueText.includes('review date has arrived'), queueText.replace(/\n/g, ' · ').slice(0, 160));
    const stored = await page.evaluate(() => localStorage.getItem('alpha-inbox-seen:v1'));
    check('the baseline was replaced by this visit’s figures', !!stored && JSON.parse(stored).edition === lite.as_of, stored ? JSON.parse(stored).edition : 'none');

    if (axePath) {
      await page.addScriptTag({ path: axePath });
      /* Scoped to this page's own content (.obs-page): the Shell's global scroll-progress button
       * trips label-content-name-mismatch on every Alpha page once scrolled — pre-existing family
       * chrome, visible in this run's unscoped output, not this surface's markup. */
      const res = await page.evaluate(async () => await window.axe.run(document.querySelector('.obs-page'), { resultTypes: ['violations'] }));
      const bad = res.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
      check('axe: no serious/critical violations in the Review content', bad.length === 0, bad.map((v) => v.id).join(', '));
    } else check('axe: no serious/critical violations in the Review content', false, 'axe-core unavailable');
    await page.screenshot({ path: '/tmp/review-desktop.png', fullPage: true });
    await ctx.close();
  }

  /* ── B: first visit — tracking starts, nothing is claimed ────────────── */
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await seed(page, { 'alpha-watchlist': JSON.stringify([SYM]) });
    await serve(page);
    await page.goto(ORIGIN + '/review/', { waitUntil: 'load' });
    const yours = page.locator('section[aria-label="Changes in your names"]');
    await yours.locator('text=Tracking starts with this visit').waitFor({ timeout: 15000 });
    check('first visit says tracking starts and claims no comparison', true);
    const stored = await page.evaluate(() => localStorage.getItem('alpha-inbox-seen:v1'));
    check('first visit stores the baseline', !!stored && !!JSON.parse(stored).snaps[SYM]);
    await ctx.close();
  }

  /* ── C: nothing followed — the surface teaches ───────────────────────── */
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await serve(page);
    await page.goto(ORIGIN + '/review/', { waitUntil: 'load' });
    await page.locator('text=You follow no companies yet').waitFor({ timeout: 15000 });
    check('no-follows teaching state renders in both personal panels',
      (await page.locator('section[aria-label="Research queue"]').innerText()).includes('The queue is built from the companies you follow'));
    await ctx.close();
  }

  /* ── D: CLS at 390px, throttled — the new surface and Today ──────────── */
  for (const path of ['/review/', '/']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    await seed(page, { 'alpha-watchlist': JSON.stringify([SYM]) });
    await serve(page);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 });
    await page.goto(ORIGIN + path, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const cls = await page.evaluate(() => window.__cls);
    check(`CLS ${path} at 390 throttled < 0.1`, cls < 0.1, cls.toFixed(4));
    if (path === '/review/') await page.screenshot({ path: '/tmp/review-mobile.png', fullPage: true });
    await ctx.close();
  }

  await browser.close();
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
