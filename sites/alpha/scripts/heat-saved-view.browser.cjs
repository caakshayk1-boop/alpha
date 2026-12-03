const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const base='https://alpha.test';
const dist=join(__dirname,'..','dist');
const key='alpha.heatmap.view.v1';
const mount=async (browser, options={})=>{
  const context=await browser.newContext({reducedMotion:'reduce',serviceWorkers:'block',...options});
  await context.route(base+'/**',r=>{
    const {pathname}=new URL(r.request().url());
    if(pathname.startsWith('/api/'))return r.fulfill({status:503,json:{}});
    const path=join(dist,pathname,pathname.endsWith('/')?'index.html':'');
    return existsSync(path)?r.fulfill({path}):r.fulfill({status:404,body:''});
  });
  return context;
};
const locate=p=>({
  search:p.getByRole('searchbox',{name:'Company name or ticker'}),
  sort:p.getByLabel('Order',{exact:true}),
  source:p.getByRole('combobox',{name:'Price basis'}),
  save:p.getByRole('button',{name:'Save current view'}),
  restore:p.getByRole('button',{name:'Restore saved view'}),
  clear:p.getByRole('button',{name:'Clear saved view'}),
  reset:p.getByRole('button',{name:'Reset',exact:true}),
  list:p.getByRole('button',{name:'List',exact:true}),
  compact:p.getByRole('button',{name:'Compact all'}),
  advanced:p.getByText('More filters',{exact:true}),
});
const status=(p,text)=>p.locator('.hm-saved [role="status"]').filter({hasText:text});
const initialized=p=>p.waitForFunction(()=>Boolean(history.state?.alphaMap));

(async()=>{
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
  try {
    const c=await mount(browser,{viewport:{width:1366,height:850}});
    const p=await c.newPage(), ui=locate(p), errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base+'/map/');
    await initialized(p);
    assert.equal(await ui.restore.isDisabled(),true);
    assert.equal(await ui.clear.isDisabled(),true);
    await ui.list.focus();
    await p.keyboard.press('/');
    assert.equal(await ui.search.evaluate(el=>el===document.activeElement),true);
    assert.equal(await p.getByRole('dialog').count(),0);
    await p.keyboard.type('/');
    assert.equal(await ui.search.inputValue(),'/');
    await ui.list.focus();
    await p.keyboard.press('Control+/');
    assert.equal(await ui.list.evaluate(el=>el===document.activeElement),true);
    await p.evaluate(()=>document.activeElement.blur());
    await p.keyboard.press('/');
    assert.equal(await ui.search.evaluate(el=>el===document.activeElement),false);
    assert.equal(await p.getByRole('dialog').count(),0);
    await ui.search.fill('TCS');
    await ui.source.selectOption('close');
    await ui.list.click();
    await ui.advanced.click();
    await ui.sort.selectOption('swing');
    await p.locator('#heat-results a[href="/company/TCS/"]').click();
    const pane=p.getByRole('dialog');
    await pane.getByRole('heading',{name:'TCS',exact:true}).waitFor();
    await pane.locator('.hm-inspector-history summary').press('Enter');
    const chart=pane.getByRole('button',{name:'Daily',exact:true});
    await chart.focus();
    await p.keyboard.press('/');
    assert.equal(await chart.evaluate(el=>el===document.activeElement),true);
    await ui.save.click();
    await status(p,'View saved in this browser.').waitFor();
    const raw=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(raw.filters.q,'TCS');
    assert.equal(raw.filters.order,'swing');
    assert.equal(raw.source,'close');
    assert.equal(raw.view,'list');
    assert.ok(!('selected' in raw)&&!('page' in raw));
    await pane.getByRole('button',{name:'Close company inspection'}).click();
    await ui.reset.click();
    assert.equal(await ui.search.inputValue(),'');
    await ui.restore.click();
    await status(p,'Saved view restored.').waitFor();
    assert.equal(await ui.search.inputValue(),'TCS');
    assert.equal(await ui.sort.inputValue(),'swing');
    assert.equal(await pane.count(),0);

    const clean=await c.newPage(), cleanUi=locate(clean);
    await clean.goto(base+'/map/?utm_source=test');
    await initialized(clean);
    assert.equal(await cleanUi.search.inputValue(),'TCS');
    assert.equal(await cleanUi.source.inputValue(),'close');
    assert.equal(await cleanUi.list.getAttribute('aria-pressed'),'true');
    assert.equal(await clean.getByRole('dialog').count(),0);

    const query=await c.newPage(), queryUi=locate(query);
    await query.goto(base+'/map/?q=INFY&view=tiles&order=up&source=close');
    await initialized(query);
    assert.equal(await queryUi.search.inputValue(),'INFY');
    assert.equal(await queryUi.sort.inputValue(),'up');
    assert.equal(await query.getByRole('button',{name:'Larger tiles'}).getAttribute('aria-pressed'),'true');
    await queryUi.search.fill('HDFCBANK');
    await query.getByRole('link',{name:'Compare weekly sector rotation'}).click();
    await query.waitForURL(base+'/rotation/');
    await query.goBack();
    await query.waitForFunction(()=>document.querySelector('.hm-controls input[type=search]')?.value==='HDFCBANK');
    assert.equal(await queryUi.search.inputValue(),'HDFCBANK');

    await cleanUi.clear.click();
    await status(clean,'Saved view cleared. Current filters are unchanged.').waitFor();
    assert.equal(await cleanUi.search.inputValue(),'TCS');
    assert.equal(await cleanUi.restore.isDisabled(),true);
    assert.equal(await clean.evaluate(k=>localStorage.getItem(k),key),null);
    const fresh=await c.newPage();
    await fresh.goto(base+'/map/');
    await initialized(fresh);
    assert.equal(await locate(fresh).search.inputValue(),'');
    assert.equal(await locate(fresh).compact.getAttribute('aria-pressed'),'true');
    assert.deepEqual(errors,[]);

    const blocked=await mount(browser,{viewport:{width:320,height:740}});
    await blocked.addInitScript(storageKey=>{
      for(const method of ['getItem','setItem','removeItem']){
        const original=Storage.prototype[method];
        Storage.prototype[method]=function(key,...args){
          if(key===storageKey)throw new DOMException('Blocked','SecurityError');
          return original.call(this,key,...args);
        };
      }
    },key);
    const bp=await blocked.newPage(), bui=locate(bp);
    await bp.goto(base+'/map/');
    await initialized(bp);
    await bui.search.fill('TCS');
    await bui.save.click();
    await status(bp,'Could not save this view in this browser.').waitFor();
    assert.equal(await bui.search.inputValue(),'TCS');
    assert.equal(await bui.restore.isDisabled(),true);
    assert.ok(await bp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    console.log('Saved map view: keyboard scope, chart and inputs untouched, local save/restore/clear, Back and URL priority, storage denial, 320px passed.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
