// Run against Alpha's built preview: node sites/alpha/scripts/flows.browser.cjs [origin] [screenshot directory]
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { chromium } = require('playwright');
const origin = process.argv[2] || 'http://127.0.0.1:4531';
const screenshots = process.argv[3];
const archive = JSON.parse(readFileSync(resolve(__dirname, '../../../apps/tripwire/ledger/fiidii.json'), 'utf8'));
const dates = new Set(['03','06','09','11','12','13','17','18','23','27'].map((day) => `2026-11-${day}`));
const rows = archive.rows.filter((row) => dates.has(row.date));
assert.equal(rows.length, 10, 'the dated public rows are needed to replay coverage');
(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 768, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 920 }, serviceWorkers: 'block' });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.clock.setFixedTime(Date.parse('2026-12-02T11:00:00Z'));
      let failed = false;
      await page.route('**/data/fiidii.json', (route) => failed
        ? route.fulfill({ status: 502, json: { ok: false } })
        : route.fulfill({ json: { ...archive, rows } }));
      const response = await page.goto(origin + '/flows/');
      assert.equal(response.status(), 200);
      await page.getByText('0 of 2 expected sessions').waitFor();
      assert.equal(await page.locator('.flows-number').count(), 0);
      await page.getByRole('button', { name: 'Last Month' }).focus();
      await page.keyboard.press('Space');
      await page.getByText('10 of 19 expected sessions').waitFor();
      assert.equal(await page.getByRole('button', { name: 'Last Month' }).getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.flows-number').count(), 2);
      await page.getByText('See session coverage').focus();
      await page.keyboard.press('Enter');
      await page.getByText(/Not in the feed:/).waitFor();
      assert.match(await page.locator('.flows-details p').innerText(), /30 Nov/);
      assert.equal(await page.locator('.flows-table tbody tr').count(), 10);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      assert.deepEqual(errors, []);
      if (screenshots && [390, 1280].includes(width)) {
        await page.getByText('See session coverage').click();
        await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo({ top: 0, behavior: 'instant' }); });
        await page.screenshot({ path: resolve(screenshots, `flows-${width}.png`), fullPage: true });
      }
      if (width === 390) {
        failed = true;
        await page.reload();
        await page.getByText('The flow feed could not be loaded. No values are shown.').waitFor();
        failed = false;
        await page.getByRole('button', { name: 'Try again' }).click();
        await page.getByText('0 of 2 expected sessions').waitFor();
      }
      console.log(`${width}px: MTD absence, November coverage, keyboard disclosure and layout passed`);
      await page.close();
    }
    const page = await browser.newPage({ javaScriptEnabled: false });
    await page.goto(origin + '/flows/');
    await page.getByRole('link', { name: 'NSE’s original report' }).waitFor();
    console.log('No-JavaScript NSE source link present');
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
