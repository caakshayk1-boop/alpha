/* Real Chromium test against each Astro export, with the market endpoint intercepted.
   Re-scoped (Blueprint Phase 4E, 6 Dec 2026): the family no longer ships one ticker shape.
   Alpha keeps the full MarketTicker board (packages/ui MarketTicker.astro: movers, grouped
   quotes, per-quote source links, refresh/focus contract) and its section below is the
   original suite unchanged. Tripwire was redesigned to its own slim TickerStrip
   (tripwire/src/components/TickerStrip.astro, 4 Dec 2026) and Rulebook to its LedgerTicker
   tape (rulebook/src/components/LedgerTicker.astro): both read Alpha's delayed-quote feed
   (https://alpha.askakshay.com/api/ticker, {quotes:{KEY:{price,prevClose}},fetched_at}),
   compute the change themselves, omit a symbol the feed does not carry (never a
   placeholder), and never blank on a failed refresh. Their sections assert exactly that
   contract — the same regression intent (the tape on every site renders real, dated,
   honestly-labelled quotes and degrades without inventing values), at the shape each
   site actually ships. */
const assert = require('node:assert/strict');
const { existsSync, readFileSync, statSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { chromium } = require('playwright');
const outputPath = process.env.SITES_DIST_ROOT ?? resolve(__dirname,'../../../');
const ids = ['nifty','banknifty','vix','usdinr','myrinr','usdidr','aedinr','inridr','myridr','gold','silver','brent'];
const fixture = {
  schema:'askakshay-market-ticker/1',
  quotes: ids.map((id,i) => ({id, value: i === 9 || i === 10 ? null : 15 + i, change: i%2 ? -0.57 : 0.12,
    asOf: i === 11 ? '2020-12-01' : '2025-12-01', basis: i > 2 && i < 9 ? 'Reference rate' : 'Delayed quote', source:'Fixture source', sourceUrl:i===9||i===10 ? 'https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices' : null, unit:i>8 ? 'USD per unit' : '', decimals:2})),
  movers:{asOf:'2025-12-01',coverage:970,total:981,up:[1,2,3,4,5,6].map(i=>({symbol:'GAIN'+i,change:i})),down:[1,2,3,4,5,6].map(i=>({symbol:'LOSS'+i,change:-i}))},
};
/* The slim strips' feed shape. SILVER is deliberately absent: both strips must omit it,
   never placeholder it. fetched_at 04:00Z is 09:30 IST, the stamp both strips print. */
const slimFixture = (niftyPrice) => ({
  quotes:{
    NIFTY:{price:niftyPrice,prevClose:25000},
    BANKNIFTY:{price:64000,prevClose:65000},
    INDIAVIX:{price:15,prevClose:15},
    USDINR:{price:93,prevClose:92},
    GOLD:{price:3800,prevClose:3700},
    BRENT:{price:90,prevClose:95},
  },
  fetched_at:'2026-12-03T04:00:00Z',
});
const slimLabels = ['Nifty 50','Nifty Bank','India VIX','USD/INR','Gold','Brent'];
const FEED = 'https://alpha.askakshay.com/api/ticker';

const dumpOnFail = async (page, label, fn, ctx) => { try { return await fn(); } catch (e) { try { console.log('TL['+label+'] calls='+ctx.calls()+' rev='+ctx.rev()+' serve='+ctx.serve()+' '+JSON.stringify(await page.evaluate(() => ({tl: window.__tl, now: Date.now(), vis: document.visibilityState, status: (document.querySelector('[data-ticker-status]')||{}).textContent, nifty: (document.querySelector('[data-ticker-row=nifty] .market-ticker-figure')||{}).textContent})))); } catch (e2) { console.log('TL dump failed '+e2.message); } throw e; } };
async function alphaSection(browser) {
    for (const site of ['alpha']) {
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
        let calls=0, serve = width !== 1280, revision=0;
        if (width===320) await page.clock.install({time:new Date('2026-12-03T04:00:00Z')});
        if (width===320) await page.addInitScript(() => {
          window.__tl = [];
          const si = window.setInterval; window.setInterval = function (fn, d, ...r) { window.__tl.push('si+ d='+d+' t='+Date.now()); return si.call(this, function (...x) { window.__tl.push('si! d='+d+' t='+Date.now()+' vis='+document.visibilityState); return fn.apply(this, x); }, d, ...r); };
          const ci = window.clearInterval; window.clearInterval = function (id) { window.__tl.push('ci t='+Date.now()); return ci.call(this, id); };
          const f = window.fetch; window.fetch = function (...x) { window.__tl.push('fetch> t='+Date.now()); return f.apply(this, x).then(r => { window.__tl.push('fetch ok '+r.status); return r; }, e => { window.__tl.push('fetch ERR '+e.name); throw e; }); };
          document.addEventListener('visibilitychange', () => window.__tl.push('vischange '+document.visibilityState+' t='+Date.now()));
          window.addEventListener('pageshow', () => window.__tl.push('pageshow t='+Date.now()));
        });
        const errors=[];
        page.on('pageerror', e=>errors.push(e.message));
        await page.route('**/*',route=>{
          const u=new URL(route.request().url());
          if (u.origin!==origin) return route.fulfill({status:404});
          if (u.pathname==='/api/market-ticker') {
            calls++;
            if (!serve) return route.fulfill({status:503,body:'{}'});
            const quotes = fixture.quotes.map(q=>q.id === 'nifty' ? {...q,value:15+revision} : q.id === 'gold' && revision === 3 ? {...q,sourceUrl:null} : q);
            return route.fulfill({json:{...fixture,quotes}});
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
          // Scoped to the panel list: since the movers segment joined the strip
          // (6 Dec 2026), the top mover's symbol also stands in the summary line.
          await ticker.locator('[data-ticker-movers="up"]').getByText('GAIN6',{exact:true}).waitFor();
          assert.deepEqual(await ticker.locator('[data-ticker-movers="up"] strong').allTextContents(),['GAIN6','GAIN5','GAIN4','GAIN3','GAIN2']);
          assert.deepEqual(await ticker.locator('[data-ticker-movers="down"] strong').allTextContents(),['LOSS6','LOSS5','LOSS4','LOSS3','LOSS2']);
          assert.match(await ticker.locator('[data-ticker-coverage]').textContent(),/970 of 981/);
          // The tape's lean core (AK, 6 Dec 2026): the Currencies group is the one key FX
          // line, USD/INR — the five cross rates the payload still carries are not taken up.
          const fx = ticker.getByRole('list',{name:'Currencies',exact:true});
          assert.equal(await fx.locator('li').count(),1,'one FX row on the slim tape');
          const usd = fx.locator('li').filter({hasText:'USD/INR'});
          assert.match(await usd.locator('.market-ticker-meta').innerText(),/Reference rate · Fixture source · 1 Dec 2025/);
          assert.ok(!(await ticker.innerText()).includes('AED/INR'),'the dropped cross rates are nowhere on the tape');
          // The strip's movers segment rides the summary line after Brent: the edition's
          // largest rises and falls under their own dated labels (the movers' asOf).
          const preview = ticker.locator('[data-ticker-preview]');
          assert.match(await preview.innerText(),/LARGEST RISES · MON 1 DEC CLOSE/);
          assert.match(await preview.innerText(),/LARGEST FALLS · MON 1 DEC CLOSE/);
          assert.deepEqual(await preview.locator('[data-ticker-seg="item"] .market-ticker-direction').allTextContents(),
            ['+6.00%','+5.00%','+4.00%','+3.00%','+2.00%','−6.00%','−5.00%','−4.00%','−3.00%','−2.00%']);
          assert.match(await ticker.locator('[data-ticker-group="commodities"]').innerText(),/Silver\s+—\s+Unavailable.*Brent oil/s);
          assert.match(await ticker.locator('[data-ticker-group="commodities"]').innerText(),/Stale quote/);
          assert.equal(await ticker.getByRole('link',{name:/Silver price source/}).getAttribute('href'),'https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices');
        } else if (await ticker.getAttribute('data-seed')) {
          // The tape's contract since AK's live review (6 Dec 2026): a failed refresh never
          // blanks the tape. A build that reached the endpoint server-rendered the last
          // published snapshot (data-seed); with the endpoint down the values stay on screen
          // and the status states the refresh failure over them.
          await ticker.getByText('Refresh unavailable. Showing the last dated snapshot received.',{exact:true}).waitFor();
          assert.ok((await ticker.locator('[data-ticker-movers] strong').count()) > 0);
        } else {
          await ticker.getByText('Market data is unavailable. No prices are shown.',{exact:true}).waitFor();
          assert.equal(await ticker.locator('[data-ticker-movers] strong').count(),0);
          assert.ok(!(await ticker.innerText()).includes('15.00'));
        }
        assert.equal(calls,1,'one shared fetch for each page');
        if (width === 320) {
          const gold = ticker.getByRole('link',{name:/Gold price source/});
          const goldLink = await gold.elementHandle();
          await gold.focus();
          assert.equal(await goldLink.evaluate(el=>el===document.activeElement),true);
          revision=2;
          await page.clock.fastForward(120_100);
          await dumpOnFail(page,'nifty17',()=>ticker.getByRole('list',{name:'Indices and volatility',exact:true})
            .getByRole('listitem').first().locator('.market-ticker-figure').filter({hasText:/^17\.00$/}).waitFor(),{calls:()=>calls,rev:()=>revision,serve:()=>serve});
          assert.equal(await goldLink.evaluate(el=>el.isConnected && el===document.activeElement),true,'successful refresh kept original source link and focus');
          serve=false;
          await page.clock.fastForward(120_100);
          await dumpOnFail(page,'status503',()=>ticker.getByRole('status').filter({hasText:'Refresh unavailable. Showing the last dated snapshot received.'}).waitFor(),{calls:()=>calls,rev:()=>revision,serve:()=>serve});
          assert.equal(await goldLink.evaluate(el=>el.isConnected && el===document.activeElement),true,'unavailable refresh kept original source link and focus');
          assert.equal(calls,3);
          serve=true; revision=3;
          const tBefore = await page.evaluate(() => Date.now());
          await page.clock.fastForward(120_100);
          const tAfter = await page.evaluate(() => Date.now());
          console.log('FF3 before='+tBefore+' after='+tAfter+' delta='+(tAfter-tBefore)+' calls='+calls);
          try { await gold.waitFor({state:'detached'}); } catch (e) {
            const d = await page.evaluate(() => { const t=document.querySelector('[data-market-ticker]'); const g=t.querySelector('a.market-ticker-source'); return JSON.stringify({vis:document.visibilityState, now:Date.now(), status:(t.querySelector('[data-ticker-status]')||{}).textContent, nifty:(t.querySelector('[data-ticker-row=nifty] .market-ticker-figure')||{}).textContent, goldRow:(t.querySelector('[data-ticker-row=gold]')||{}).outerHTML, seed:!!t.getAttribute('data-seed'), active:document.activeElement&&document.activeElement.outerHTML.slice(0,160)}); });
            console.log('TL '+JSON.stringify(await page.evaluate(()=>window.__tl)));
            console.log('DIAG calls='+calls+' revision='+revision+' serve='+serve+' errors='+JSON.stringify(errors)+' '+d);
            throw e;
          }
          assert.equal(await open.evaluate(el=>el===document.activeElement),true,'focus returns to the disclosure only when the link was removed');
          assert.equal(calls,4);
        }
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),site+' no overflow @'+width);
        await open.focus(); await page.keyboard.press('Space');
        assert.equal(await ticker.locator('details[open]').count(),0);
        assert.deepEqual(errors,[]);
        await page.close();
      }
      console.log('market ticker:',site,'320/390/1280, fixture/unavailable, touch and keyboard passed');
    }
}

async function tripwireSection(browser) {
  const site='tripwire', root=join(outputPath,site,'dist'), origin='https://tripwire.test';
  for (const path of ['/','/record/']) {
    const html=readFileSync(join(root,path,'index.html'),'utf8');
    assert.equal((html.match(/<section[^>]*data-ticker-strip(?:[\s=>])/g)||[]).length,1,site+path+' one slim strip');
    assert.ok(!html.includes('data-market-ticker'),'tripwire no longer renders the full board');
  }
  const servePage = async (width, feed) => {
    const page=await browser.newPage({viewport:{width,height:800},locale:'en-IN',reducedMotion:'reduce',hasTouch:width===390,serviceWorkers:'block'});
    page.setDefaultTimeout(8000);
    const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    let calls=0;
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      if (u.href===FEED) { calls++; return feed ? route.fulfill({json:feed()}) : route.fulfill({status:503,body:'{}'}); }
      if (u.origin!==origin) return route.fulfill({status:404});
      if (u.pathname.startsWith('/api/')) return route.fulfill({status:503,body:'{}'});
      const p=join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
      return existsSync(p)&&statSync(p).isFile()?route.fulfill({path:p}):route.fulfill({status:404});
    });
    return {page,errors,feedCalls:()=>calls};
  };
  for (const width of [320,390,1280]) {
    let nifty=26000;
    const {page,errors,feedCalls}=await servePage(width,()=>slimFixture(nifty));
    // Pin the view clock to the fixture's own instant (Thu 3 Dec, 09:30 IST, in-session):
    // the tape's state word is judged against the session calendar at view time
    // (tape-state.mjs), so an unpinned run would read Closed on a weekend.
    await page.clock.install({time:new Date('2026-12-03T04:00:00Z')});
    await page.goto(origin+(width===390?'/record/':'/'));
    const strip=page.locator('[data-ticker-strip]');
    await strip.locator('[data-ticker-items] li').first().waitFor();
    // The strip paints exactly the feed's symbols, in the family's order, with the price
    // formatted and the change computed from price vs prevClose — never trusted, never live.
    assert.deepEqual(await strip.locator('.ticker-strip-name').allTextContents(),slimLabels);
    const niftyRow=strip.locator('li').filter({hasText:'Nifty 50'}).first();
    assert.match(await niftyRow.locator('.ticker-strip-value').innerText(),/^26,000\.00$/);
    assert.match(await niftyRow.locator('.ticker-strip-move').innerText(),/^\+4\.00%$/);
    assert.equal(await niftyRow.locator('.ticker-strip-move').getAttribute('data-sign'),'up');
    const bankRow=strip.locator('li').filter({hasText:'Nifty Bank'}).first();
    assert.match(await bankRow.locator('.ticker-strip-move').innerText(),/^−1\.54%$/);
    assert.ok(!(await strip.innerText()).includes('Silver'),'a symbol the feed omits is absent, not placeholdered');
    assert.ok(!(await strip.innerText()).includes('Unavailable'));
    assert.equal(await strip.getAttribute('data-ticker-ready'),'','strip is marked ready only once a real snapshot paints');
    assert.equal((await strip.locator('[data-ticker-label]').textContent()).trim(),'Open · 09:30 IST','label carries the tape-state word for a fresh in-session feed, with the feed\u2019s own observed time');
    assert.ok(feedCalls()>=1,'strip fetched the delayed-quote feed');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),site+' no overflow @'+width);
    assert.deepEqual(errors,[]);
    await page.close();
    void nifty;
  }
  // Refresh: the minute timer repaints a changed price in place.
  {
    let nifty=26000;
    const page=await browser.newPage({viewport:{width:390,height:800},locale:'en-IN',reducedMotion:'reduce',serviceWorkers:'block'});
    page.setDefaultTimeout(8000);
    const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date('2026-12-03T04:00:00Z')});
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      if (u.href===FEED) return route.fulfill({json:slimFixture(nifty)});
      if (u.origin!==origin) return route.fulfill({status:404});
      if (u.pathname.startsWith('/api/')) return route.fulfill({status:503,body:'{}'});
      const p=join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
      return existsSync(p)&&statSync(p).isFile()?route.fulfill({path:p}):route.fulfill({status:404});
    });
    await page.goto(origin+'/');
    const strip=page.locator('[data-ticker-strip]');
    await strip.locator('li').filter({hasText:'Nifty 50'}).first().locator('.ticker-strip-value').filter({hasText:/^26,000\.00$/}).waitFor();
    nifty=26250;
    await page.clock.fastForward(60_100);
    await strip.locator('li').filter({hasText:'Nifty 50'}).first().locator('.ticker-strip-value').filter({hasText:/^26,250\.00$/}).waitFor();
    assert.deepEqual(errors,[]);
    await page.close();
  }
  // Failure: with the feed down the strip paints nothing and claims nothing — no invented
  // values, no ready flag, and the server paint's own tape-state label stands untouched.
  {
    const {page,errors}=await servePage(390,null);
    await page.goto(origin+'/');
    await page.waitForTimeout(600);
    const strip=page.locator('[data-ticker-strip]');
    assert.equal(await strip.locator('[data-ticker-items] li').count(),0);
    assert.equal(await strip.getAttribute('data-ticker-ready'),null);
    const serverLabel=readFileSync(join(root,'index.html'),'utf8').match(/data-ticker-label>([^<]+)</)[1].trim();
    assert.equal((await strip.locator('[data-ticker-label]').textContent()).trim(),serverLabel,'feed-down keeps the server paint’s label');
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('market ticker: tripwire slim strip 320/390/1280, fixture paint, computed change, omission, refresh and feed-down passed');
}

async function rulebookSection(browser) {
  const site='rulebook', root=join(outputPath,site,'dist'), origin='https://rulebook.test';
  for (const path of ['/','/record/']) {
    const html=readFileSync(join(root,path,'index.html'),'utf8');
    assert.equal((html.match(/<section[^>]*data-tape(?:[\s=>])/g)||[]).length,1,site+path+' one tape');
    assert.ok(!html.includes('data-market-ticker'),'rulebook no longer renders the full board');
    if (html.includes('data-tape-ready')) {
      // A build that reached the endpoint server-renders the last published snapshot:
      // all seven instruments, in order, under a stamp read from the snapshot itself.
      const names=[...html.matchAll(/<span class="tape-name">([^<]+)<\/span>/g)].map(m=>m[1]);
      assert.deepEqual(names,['Nifty 50','Nifty Bank','India VIX','USD/INR','Gold','Silver','Brent'],site+path+' server paint order');
      assert.match(html,/<span class="tape-tag" data-tape-tag>(?:Closed · \w{3} \d{1,2} \w{3} close|Pre-open · opens 09:15 IST|Open · \d{2}:\d{2} IST|Closing auction · \d{2}:\d{2} IST|Delayed · (?:\d{2}:\d{2} IST|\w{3} \d{1,2} \w{3} close))<\/span>/,site+path+' server stamp is a tape-state label judged from the snapshot');
    } else {
      assert.ok(!html.includes('tape-item'),site+path+' an unreached build renders the frame alone, never invented values');
    }
  }
  const servePage = async (width, feed) => {
    const page=await browser.newPage({viewport:{width,height:800},locale:'en-IN',reducedMotion:'reduce',hasTouch:width===390,serviceWorkers:'block'});
    page.setDefaultTimeout(8000);
    const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      if (u.href===FEED) return feed ? route.fulfill({json:feed}) : route.fulfill({status:503,body:'{}'});
      if (u.origin!==origin) return route.fulfill({status:404});
      if (u.pathname.startsWith('/api/')) return route.fulfill({status:503,body:'{}'});
      const p=join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'');
      return existsSync(p)&&statSync(p).isFile()?route.fulfill({path:p}):route.fulfill({status:404});
    });
    return {page,errors};
  };
  for (const width of [320,390,1280]) {
    const {page,errors}=await servePage(width,slimFixture(26000));
    // Same clock pin as the Tripwire section: the fixture's instant, in-session.
    await page.clock.install({time:new Date('2026-12-03T04:00:00Z')});
    await page.goto(origin+(width===390?'/record/':'/'));
    const tape=page.locator('[data-tape]');
    // The client refresh repaints from the same feed and the same formatting module the
    // server paint uses, so the two paints cannot disagree.
    await page.waitForFunction(()=>document.querySelector('[data-tape-tag]')?.textContent==='Open · 09:30 IST');
    assert.deepEqual(await tape.locator('.tape-name').allTextContents(),slimLabels);
    const niftyRow=tape.locator('.tape-item').filter({hasText:'Nifty 50'}).first();
    assert.match(await niftyRow.locator('.tape-val').innerText(),/^26,000\.00$/);
    assert.match(await niftyRow.locator('.tape-chg').innerText(),/^\+4\.00%$/);
    assert.ok(!(await tape.innerText()).includes('Silver'),'a symbol the feed omits is absent after refresh too');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),site+' no overflow @'+width);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  // Failure: with the feed down, the server paint stands exactly as built — the refresh
  // never blanks the tape and never replaces a real value with a placeholder.
  {
    const {page,errors}=await servePage(390,null);
    await page.goto(origin+'/');
    const tape=page.locator('[data-tape]');
    const before=await tape.locator('[data-tape-track]').innerText();
    await page.waitForTimeout(600);
    assert.equal(await tape.locator('[data-tape-track]').innerText(),before,'failed refresh kept the server paint');
    assert.ok(before.length>0,'server paint was on screen to keep');
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('market ticker: rulebook tape 320/390/1280, server paint, fixture refresh and feed-down-keeps-paint passed');
}

(async () => {
  const browser=await chromium.launch(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {});
  try {
    await alphaSection(browser);
    await tripwireSection(browser);
    await rulebookSection(browser);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
