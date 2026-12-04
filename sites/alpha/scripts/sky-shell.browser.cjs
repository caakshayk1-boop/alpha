/* Offline Playwright pass against the actual built Alpha pages. Does not contact the production API. */
const assert = require('node:assert/strict');
const { existsSync, readdirSync, statSync } = require('node:fs');
const { join, resolve, relative } = require('node:path');
const { chromium } = require('playwright');
const root = process.env.ALPHA_DIST ?? resolve(__dirname, '../dist');
const origin = 'https://alpha-shell.test';
const fixture = {
  schema: 'askakshay-market-ticker/1',
  quotes: [{id:'vix', value:16.42, change:-0.31, asOf:'2026-12-03', basis:'Delayed quote', source:'Fixture source', unit:'pts', decimals:2}],
  movers: {asOf:'2026-12-02', coverage:2, total:2, up:[{symbol:'UPSTOCK',change:2}], down:[{symbol:'DOWNSTOCK',change:-1}]},
};
function firstRoute(folder){
  function visit(path){
    for(const name of readdirSync(path).sort()){
      const child=join(path,name);
      if(statSync(child).isDirectory()){
        const match=visit(child);
        if(match)return match;
      }else if (name==='index.html')return child;
    }
  }
  const path=visit(join(root,folder));
  assert.ok(path, 'At least one sample export in '+folder);
  return '/'+relative(root,path).replace(/index\.html$/,'');
}
const cases={
  home:'/', company:existsSync(join(root,'company/TCS/index.html'))?'/company/TCS/':firstRoute('company'),
  journal:'/reads/', study:firstRoute('reads/study'), spotlight:firstRoute('reads/spotlight'),
  status:'/status/', heatmap:'/map/', markets:'/markets/',
};
(async()=>{
  const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  try {
    for(const width of [320,390,1440]){
      const phone=width<860;
      const page=await browser.newPage({viewport:{width,height:820},hasTouch:phone,locale:'en-IN',reducedMotion:'reduce',serviceWorkers:'block'});
      page.setDefaultTimeout(8000);
      await page.addInitScript(()=>{
        const scrollTo=window.scrollTo.bind(window);
        window.scrollTo=(...args)=>{
          if(typeof args[0]==='object')window.__scrollBehavior=args[0].behavior;
          return scrollTo(...args);
        };
      });
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.clock.install({time:new Date('2026-12-03T12:00:00Z')});
      await page.route('**/*',route=>{
        const u=new URL(route.request().url());
        if(u.origin!==origin)return route.fulfill({status:404});
        if(u.pathname==='/api/market-ticker')return route.fulfill({json:fixture});
        const path=join(root,decodeURIComponent(u.pathname),u.pathname.endsWith('/')?'index.html':'');
        return existsSync(path)&&statSync(path).isFile()?route.fulfill({path}):route.fulfill({status:503,body:'{}'});
      });
      for(const [name,route] of Object.entries(cases)){
        await page.goto(origin+route);
        assert.equal(await page.locator('main#main').count(),1,route+' one main');
        const ticker=page.locator('[data-market-ticker]');
        const ring=page.getByRole('button',{name:'Back to top',includeHidden:true});
        assert.equal(await ticker.count(),1,route+' one ticker');
        assert.equal(await ring.count(),1,route+' one scroll ring');
        const sky=await page.locator('.sky-body').count();
        if(name==='home'||name==='company'||name==='journal'||name==='study'||name==='spotlight'||name==='status')assert.equal(sky,1,route+' Sky layout');
        if(name==='heatmap'||name==='markets')assert.equal(sky,0,route+' standard layout');
        if(sky){
          assert.equal(await page.locator('header.sky-bar').count(),1,route+' one header');
          assert.equal(await page.getByRole('navigation',{name:'Observatory',exact:true}).count(),1,route+' one visible nav');
          await page.waitForFunction(()=>document.querySelector('.sky-bar + [data-market-ticker]')!==null);
        }
        const disclosure=ticker.locator('summary');
        assert.ok((await disclosure.boundingBox()).height>=44,route+' tap target');
        if(phone)await disclosure.tap();else{await disclosure.focus();await page.keyboard.press('Enter');}
        await ticker.getByText('UPSTOCK',{exact:true}).waitFor();
        await ticker.getByText('DOWNSTOCK',{exact:true}).waitFor();
        assert.match(await ticker.locator('[data-ticker-coverage]').innerText(),/2 of 2/);
        await disclosure.click();
        assert.equal(await ticker.locator('details').getAttribute('open'),null,route+' closes');
        if(width===320){
          // The existing Journal Spotlight can exceed 320px. Prove the restored chrome
          // neither extends the document nor paints outside the viewport at this width.
          assert.ok(await ticker.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1;}),route+' ticker fits @320');
          const widths=await page.evaluate(()=>{
            const root=document.documentElement, controls=[...document.querySelectorAll('[data-market-ticker],[data-scroll-progress]')];
            const before=root.scrollWidth, styles=controls.map(el=>el.style.getPropertyValue('display'));
            controls.forEach(el=>el.style.setProperty('display','none'));
            const without=root.scrollWidth;
            controls.forEach((el,i)=>el.style.setProperty('display',styles[i]));
            return [before,without];
          });
          assert.ok(widths[0]<=widths[1],route+' new controls add no horizontal overflow @320');
        }else assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' no horizontal overflow @'+width);
        const height=await page.evaluate(()=>document.scrollingElement.scrollHeight-innerHeight);
        if(height>=200){
          await page.evaluate(()=>window.scrollTo(0,(document.scrollingElement.scrollHeight-innerHeight)/2));
          await ring.waitFor();
          await page.waitForFunction(()=>{const n=parseInt(document.querySelector('[data-scroll-progress-value]').textContent,10);return n>=40&&n<=60;});
          if(phone){
            const a=await ring.boundingBox(), b=await page.locator(sky?'.sky-dock':'.tabbar-m').boundingBox();
            assert.ok(a.y+a.height+6<=b.y,route+' ring is above its mobile dock');
            assert.ok(await ring.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),route+' phone ring is actually tappable');
            await ring.tap();
          }else{await ring.focus();await page.keyboard.press('Enter');}
          await page.waitForFunction(()=>document.scrollingElement.scrollTop<=1);
          assert.equal(await page.evaluate(()=>window.__scrollBehavior),'instant',route+' respects reduced motion');
          assert.equal(await page.evaluate(()=>document.activeElement===(document.querySelector('main h1')??document.querySelector('main'))),true,route+' focus returns to page start');
        }
        if(name==='heatmap'){
          const tile=page.locator('a[aria-haspopup="dialog"]').first();
          await tile.waitFor();
          await tile.click();
          const panel=page.locator('.hm-inspector[open]');
          await panel.waitFor();
          assert.equal(await panel.evaluate(el=>el.matches(':modal')),phone,route+' correct drawer mode');
          if(phone&&await ring.isVisible()){
            assert.equal(await ring.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),false,route+' ring stays below the modal');
          }
          await panel.getByRole('button',{name:/close/i}).click();
          await panel.waitFor({state:'hidden'});
          assert.equal(await ticker.count(),1,'closing drawer does not duplicate or remove ticker');
        }
        console.log('Alpha shell chrome @'+width, name, route);
      }
      assert.deepEqual(errors,[],'no page errors @'+width);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e);process.exitCode=1; });
