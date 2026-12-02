const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
const dist = join(__dirname,'../dist');
const base = 'https://alpha.test';

(async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ reducedMotion:'reduce' });
    await ctx.route(base+'/**', route => {
      const p = new URL(route.request().url()).pathname;
      const f = join(dist,p,p.endsWith('/') ? 'index.html' : '');
      return existsSync(f) ? route.fulfill({path:f}) : route.fulfill({status:404,body:''});
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    for(const width of [320,390,768,1280]){
      await page.setViewportSize({width,height:840});
      await page.goto(base+'/reads/');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      assert.equal(await page.locator('main h1').count(),1);
      assert.ok(await page.locator('.weekly-changes ul > li').count()>=1);
    }
    await page.setViewportSize({width:390,height:840});
    await page.locator('.weekly-edition a').first().press('Enter');
    const id=decodeURIComponent(new URL(page.url()).hash.slice(1));
    const article=page.locator('.weekly-study').first();
    assert.equal(await article.getAttribute('id'),id);
    const evidence=article.getByRole('link',{name:'Evidence used'});
    await evidence.press('Enter');
    const details=article.locator('details[id^="facts-"]');
    await details.locator('li').first().waitFor({state:'visible'});
    assert.equal(await details.evaluate(el=>el.open),true);
    assert.match(await details.innerText(),/no direct filing links/);
    const heldLink=page.locator('.weekly-review-list a').first();
    const hash=await heldLink.getAttribute('href');
    const held=page.locator('.weekly-archive').filter({has:page.locator('summary', {hasText:'under review'})}).first();
    if(await held.count()){
      assert.equal(await held.evaluate(el=>el.open),false);
      await heldLink.press('Enter');
      await page.waitForFunction(h=>document.getElementById(decodeURIComponent(h.slice(1)))?.open === true,hash);
    }
    assert.deepEqual(errors,[]);
    console.log({corrections:await page.locator('.weekly-log li').count(),openReviews:await page.locator('.weekly-review-list li').count(),articleAnchors:true,evidence:true,archivedHold:true,errors});
    if(process.env.WEEKLY_SCREENSHOT) {
      await page.goto(base+'/reads/');
      await page.screenshot({path:process.env.WEEKLY_SCREENSHOT});
    }
  } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
