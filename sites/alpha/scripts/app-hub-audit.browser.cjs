// Run against the built Alpha preview (requires Playwright and Chromium):
// node sites/alpha/scripts/app-hub-audit.browser.cjs [origin]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { resolve, extname, sep } = require('node:path');
const dist = resolve(__dirname, '../dist');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
async function verifyOffline(browser) {
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      const file = resolve(dist, '.' + pathname, pathname.endsWith('/') ? 'index.html' : '');
      if (!file.startsWith(dist + sep)) throw new Error('Outside dist');
      res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream');
      res.end(await readFile(file));
    } catch { res.statusCode = 404; res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + server.address().port;
  const page = await browser.newPage();
  try {
    await page.goto(url + '/research/');
    const manifestURL = await page.locator('link[rel=manifest]').getAttribute('href');
    const manifest = await (await page.request.get(url + manifestURL)).json();
    assert.ok(manifest.icons.some(i => i.sizes.includes('192x192')));
    assert.ok(manifest.icons.some(i => i.sizes.includes('512x512')));
    assert.equal(manifest.display, 'standalone');
    await page.waitForFunction(() => navigator.serviceWorker.controller != null);
    await page.reload();
    assert.equal(await page.locator('[data-alpha-offline]').isVisible(), false);
    await page.waitForFunction(async () => Boolean(await caches.match(location.origin + '/research/')));
    await page.context().setOffline(true);
    server.close();
    server.closeAllConnections(); // page emulation alone does not stop the service worker's own fetch
    await page.locator('[data-alpha-offline]').waitFor();
    await page.goto(url + '/research/');
    await page.locator('[data-alpha-offline]').waitFor();
    await page.goto(url + '/unvisited-offline-fixture/');
    await page.getByRole('heading', { name: 'You are offline' }).waitFor();
    console.log('Manifest and service-worker control, online banner hidden, cached research and uncached offline fallback passed');
  } finally { server.close(); server.closeAllConnections(); await page.close(); }
}
const origin = process.argv[2] || 'http://127.0.0.1:4321';
const now = new Date('2026-12-10T08:00:00Z');
const cols = ['sym', 'name', 'sector', 'price', 'price_as_of', 'r1d', 'mcap', 'comp'];
const screen = { as_of: '2026-12-09', cols, rows: [
  ['TCS', 'Tata Consultancy Services', 'Technology', 2600, '2026-12-09', -1.2, 100000, 77],
  ['INFY', 'Infosys', 'Technology', 1550, '2026-12-08', -0.4, 100000, 74],
] };
const news = [
  ['A US mansion sets a listing record', 'mansion'],
  ['RBI reviews repo rate', 'rbi'],
  ['Infosys wins a large deal', 'infy'],
].map(([title, slug]) => ({ title, link: 'https://example.org/' + slug, source: 'Fixture', published: '2026-12-10T07:30:00Z' }));
const quotes = { ok: true, quotes: [{ id: 'nifty', name: 'Nifty 50', group: 'India', dp: 0, prefix: '', price: 25001, prev: 25000, pct: .004, at: Date.parse('2026-12-09T09:59:00Z') / 1000 }] };
(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    for (const width of [320, 390, 1440]) {
      const page = await browser.newPage({ viewport: {width, height: 840}, reducedMotion: 'reduce', serviceWorkers: 'block' });
      await page.clock.setFixedTime(now);
      const errors = []; page.on('pageerror', e => errors.push(e.message));
      let failing = false;
      await page.route('**/data/screen-lite.json', r => r.fulfill({ json: screen }));
      await page.route('**/data/news.json', r => r.fulfill({ json: news }));
      await page.route('**/api/**', (r) => {
        const url = new URL(r.request().url());
        if (url.pathname === '/api/quotes') return r.fulfill(failing ? { status: 502, json: { ok: false } } : { json: quotes });
        if (url.pathname === '/api/live') return r.fulfill({ json: { ok: true, quotes: url.searchParams.get('part') === '0' ? { TCS: [2620, 2600, (now.getTime() - 300000) / 1000] } : {} } });
        return r.fulfill({ status: 502, json: { ok: false } });
      });
      await page.goto(origin + '/');
      await page.getByText(/Older delayed quote/).first().waitFor();
      await page.getByText(/Mixed sources/).waitFor();
      const headlines = page.locator('[aria-labelledby=h-news]');
      await headlines.getByText('RBI reviews repo rate').waitFor();
      assert.equal(await headlines.getByText(/mansion/).count(), 0);
      assert.equal(await page.getByRole('link', { name: 'Explore', exact: true }).getAttribute('href'), '/research/');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);

      await page.evaluate(() => scrollTo(0, 420));
      const header = await page.locator('.hub-top').evaluate(el => {
        const r = el.getBoundingClientRect();
        return { top: r.top, bg: getComputedStyle(el).backgroundColor, covered: !el.contains(document.elementFromPoint(r.left + 10, r.top + 10)) };
      });
      assert.equal(header.top, 0);
      assert.match(header.bg, /^rgb\(/);
      assert.equal(header.covered, false);

      await page.keyboard.press('/');
      const finder = page.getByRole('dialog', { name: 'Search companies' });
      const input = finder.getByRole('combobox');
      await input.waitFor();
      await page.keyboard.press('Shift+Tab');
      assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), 'Cancel');
      await page.keyboard.press('Tab');
      assert.equal(await input.evaluate(el => document.activeElement === el), true);
      await input.fill('TCS');
      await page.keyboard.press('Enter');
      const company = page.getByRole('dialog', { name: 'Tata Consultancy Services' });
      await company.getByText(/Delayed quote.*Yahoo Finance/).waitFor();
      await company.getByRole('button', { name: 'Follow', exact: true }).click();
      await company.getByRole('button', { name: /Set a trip/ }).click();
      const warning = company.getByText(/No background, push or email alerts/);
      const save = company.getByRole('button', { name: 'Save trip' });
      await warning.waitFor();
      assert.equal(await save.getAttribute('aria-describedby'), await warning.getAttribute('id'));
      assert.ok((await warning.boundingBox()).y < (await save.boundingBox()).y);
      await save.click();
      await page.keyboard.press('Escape');
      await company.waitFor({ state: 'hidden' });
      await page.goto(origin + '/#watch');
      await page.reload();
      await page.locator('.hub-view').getByRole('button', { name: /TCS/ }).waitFor();
      await page.goto(origin + '/#trips');
      await page.getByText(/TCS rises above/).first().waitFor();

      failing = true;
      await page.goto(origin + '/');
      await page.getByText(/Quote refresh failed/).waitFor();
      assert.match(await page.locator('.hero .hero-num').innerText(), /^—(?:\s*—)?$/);
      assert.equal(await page.getByText('Offline on this device').count(), 0);
      await page.context().setOffline(true);
      await page.getByText('Offline on this device').waitFor();
      assert.deepEqual(errors, []);
      if (process.env.ALPHA_SCREENSHOTS) {
        await page.context().setOffline(false);
        failing = false;
        await page.reload();
        await page.getByText(/Older delayed quote/).first().waitFor();
        await page.screenshot({ path: process.env.ALPHA_SCREENSHOTS + '/alpha-' + width + '.png' });
      }
      await page.close();
      console.log(width + 'px: date basis, news, sticky header, keyboard, follow, trips, failed quote and offline passed');
    }
    await verifyOffline(browser);
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
