/* The real built Journal, with all external requests blocked. */
const assert = require('node:assert/strict');
const { existsSync, statSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { chromium } = require('playwright');
const dist = process.env.ALPHA_DIST ?? resolve(__dirname,'../dist');
const origin = 'https://alpha-journal.test';

(async()=>{
  const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  try {
    const page=await browser.newPage({viewport:{width:320,height:820},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin!==origin) return r.abort();
      const f=join(dist,decodeURIComponent(u.pathname),u.pathname.endsWith('/')?'index.html':'');
      return existsSync(f)&&statSync(f).isFile()?r.fulfill({path:f}):r.fulfill({status:503,body:'{}'});
    });
    for(const width of [320,360,390,1440]){
      await page.setViewportSize({width,height:820});
      assert.equal((await page.goto(origin+'/reads/')).status(),200);
      await page.evaluate(()=>document.fonts.ready);
      const dates=page.locator('.journal-index .ji-date');
      assert.ok(await dates.count(), 'Built Journal retains dated index entries');
      const dateLayout=await dates.evaluateAll(nodes=>nodes.map(el=>{
        const box=el.getBoundingClientRect();return {fit:box.left>=0&&box.right<=innerWidth+1, whiteSpace:getComputedStyle(el).whiteSpace};
      }));
      assert.ok(dateLayout.every(v=>v.fit&&v.whiteSpace===(width<=360?'normal':'nowrap')),width+'px: full date labels fit and wide wrapping is unchanged');
      assert.ok(await page.locator('.weekly-spot').first().evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1),width+'px: Spotlight fits its grid');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,width+'px: entire Journal stays inside the viewport');
      assert.equal(await page.locator('#corrections').count(),1,'correction history remains available');
      console.log('Journal full-width check passed @'+width);
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
