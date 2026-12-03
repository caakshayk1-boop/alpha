const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const origin = 'https://alpha.test';
const dist = join(__dirname, '..', 'dist');
const t = (day) => Date.parse(day+'T04:00:00Z')/1000;
const bars = (dates,c) => ({ interval:'1d', fetched_at:'2026-12-03T09:00:00Z', t:dates.map(t), c });
const old='2025-12-23', before='2026-11-30', prior='2026-12-01', selected='2026-12-02', forming='2026-12-03';
const histories = {
 TCS:bars([old,before,prior,selected,forming],[50,99,100,110,999]),
 MISSING:bars([before,prior],[150,160]),
 GAP:bars([before,selected],[100,130]),
 FLAT:bars([prior,selected],[200,200]),
};
const row = (sym,cap) => [sym,sym,0,55,52,1,0.1,700,cap,selected,false];
const feed={as_of:selected,built_on:selected,count:5,sectors:['Technology'],day:{up:5,down:0,flat:0,counted:5},movers:{up:[],down:[]},
 rows:[row('TCS',700),row('MISSING',600),row('GAP',500),row('FLAT',400),row('OUT',null)]};

(async()=>{
 const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
  const requests=[], errors=[];
  await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    if (u.origin!==origin) return route.abort();
    if(u.pathname==='/data/sky.json')return route.fulfill({json:feed});
    if(u.pathname==='/api/live'){
      const quote = [777,700,Date.parse('2026-12-03T09:20:00Z')/1000];
      return route.fulfill({json:{quotes:u.searchParams.get('part')==='0'?{TCS:quote}:{}}});
    }
    if(u.pathname==='/api/chart'){
      const sym=u.searchParams.get('s');
      assert.equal(u.searchParams.get('r'),'2y');
      requests.push(sym);
      return histories[sym]?route.fulfill({json:histories[sym]}):route.fulfill({status:404,json:{}});
    }
    if(u.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{}});
    const file=join(dist,u.pathname,u.pathname.endsWith('/')?'index.html':'');
    return existsSync(file)?route.fulfill({path:file}):route.fulfill({status:404,body:''});
  });
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-03T09:30:00Z'));
  assert.equal((await page.goto(origin+'/')).status(),200);
  await page.getByRole('heading',{name:/The close of 2 Dec 2026/}).waitFor();
  const find=page.getByRole('searchbox',{name:'Find a star'});
  await find.fill('TCS');await find.press('Enter');
  const currentTeaser=page.getByRole('complementary',{name:'Dossier teaser for TCS',exact:true});
  await currentTeaser.getByText('₹777.00',{exact:false}).waitFor();
  assert.match(await currentTeaser.innerText(),/₹777\.00.*Delayed quote.*Screen price.*₹700\.00/s);
  await page.getByRole('button',{name:'Travel in time'}).click();
  await currentTeaser.waitFor({state:'hidden'});
  await page.getByRole('heading',{name:'The sky on 2 Dec 2026'}).waitFor();
  const strip=page.locator('.sky-strip'), slider=page.locator('#sky-when');
  await page.getByText(/3 of 4 had a close on this date/).waitFor();
  assert.match(await strip.innerText(),/2 had both session closes.*1 rose.*0 fell.*1 unchanged/);
  assert.deepEqual(requests.sort(),['FLAT','GAP','MISSING','TCS']);
  assert.match(await page.locator('.sky-scrub-range').innerText(),/4 largest in the 2 Dec 2026 screen.*not a historical ranking/);
  const select=async sym=>{await find.fill(sym);await find.press('Enter');return page.getByRole('complementary',{name:'About '+sym,exact:true});};
  let pane=await select('MISSING');
  assert.match(await pane.innerText(),/Unmeasured.*Unavailable.*No completed chart close/s);
  pane=await select('GAP');
  assert.match(await pane.innerText(),/₹130\.00.*Unavailable.*No matching close for the prior session, 1 Dec 2026/s);
  pane=await select('TCS');
  assert.match(await pane.innerText(),/₹110\.00.*\+10\.00%.*Compared with the 1 Dec 2026 close/s);
  assert.doesNotMatch(await pane.innerText(),/₹777\.00|Delayed quote|Screen price|Alpha score/);
  pane=await select('OUT');
  assert.match(await pane.innerText(),/Outside the historical group/);
  pane=await select('TCS');
  await slider.focus();await slider.press('Home');
  await page.getByRole('heading',{name:'The sky on 23 Dec 2025'}).waitFor();
  assert.match(await strip.innerText(),/1 of 4 had a close.*0 had both session closes.*Day moves unavailable/);
  assert.match(await pane.innerText(),/₹50\.00.*Unavailable.*comparable prior-session close could not be verified/s);
  await slider.press('End');await page.getByRole('heading',{name:'The sky on 2 Dec 2026'}).waitFor();
  assert.equal(requests.length,4,'scrubbing/inspecting does not fetch more history');
  await page.getByRole('button',{name:'Return to tonight'}).click();
  await currentTeaser.getByText('₹777.00',{exact:false}).waitFor();
  await currentTeaser.getByRole('link',{name:'What the score means'}).waitFor();
  assert.equal(await page.getByRole('link',{name:'What the score means'}).getAttribute('href'),'/about/#screen');
  assert.deepEqual(errors,[]);
  console.log('Actual home Sky browser: exact close and prior, no stale or forming bars, correct cohort/coverage, keyboard/date/teaser, same network budget, preserved owner score explainer.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
