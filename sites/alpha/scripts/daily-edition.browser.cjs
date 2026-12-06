const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const dist=join(__dirname,'..','dist');
const origin='https://alpha.test';
(async()=>{
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
  try{
    const { dailyEdition }=await import('../src/lib/daily-edition.ts');
    const s=JSON.parse(readFileSync(join(dist,'data/screen.json'),'utf8').replace(/\bNaN\b/g,'null'));
    const expected=dailyEdition(s,s.breadth.as_of);
    assert.ok(expected.coverage.eligible>0,'public screen fixture must have eligible rows');
    const context=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce'});
    await context.route(origin+'/**',r=>{
      const {pathname}=new URL(r.request().url());
      if(pathname.startsWith('/api/'))return r.fulfill({status:503,json:{}});
      const path=join(dist,pathname,pathname.endsWith('/')?'index.html':'');
      return existsSync(path)?r.fulfill({path}):r.fulfill({status:404,body:''});
    });
    const page=await context.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:860});
      const res=await page.goto(origin+'/brief/?width='+width+'#daily-edition');
      assert.equal(res.status(),200);
      const edition=page.locator('#daily-edition');
      await edition.getByRole('heading',{name:'Alpha Daily Edition'}).waitFor();
      assert.equal(await edition.locator('time').first().getAttribute('datetime'),expected.asOf);
      const count=(n)=>n.toLocaleString('en-IN');
      assert.match(await edition.locator('[data-edition-finding] h3').innerText(),
        new RegExp(count(expected.aligned)+' of '+count(expected.coverage.eligible)+' eligible'));
      assert.deepEqual(await edition.locator('[data-edition-symbol]').evaluateAll(els=>els.map(e=>e.dataset.editionSymbol)),expected.watch.map(c=>c.sym));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflows at '+width);
      assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://alpha.askakshay.com/brief/');
      // Re-scoped (Phase 4E, 6 Dec 2026): the legacy Brief sections this asserted — the
      // Barometer, the regime, breadth at the close — were deliberately moved off /brief/
      // to their one home on /markets/ (purpose audit §4.1; brief/index.astro says so in
      // its header and prints the pointer line asserted below). The guard is unchanged in
      // intent: /brief/ must not silently lose content around the Daily Edition. It now
      // expects the Brief's own surviving sections exactly once each, plus the signpost
      // that replaced the moved market-state sections.
      assert.equal(await page.getByRole('heading',{name:'Sector leaders'}).count(),1);
      assert.equal(await page.getByRole('heading',{name:'Breakouts'}).count(),1);
      const pointer = page.locator('p.asof').filter({hasText:'Market state'});
      assert.match(await pointer.innerText(),/Barometer, the regime and breadth at the close/);
      assert.equal(await pointer.getByRole('link',{name:'Markets'}).getAttribute('href'),'/markets/');
      await edition.getByText('Data and selection rules',{exact:true}).click();
      await edition.getByText(/Excluded once in this order/).waitFor();
      assert.equal(await edition.getByRole('link',{name:'Published screen data'}).getAttribute('href'),'/data/screen.json');
      if(width===1440&&expected.watch.length){
        const sym=expected.watch[0].sym;
        await edition.getByRole('link',{name:'Company evidence for '+sym}).click();
        await page.waitForURL(origin+'/company/'+sym.replaceAll('&','_')+'/');
        assert.equal(await page.locator('main h1').count(),1);
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Daily Edition: canonical and date, source coverage, deterministic shortlist, company evidence, legacy Brief, 4 widths passed.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
