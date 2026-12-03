/* Homepage and Practice disclosure checks on the built Rulebook, no live requests. */
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
const dist = join(__dirname, '..', 'dist');
const origin = 'https://rulebook.test';

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {});
  try {
    for (const width of [320, 390, 1280]) {
      const page = await browser.newPage({ viewport:{width,height:850}, reducedMotion:'reduce', serviceWorkers:'block' });
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin || url.pathname.startsWith('/api/')) return route.fulfill({status:503});
        const file = join(dist, decodeURIComponent(url.pathname), url.pathname.endsWith('/') ? 'index.html' : '');
        return existsSync(file) ? route.fulfill({path:file}) : route.fulfill({status:404});
      });
      await page.goto(origin+'/');
      const answer=page.locator('[data-home-account]');
      assert.equal(await answer.count(),1);
      assert.match(await answer.getByRole('heading').innerText(),/Paper equity|Filed paper equity/);
      const status=await answer.getAttribute('data-home-account');
      const amount=await answer.locator('.rb-close-number').innerText();
      assert.ok((await page.locator('main .rb-optional').count())>=3);
      assert.equal(await page.locator('main .rb-optional[open]').count(),0);
      if (status==='tied') assert.match(await answer.locator('.rb-close-formula').innerText(),/cash \+ .*open shares at that close/);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      if (width===390 && process.env.SHOTS) await page.screenshot({ path:join(process.env.SHOTS,'rulebook-home-390.png') });
      const button=page.locator('#account-detail summary');
      await button.focus();
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('#account-detail[open]').count(),1);
      assert.ok(await page.locator('#account-detail figure').isVisible());
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('#account-detail[open]').count(),0);
      if(status==='tied'){
        await answer.getByRole('link',{name:'Check how the account balances'}).click();
        await page.waitForURL('**/calls/#account-reconciliation');
        assert.equal(await page.locator('.account-bridge .bridge-total dd').first().innerText(),amount);
      }
      await page.goto(origin+'/practice/');
      assert.equal(await page.locator('main details[open]').count(),0);
      assert.ok(await page.getByText('No broker connection.',{exact:false}).first().isVisible());
      assert.equal(await page.getByRole('link',{name:/The Gate Check one paper entry/}).getAttribute('href'),'/gate/');
      assert.equal(await page.getByRole('link',{name:/The Plan Write a monthly plan/}).getAttribute('href'),'/plan/');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      if (width===390 && process.env.SHOTS) await page.screenshot({ path:join(process.env.SHOTS,'rulebook-practice-390.png') });
      assert.deepEqual(errors,[]);
      console.log(width,'one dated answer, details keyboard-operable, Practice routes visible');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
