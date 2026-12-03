/* Real Chromium test against each Astro export, with the market endpoint intercepted. */
const assert = require('node:assert/strict');
const { existsSync, readFileSync, statSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { chromium } = require('playwright');
const outputPath = process.env.SITES_DIST_ROOT ?? resolve(__dirname,'../../../');
const ids = ['nifty','banknifty','vix','usdinr','myrinr','usdidr','aedinr','inridr','myridr','gold','silver','brent'];
const fixture = {
  schema:'askakshay-market-ticker/1',
  quotes: ids.map((id,i) => ({id, value: i === 10 ? null : 15 + i, change: i%2 ? -0.57 : 0.12,
    asOf: i === 11 ? '2020-12-01' : '2025-12-01', basis: i > 2 && i < 9 ? 'Reference rate' : 'Delayed quote', source:'Fixture source', sourceUrl:i===10 ? 'https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices' : null, unit:i>8 ? 'USD per unit' : '', decimals:2})),
  movers:{asOf:'2025-12-01',coverage:970,total:981,up:[1,2,3,4,5,6].map(i=>({symbol:'GAIN'+i,change:i})),down:[1,2,3,4,5,6].map(i=>({symbol:'LOSS'+i,change:-i}))},
};
(async () => {
  const browser=await chromium.launch(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {});
  try {
    for (const site of ['alpha','tripwire','rulebook']) {
      const root=join(outputPath,site,'dist');
      const record=site === 'alpha' ? '/markets/' : '/record/';
      for (const path of ['/',record]) {
        const html = readFileSync(join(root,path,'index.html'),'utf8');
        assert.equal((html.match(/<section[^>]*data-market-ticker(?:[\s=>])/g)||[]).length,1,site + path);
        assert.ok(!html.includes('ticker-area'), 'old Alpha ticker is not rendered');
      }
      for (const width of [320,390,1280]) {
        const page=await browser.newPage({viewport:{width,height:800},locale:'en-IN',reducedMotion:'reduce',hasTouch:width === 390,serviceWorkers:'block'});
        page.setDefaultTimeout(8000);
        const origin='https://'+site+'.test';
        let calls=0, serve = width !== 1280;
        const errors=[];
        page.on('pageerror', e=>errors.push(e.message));
        await page.route('**/*',route=>{
          const u=new URL(route.request().url());
          if (u.origin!==origin) return route.fulfill({status:404});
          if (u.pathname==='/api/market-ticker') {
            calls++;
            return serve ? route.fulfill({json:fixture}) : route.fulfill({status:503,body:'{}'});
          }
          if (u.pathname.startsWith('/api/')) return route.fulfill({status:503,body:'{}'});
          const p=join(root,u.pathname,u.pathname.endsWith('/') ? 'index.html':'');
          return existsSync(p) && statSync(p).isFile() ? route.fulfill({path:p}) : route.fulfill({status:404});
        });
        await page.goto(origin+(width === 390 ? record : '/'));
        const ticker=page.locator('[data-market-ticker]');
        const open=ticker.locator('summary');
        assert.ok((await open.boundingBox()).height>=44);
        assert.ok(await ticker.locator('[data-ticker-status]').isHidden());
        if (width === 390) await open.tap();
        else { await open.focus(); await page.keyboard.press('Enter'); }
        await ticker.locator('details[open]').waitFor();
        if (serve) {
          await ticker.getByText('GAIN6',{exact:true}).waitFor();
          assert.deepEqual(await ticker.locator('[data-ticker-movers="up"] strong').allTextContents(),['GAIN6','GAIN5','GAIN4','GAIN3','GAIN2']);
          assert.deepEqual(await ticker.locator('[data-ticker-movers="down"] strong').allTextContents(),['LOSS6','LOSS5','LOSS4','LOSS3','LOSS2']);
          assert.match(await ticker.locator('[data-ticker-coverage]').textContent(),/970 of 981/);
          const aed = ticker.getByRole('list',{name:'Currencies',exact:true}).locator('li').filter({hasText:'AED/INR'});
          assert.match(await aed.innerText(),/AED\/INR/);
          assert.match(await aed.locator('.market-ticker-meta').innerText(),/Reference rate · Fixture source · 1 Dec 2025/);
          assert.match(await ticker.locator('[data-ticker-group="commodities"]').innerText(),/Silver\s+—\s+Unavailable.*Brent oil/s);
          assert.match(await ticker.locator('[data-ticker-group="commodities"]').innerText(),/Stale quote/);
          assert.equal(await ticker.getByRole('link',{name:/Silver price source/}).getAttribute('href'),'https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices');
        } else {
          await ticker.getByText('Market data is unavailable. No prices are shown.',{exact:true}).waitFor();
          assert.equal(await ticker.locator('[data-ticker-movers] strong').count(),0);
          assert.ok(!(await ticker.innerText()).includes('15.00'));
        }
        assert.equal(calls,1,'one shared fetch for each page');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),site+' no overflow @'+width);
        await open.focus(); await page.keyboard.press('Space');
        assert.equal(await ticker.locator('details[open]').count(),0);
        assert.deepEqual(errors,[]);
        await page.close();
      }
      console.log('market ticker:',site,'320/390/1280, fixture/unavailable, touch and keyboard passed');
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
