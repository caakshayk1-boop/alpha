const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const base = 'https://alpha.test';
const dist = join(__dirname, '..', 'dist');
const candles = {
  t: ['2026-11-24','2026-11-25','2026-11-26','2026-11-27'].map(d=>Date.parse(d+'T10:00:00Z')/1000),
  o: [96, 98, 100, 102], h: [99, 101, 103, 105], l: [95, 97, 99, 100], c: [98, 100, 102, 104],
  fetched_at:'2026-11-30T10:40:00Z',
};

(async()=>{
  const { nextSession } = await import('../../../apps/tripwire/src/calendar.ts');
  const asOf = readFileSync(join(dist,'map/index.html'),'utf8').match(/data-asof="(\d{4}-\d{2}-\d{2})/)?.[1];
  assert.ok(asOf,'built map has a dated screen');
  const day = nextSession(asOf);
  const quotes = { TCS: [102, 100, Date.parse(day+'T05:00:00Z')/1000] };
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE} : {});
  try {
    const context = await browser.newContext({viewport:{width:1280,height:900}, serviceWorkers:'block'});
    const chartCalls=[], quoteCalls=[];
    let chartFails=false, quoteFails=false, live={...quotes};
    await context.route(base+'/**',r=>{
      const {pathname,searchParams} = new URL(r.request().url());
      if(pathname==='/api/chart'){
        chartCalls.push(searchParams.get('s'));
        return chartFails ? r.fulfill({status:503,json:{}}) : r.fulfill({json:candles});
      }
      if(pathname==='/api/live'){
        quoteCalls.push({search:searchParams.toString(),cache:r.request().headers()['cache-control']});
        if(quoteFails) return r.fulfill({status:503,json:{}});
        return r.fulfill({json:{quotes:searchParams.get('part')==='0'?live:{}}});
      }
      if(pathname.startsWith('/api/'))return r.fulfill({status:503,json:{}});
      const path=join(dist,pathname,pathname.endsWith('/')?'index.html':'');
      return existsSync(path)?r.fulfill({path}):r.fulfill({status:404,body:''});
    });
    const p=await context.newPage();
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.clock.install({time:new Date(day+'T05:05:00Z')});
    assert.equal((await p.goto(base+'/map/')).status(),200);
    const basis=p.getByRole('combobox',{name:'Price basis'}), search=p.getByRole('searchbox');
    const tcs=p.locator('#heat-results a[href="/company/TCS/"]');
    const dlg=p.getByRole('dialog'), close=dlg.getByRole('button',{name:'Close company inspection'});
    await basis.selectOption('close');
    await search.fill('TCS');
    await tcs.focus();
    await tcs.press('Enter');
    await dlg.waitFor();
    assert.equal(p.url(),base+'/map/');
    assert.equal(await dlg.getByRole('heading',{name:'TCS',exact:true}).evaluate(el=>el===document.activeElement),true);
    assert.equal(await dlg.evaluate(el=>el.matches(':modal')),false);
    assert.ok(await dlg.evaluate(el=>getComputedStyle(el).position==='sticky'&&el.getBoundingClientRect().left>innerWidth/2));
    assert.equal(await tcs.getAttribute('aria-expanded'),'true');
    assert.equal(await dlg.locator('[data-inspector-basis]').getAttribute('data-inspector-basis'),'close');
    assert.match(await dlg.locator('[data-inspector-basis]').innerText(),/Alpha screen snapshot.*Published daily move/s);
    assert.equal(await dlg.locator('[data-inspector-move]').textContent(),await tcs.locator('[data-heat-move]').textContent());
    assert.match(await dlg.locator('[data-inspector-price]').innerText(),/^₹[\d,.]+$/);
    await basis.selectOption('week');
    await dlg.getByText('Last 5 completed sessions',{exact:true}).waitFor();
    assert.match(await dlg.locator('[data-inspector-basis]').innerText(),/Five-session return from adjusted closes/);
    assert.match(await dlg.locator('[data-inspector-price]').innerText(),/^₹[\d,.]+$/);
    assert.equal(await p.locator('[data-heat-last-checked]').count(),0);
    const noWeeklyCalls=quoteCalls.length;
    await p.clock.runFor(16000);
    assert.equal(quoteCalls.length,noWeeklyCalls);
    if(process.env.HEAT_PROOF_DIR) await p.screenshot({path:join(process.env.HEAT_PROOF_DIR,'weekly-desktop.png')});
    await basis.selectOption('close');
    assert.deepEqual(chartCalls,[],'quick inspection does not fetch optional price history');
    await dlg.locator('.hm-inspector-history summary').press('Enter');
    await dlg.getByRole('img',{name:/TCS daily line/}).waitFor();
    assert.deepEqual(chartCalls,['TCS']);
    assert.match(await dlg.locator('figcaption').innerText(),/Yahoo Finance historical bars/);
    await dlg.getByRole('button',{name:'Candles'}).click();
    assert.equal(await dlg.getByRole('img',{name:/TCS daily candles/}).count(),1);
    await dlg.getByRole('button',{name:'Candles'}).press('Escape');
    await dlg.waitFor({state:'hidden'});
    assert.equal(await tcs.evaluate(el=>document.activeElement===el),true);
    assert.equal(await search.inputValue(),'TCS');
    assert.equal(await basis.inputValue(),'close');
    await tcs.click();
    await basis.selectOption('live');
    await dlg.getByText('Current session, delayed',{exact:true}).waitFor();
    await dlg.getByText(/Alpha delayed NSE quote feed/).waitFor();
    assert.match(await dlg.locator('time').first().innerText(),/10:30 IST/);
    assert.equal(await dlg.locator('[data-inspector-move]').innerText(),'+2.00%');
    assert.equal(await dlg.locator('[data-inspector-price]').innerText(),'₹102.00');
    const quoteStamp=await dlg.locator('time').first().getAttribute('datetime');
    const previousCheck=await p.locator('[data-heat-last-checked]').getAttribute('datetime');
    const before=await p.locator('#hm-h').boundingBox();
    const prevCalls=quoteCalls.length;
    await p.clock.runFor(16000);
    await p.waitForFunction(v=>document.querySelector('[data-heat-last-checked]')?.dateTime!==v,previousCheck);
    assert.equal(quoteCalls.length,prevCalls+2,'one ordinary cached pass for both parts in 15s');
    assert.ok(quoteCalls.every(x=>/^part=[01]$/.test(x.search)&&!x.cache));
    assert.equal(await dlg.locator('time').first().getAttribute('datetime'),quoteStamp,'a check is never a trade timestamp');
    assert.deepEqual(await p.locator('#hm-h').boundingBox(),before,'no toolbar layout shift on a later check');

    const nextCheck=async()=>{
      const last=await p.locator('[data-heat-last-checked]').getAttribute('datetime');
      await p.clock.runFor(16000);
      await p.waitForFunction(v=>{const n=document.querySelector('[data-heat-last-checked]');return n && n.dateTime!==v;},last);
    };
    const expectRetained=async()=>{
      assert.equal(await dlg.locator('[data-inspector-price]').innerText(),'₹102.00');
      assert.equal(await dlg.locator('[data-inspector-move]').innerText(),'+2.00%');
      assert.equal(await dlg.locator('time').first().getAttribute('datetime'),quoteStamp,'a partial check cannot change the trade stamp');
    };
    // A missing part, an older cache echo, a conflicting same-second echo, and a failed response
    // all retain the independently accepted quote. The 15s check stamp still advances.
    live={ INFY:[101,100,Date.parse(day+'T05:05:55Z')/1000] };
    await p.clock.fastForward(63000);
    await p.waitForFunction(()=>document.querySelector('[data-heat-source]').textContent.includes('2 of'));
    await expectRetained();
    live={ ...live, TCS:[199,100,Date.parse(day+'T04:59:00Z')/1000] };
    await nextCheck(); await expectRetained();
    live={ ...live, TCS:[999,100,Date.parse(day+'T05:00:00Z')/1000] };
    await nextCheck(); await expectRetained();
    quoteFails=true;
    await nextCheck(); await expectRetained();
    quoteFails=false;
    const advance=async iso=>{
      const target=Date.parse(iso);
      const current=await p.evaluate(()=>Date.now());
      assert.ok(target>current);
      await p.clock.fastForward(target-current);
    };
    await advance(day+'T05:31:00Z');
    await dlg.getByText(/No usable current-session quote for TCS/).waitFor();
    assert.equal(await dlg.locator('[data-inspector-move]').innerText(),'Unavailable');
    assert.equal(await dlg.locator('[data-inspector-price]').innerText(),'Unavailable');
    await advance(day+'T10:20:00Z');
    await p.getByText(/No current-session map outside/).waitFor();
    assert.equal(await dlg.locator('[data-inspector-price]').innerText(),'Unavailable');
    const next=nextSession(day);
    live={TCS:[104,100,Date.parse(next+'T05:00:00Z')/1000]};
    await advance(next+'T05:05:00Z');
    await dlg.getByText('₹104.00',{exact:true}).waitFor();
    assert.equal(await dlg.locator('[data-inspector-move]').innerText(),'+4.00%');
    assert.equal(await dlg.locator('time').first().getAttribute('datetime'),new Date(next+'T05:00:00Z').toISOString());
    await basis.selectOption('close');
    await p.getByRole('button',{name:'List',exact:true}).click();
    assert.equal(await tcs.getAttribute('aria-expanded'),'true');
    await close.click();
    assert.equal(await p.getByRole('heading',{name:'Map results'}).evaluate(el=>el===document.activeElement),true);
    await tcs.click();
    await dlg.getByRole('link',{name:'Open full company evidence'}).click();
    await p.waitForURL(base+'/company/TCS/');
    assert.match(await p.locator('main h1').innerText(),/Tata Consultancy/i);
    await p.goBack();
    await dlg.getByRole('heading',{name:'TCS',exact:true}).waitFor();
    assert.equal(await search.inputValue(),'TCS');
    assert.equal(await basis.inputValue(),'close');
    assert.equal(await p.getByRole('button',{name:'List',exact:true}).getAttribute('aria-pressed'),'true');
    assert.equal(await dlg.getByRole('heading',{name:'TCS',exact:true}).count(),1);

    for(const w of [320,390,768]){
      await p.setViewportSize({width:w,height:800});
      await p.waitForFunction(()=>document.querySelector('#hm-company-inspector')?.matches(':modal'));
      const [fit,bottom,sheetFit]=await dlg.evaluate(el=>{
        const bounds=el.getBoundingClientRect();
        return [document.documentElement.scrollWidth<=innerWidth+1,bounds.bottom,el.scrollWidth<=innerWidth+1];
      });
      assert.ok(fit&&sheetFit&&bottom===800,'sheet layout at '+w);
      if(process.env.HEAT_PROOF_DIR && w===390) await p.screenshot({path:join(process.env.HEAT_PROOF_DIR,'phone-inspector.png')});
      await dlg.getByRole('heading',{name:'TCS',exact:true}).focus();
      for(let i=0;i<11;i++){
        await p.keyboard.press('Tab');
        assert.ok(await dlg.evaluate(el=>el.contains(document.activeElement)||document.activeElement===document.body),'tab trap at '+w);
      }
    }
    await p.keyboard.press('Escape');
    await dlg.waitFor({state:'hidden'});
    await p.getByRole('button',{name:'Top 50 by market value'}).press('Enter');
    assert.equal(await p.getByRole('button',{name:'Top 50 by market value'}).getAttribute('aria-pressed'),'true');
    assert.match(await p.locator('[data-heat-source]').innerText(),/of 50 companies in scope/);
    await p.getByRole('button',{name:'All companies'}).press('Enter');
    assert.equal(await p.getByRole('button',{name:'All companies'}).getAttribute('aria-pressed'),'true');
    await tcs.click();
    await p.mouse.click(10,10);
    await dlg.waitFor({state:'hidden'});
    chartFails=true;
    await tcs.click();
    await dlg.locator('.hm-inspector-history summary').click();
    await dlg.getByText('Price history could not load.',{exact:false}).waitFor();
    chartFails=false;
    await dlg.getByRole('button',{name:'Try again'}).click();
    // The current Alpha chart remembers the user's chosen display across inspector mounts.
    await dlg.getByRole('img',{name:/TCS daily candles/}).waitFor();
    await close.click();
    assert.equal(await tcs.evaluate(el=>document.activeElement===el),true);
    await search.fill('INFY');
    const infy=p.locator('#heat-results a[href="/company/INFY/"]');
    const beforeInfy=chartCalls.length;
    await infy.press('Enter');
    await dlg.getByRole('heading',{name:'INFY',exact:true}).waitFor();
    await dlg.locator('[data-inspector-price]').waitFor();
    assert.equal(chartCalls.length,beforeInfy,'opening another stock returns to compact detail');
    const history=dlg.locator('.hm-inspector-history summary');
    await history.focus();
    await history.press('Enter');
    await dlg.getByRole('img',{name:/INFY daily/}).waitFor();
    assert.deepEqual(chartCalls.slice(beforeInfy),['INFY']);
    await close.click();
    await p.getByRole('link',{name:'Compare weekly sector rotation'}).click();
    await p.waitForURL(base+'/rotation/');
    assert.equal(await p.getByRole('link',{name:'Open the daily sector map',exact:true}).getAttribute('href'),'/map/');
    assert.deepEqual(errors,[]);
    console.log('Heatmap inspection: desktop, 3 mobile widths, filters/history, freshness, chart retry, focus, evidence and rotation passed.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
