/* Exercises the shared helper and CSS on actual built pages, without live market requests.
 * Set NODE_PATH to a Playwright installation and CHROMIUM if needed. */
const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { resolve, join } = require('node:path');
const { stripTypeScriptTypes } = require('node:module');
const { chromium } = require('playwright');

const root = resolve(__dirname, '../../../../');
const modulePath = '/__quote_fixture__/sites/packages/ui/src/nse-quotes.mjs';
const calendarPath = '/__quote_fixture__/apps/tripwire/src/calendar.ts';
const cases = [
  ['alpha', '/screen/', '[data-price-pulse]'],
  ['tripwire', '/book/', '[data-tw-net]'],
  ['rulebook', '/calls/', '[data-c="net"]'],
];

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  try {
    for (const [site, routePath, selector] of cases) {
      const page = await browser.newPage({ viewport: { width: 390, height: 900 }, reducedMotion: 'no-preference', serviceWorkers: 'block' });
      const dist = resolve(root, 'sites', site, 'dist');
      const origin = 'https://' + site + '.test';
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin || url.pathname.startsWith('/api/')) return route.fulfill({ status: 503 });
        if (url.pathname === modulePath) return route.fulfill({
          contentType: 'text/javascript', body: readFileSync(join(root, modulePath.replace('/__quote_fixture__', '')), 'utf8'),
        });
        if (url.pathname === calendarPath) return route.fulfill({
          contentType: 'text/javascript', body: stripTypeScriptTypes(readFileSync(join(root, calendarPath.replace('/__quote_fixture__', '')), 'utf8')),
        });
        const file = join(dist, decodeURIComponent(url.pathname), url.pathname.endsWith('/') ? 'index.html' : '');
        return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
      });
      assert.equal((await page.goto(origin + routePath)).status(), 200, site);
      /* Tripwire's book opens on "One at a time" on a phone; its table (where the net figure glows) is one tap away. */
      const tableView = page.locator('[data-book-view="table"][data-book-view-toggle]');
      if (await tableView.count()) await tableView.click();
      const figure = page.locator(selector).first();
      await figure.waitFor();
      const result = await figure.evaluate(async (el, modulePath) => {
        const module = await import(modulePath);
        const before = getComputedStyle(el).color;
        const layoutBefore = [el.offsetWidth, el.offsetHeight, document.documentElement.scrollWidth];
        const dataDirection = () => el.dataset.dir ?? null;
        const halo = () => el.getAnimations({subtree:true}).find(a => a.animationName === 'quote-halo');
        const lift = () => el.getAnimations().find(a => a.animationName === 'quote-lift');
        const paint = () => getComputedStyle(el,'::after');
        module.glowPrice(el, null, 100);
        module.glowPrice(el, 100, 100);
        const initial = [dataDirection(), paint().animationName];
        module.glowPrice(el, 100, 101);
        const created = halo();
        const directionUp = el.dataset.dir;
        const duration = paint().animationDuration;
        if (!created) throw Error('the rendered quote did not get its halo');
        created.pause();
        created.currentTime = 0;
        const start = Number(paint().opacity);
        created.currentTime = 230;
        const peak = Number(paint().opacity);
        if (lift()) { const moving = lift(); moving.pause(); moving.currentTime = 270; }
        const ink = getComputedStyle(el).color;
        const upTint = getComputedStyle(el).getPropertyValue('--g').trim();
        module.glowPrice(el, 101, 102);
        const sameUp = halo() === created;
        module.glowPrice(el, 102, 99);
        const sameDown = halo() === created;
        const downTint = getComputedStyle(el).getPropertyValue('--g').trim();
        const directionDown = el.dataset.dir;
        created.currentTime = 700;
        const fade = Number(paint().opacity);
        created.currentTime = 1000;
        const end = Number(paint().opacity);
        const layoutAfter = [el.offsetWidth, el.offsetHeight, document.documentElement.scrollWidth];
        module.glowPrice(el, 99, null);
        const stale = [dataDirection(), paint().animationName];
        return { before, ink, layoutBefore, layoutAfter, initial, stale, sameUp, sameDown, directionUp, directionDown,
          duration, start, peak, fade, end, upTint, downTint };
      }, modulePath);
      assert.deepEqual(result.initial, [null,'none']);
      assert.deepEqual(result.stale, [null,'none']);
      assert.equal(result.directionUp, 'up');
      assert.equal(result.directionDown, 'down');
      assert.ok(result.upTint && result.downTint && result.upTint !== result.downTint);
      assert.ok(result.sameUp && result.sameDown, site + ' bursts retain the animation');
      assert.equal(result.duration, '1s');
      assert.equal(result.start, 0);
      assert.ok(result.peak >= .98 && result.fade > 0 && result.fade < result.peak);
      assert.equal(result.end, 0);
      assert.equal(result.ink, result.before, 'a moving quote keeps its signed ink');
      assert.deepEqual(result.layoutAfter, result.layoutBefore, site + ' quote leaves layout steady');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const reduced = await figure.evaluate(async (el, modulePath) => {
        const { glowPrice } = await import(modulePath);
        const before = getComputedStyle(el).color;
        glowPrice(el, 99, 98);
        return [el.dataset.dir ?? null, getComputedStyle(el,'::after').animationName, getComputedStyle(el).color === before];
      }, modulePath);
      assert.deepEqual(reduced, [null, 'none', true]);
      assert.deepEqual(errors, [], site + ' browser errors');
      console.log(site, routePath, '1s halo, both directions, no repeat flash, no layout shift, reduced motion');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
