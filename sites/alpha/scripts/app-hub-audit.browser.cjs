// CHROMIUM_PATH=/usr/bin/chromium node sites/alpha/scripts/app-hub-audit.browser.cjs [origin]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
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
      await page.locator('.hub-view').getByRole('button', { name: /TCS/ }).waitFor();
      await page.goto(origin + '/#trips');
      await page.getByText(/TCS rises above/).first().waitFor();

      failing = true;
      await page.goto(origin + '/');
      await page.getByText(/Quote refresh failed/).waitFor();
      assert.equal(await page.locator('.hero .hero-num').innerText(), '—');
      assert.equal(await page.getByText('Offline on this device').count(), 0);
      await page.context().setOffline(true);
      await page.getByText('Offline on this device').waitFor();
      assert.deepEqual(errors, []);
      await page.close();
      console.log(width + 'px: date basis, news, sticky header, keyboard, follow, trips, failed quote and offline passed');
    }
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
