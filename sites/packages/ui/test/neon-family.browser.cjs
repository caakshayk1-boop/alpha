/* Runs against the three built distributions. Set NODE_PATH to a Playwright installation. */
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  try {
    for (const [site, inside] of Object.entries({ alpha: '/screen/', tripwire: '/book/', rulebook: '/calls/' })) {
      const dist = resolve(__dirname, '../../../', site, 'dist');
      const origin = 'https://' + site + '.test';
      for (const width of [320, 390, 1280]) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.route('**/*', (route) => {
          const url = new URL(route.request().url());
          if (url.origin !== origin) return route.fulfill({ status: 503 });
          const path = join(dist, decodeURIComponent(url.pathname), url.pathname.endsWith('/') ? 'index.html' : '');
          return existsSync(path) ? route.fulfill({ path }) : route.fulfill({ status: 404 });
        });
        const fits = () => page.evaluate(() => document.documentElement.scrollWidth === innerWidth);
        const body = () => page.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor);
        assert.equal((await page.goto(origin + '/')).status(), 200);
        await page.locator('h1').waitFor();
        assert.equal(await body(), 'rgb(246, 247, 249)');
        assert.equal(await page.locator('main .cover').evaluate((el) => getComputedStyle(el, '::before').backgroundColor), 'rgb(255, 73, 101)');
        assert.equal(await page.locator('main .cover').evaluate((el) => getComputedStyle(el).backgroundColor), 'rgb(16, 16, 20)');
        assert.ok(await fits(), site + ' home reading at ' + width);
        const toggle = page.getByRole('button', { name: 'Terminal mode', exact: true });
        await toggle.focus();
        const outline = () => toggle.evaluate(el => getComputedStyle(el).outlineColor);
        assert.equal(await outline(), 'rgb(183, 25, 58)', site + ' light keyboard focus');
        await page.keyboard.press('Space');
        assert.equal(await outline(), 'rgb(255, 120, 144)', site + ' dark keyboard focus');
        assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
        assert.equal(await body(), 'rgb(13, 13, 17)');
        assert.ok(await fits(), site + ' home terminal at ' + width);
        if (site === 'alpha') {
          const search = page.locator('astro-island:not([ssr]) .cover-search');
          assert.equal(await search.evaluate((el) => getComputedStyle(el).color), 'rgb(25, 8, 13)');
          await search.focus();
          await page.keyboard.press('Enter');
          await page.getByRole('dialog').waitFor();
          await page.keyboard.press('Escape');
          await page.getByRole('dialog').waitFor({ state: 'hidden' });
        }
        if (process.env.SHOTS && width !== 320) {
          await page.evaluate(() => document.activeElement?.blur());
          await page.screenshot({ path: join(process.env.SHOTS, site + '-' + width + '.png') });
        }
        assert.equal((await page.goto(origin + inside)).status(), 200);
        assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
        assert.equal(await body(), 'rgb(13, 13, 17)');
        assert.ok(await fits(), site + ' interior terminal at ' + width);
        await toggle.focus();
        await page.keyboard.press('Enter');
        await page.reload();
        assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
        assert.equal(await body(), 'rgb(246, 247, 249)');
        assert.ok(await fits(), site + ' interior reading at ' + width);
        assert.deepEqual(errors, [], site + ' page errors at ' + width);
        console.log(site, width, 'home + interior, keyboard + reload, no overflow');
        await page.close();
      }
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
