/* The Compare Tray's W-09 contract on the built Screener (blueprint §7 W-09; Phase 1 part 3):
   names can be added from any card — here, from the Screener's rows — the tray persists across the
   site, two is the minimum and four the maximum, and a fifth is refused from every surface, the rows
   included. Run with NODE_PATH pointing at the repo's Playwright install; serves this site's dist. */
const { existsSync, statSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
const dist = join(__dirname, '..', 'dist');
const ORIGIN = 'https://alpha.test';
let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗ FAIL'} ${name}${extra ? ` — ${extra}` : ''}`); if (!ok) failures++; };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.route('**/*', (req) => {
    const u = new URL(req.request().url());
    if (u.origin !== ORIGIN || u.pathname.startsWith('/api/')) return req.fulfill({ status: 503, body: '{}' });
    const file = join(dist, decodeURIComponent(u.pathname), u.pathname.endsWith('/') ? 'index.html' : '');
    return existsSync(file) && statSync(file).isFile() ? req.fulfill({ path: file }) : req.fulfill({ status: 404, body: '' });
  });
  await page.goto(ORIGIN + '/screen/', { waitUntil: 'load' });
  await page.locator('.cmp-add').first().waitFor({ timeout: 15000 });
  const adds = page.locator('.cmp-add', { hasText: '+ Compare' });
  check('rows carry an add-to-compare switch', (await adds.count()) > 40, `${await adds.count()} on page 1`);
  await page.locator('.cmp-add').first().click();
  await page.waitForTimeout(400);
  check('the row switch flips to In tray', (await page.locator('.cmp-add[aria-pressed="true"]').count()) === 1);
  const trayText = await page.locator('.cmp-tray').innerText();
  check('the tray shows the pick and the pick-one-more hint', trayText.includes('Pick one more company to compare'), trayText.replace(/\n/g, ' · '));
  for (let i = 0; i < 3; i++) { await page.locator('.cmp-add', { hasText: '+ Compare' }).first().click(); await page.waitForTimeout(250); }
  check('four names are in the tray', (await page.locator('.cmp-add[aria-pressed="true"]').count()) === 4);
  check('a fifth is refused from the rows (switches disabled at the cap)',
    (await page.locator('.cmp-add', { hasText: '+ Compare' }).count()) === 0
    && (await page.locator('.cmp-add:disabled').count()) > 0, `${await page.locator('.cmp-add:disabled').count()} disabled`);
  await page.locator('.cmp-tray [aria-label^="Remove"]').first().click();
  await page.waitForTimeout(400);
  check('removing one in the tray re-opens the rows', (await page.locator('.cmp-add', { hasText: '+ Compare' }).count()) > 0);
  await browser.close();
  console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
