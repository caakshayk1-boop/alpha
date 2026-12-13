const {chromium}=require('playwright');
// The new Rulebook's route journeys (2 Dec 2026), adapted from apps/lockedfree/tools/check-routes.cjs: the Gate and Plan journeys and the
// width check are unchanged (the apps are the same); the old markup's asserts are replaced by the new pages' own. Serves sites/rulebook/dist.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const DIST=path.join(__dirname,'..','dist');
(async()=>{
const b=await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {channel:process.env.BROWSER_CHANNEL || undefined});
try {
const c=await b.newContext({reducedMotion:'reduce',locale:'en-IN',serviceWorkers:'block'});
await c.route('https://lockedfree.test/**',async route=>{
 const p=decodeURIComponent(new URL(route.request().url()).pathname);
 if(p.startsWith('/api/'))return route.fulfill({status:503,body:'{}'});
 const file=path.join(DIST,p,p.endsWith('/')?'index.html':'');
 if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
 return route.fulfill({path:file});
});
const pg=await c.newPage();pg.setDefaultTimeout(6500);const errors=[];pg.on('pageerror',e=>errors.push(e.message));
// The cover sets the promise, and its doors lead to the book and the record.
// AOTP-Clean Wave 2 (6 Dec 2026): the head's two action buttons retired (restraint ledger R1) —
// their doors are the hero synopsis's tiles now: the open book, the record, the attention queue.
// The app home (7 Dec 2026): the new Alpha's shape over the same ledger — the account, four tabs, a sheet per entry. At phone width,
// where the tab bar stands. The console that was the home moved to /overview/ unchanged; its asserts follow it there.
await pg.setViewportSize({width:390,height:800});
await pg.goto('https://lockedfree.test/');
await pg.locator('nav.tabbar-m button').first().waitFor();
assert.equal(await pg.locator('nav.tabbar-m button').count(),4);
assert.match(await pg.locator('.hero').first().innerText(),/Paper equity, the book value/);
assert.equal(await pg.locator('.scr-grid .scr').count(),4);
assert.match(await pg.locator('.hero').first().innerText(),/Published ledger close.*after charges/i);
assert.match(await pg.locator('.rb-open-summary').innerText(),/Later price move since entry · before charges/);
if(await pg.locator('.rb .pos').count()) await pg.getByText('No comparable later quotes available.',{exact:false}).waitFor();
assert.ok(await pg.getByRole('heading',{name:'Needs attention'}).isVisible());
await pg.locator('nav.tabbar-m button',{hasText:'Entries'}).click();
assert.match(await pg.locator('h1').innerText(),/Open entries/);
{const row=pg.locator('.pos button').first();if(await row.count()){await row.click();await pg.locator('.sheet[role="dialog"]').waitFor();await pg.keyboard.press('Escape');await pg.locator('.sheet[role="dialog"]').waitFor({state:'detached'});}}
assert.equal(await pg.locator('a[href*="alpha.askakshay"], a[href*="tripwire.askakshay"]').count(),0);
await pg.goto('https://lockedfree.test/overview/');
// The Ledger console as an app screen (13 Dec 2026): the cover's ring, circles and tiles repeated the Ledger tab and gave way
// to the app page head; the promise line stays in its standfirst, and the attention queue is the first thing it holds.
assert.equal(await pg.locator('main h1').innerText(),'Ledger console');
assert.match(await pg.locator('.page-head .t-standfirst').innerText(),/Rules first\. On paper\. In public\./);
assert.ok(await pg.getByRole('heading',{name:'Needs attention'}).isVisible());
// No link to another askakshay site anywhere on the home page (owner, 1 Dec 2026).
assert.equal(await pg.locator('a[href*="alpha.askakshay"], a[href*="tripwire.askakshay"]').count(),0);

const problems=[];
for(const width of [320,375,768,1280]){
await pg.setViewportSize({width,height:800});
let pageSize;for(const p of ['/','/overview/','/terminal/','/calls/','/screens/','/record/','/gate/','/plan/','/practice/','/about/','/privacy/','/terms/','/method/','/status/','/editions/']){
 await pg.goto('https://lockedfree.test'+p);const w=await pg.evaluate(()=>document.documentElement.scrollWidth);
 if(p!=='/'&&p!=='/overview/') {const h=pg.locator('main h1');assert.equal(await h.count(),1,p);const size=await h.evaluate(el=>getComputedStyle(el).fontSize);pageSize??=size;assert.equal(size,pageSize,`${p} at ${width}px`);}
 if(w>width+1)problems.push([width,p,w]);
 if(p==='/status/') assert.ok(await pg.locator('.status-table').evaluate(el=>el.scrollWidth<=el.clientWidth+1), `status clips at ${width}px`);
}
}
await pg.goto('https://lockedfree.test/practice/');
assert.match(await pg.locator('main').innerText(),/There is no account sync/);
assert.match(await pg.locator('main').innerText(),/the Plan does not import it/);
const sitemap=await pg.evaluate(async()=>{const r=await fetch('/sitemap.xml');return {status:r.status,xml:await r.text()};});
assert.equal(sitemap.status,200);assert.ok(sitemap.xml.includes('<loc>https://lockedfree.askakshay.com/overview/</loc>'));
await pg.goto('https://lockedfree.test/gate/');const gate=pg.getByRole('tab').first();await gate.focus();await pg.keyboard.press('End');assert.equal(await pg.locator(':focus').innerText(),'Rules');assert.ok(await pg.getByRole('tabpanel',{name:'Rules'}).isVisible());
await pg.goto('https://lockedfree.test/calls/');
assert.ok(await pg.getByRole('heading',{name:'How the account balances'}).isVisible());
// Page-reorg wave (5 Dec 2026): the reconciliation bridges now sit inside the chapter's SmartCard fold —
// the assertion opens the fold first, then checks the same bridge text as before.
await pg.locator('#reconciliation > summary').click();
assert.ok(await pg.getByText('Open shares at dated market value',{exact:false}).isVisible());
await pg.goto('https://lockedfree.test/screens/');
const near=pg.locator('.scr-run details').filter({hasText:'Near misses and the failed rule'});
if(await near.count()){
  await near.first().locator('summary').click();
  assert.match(await near.first().locator('li').first().innerText(),/Did not meet|did not archive/i);
  assert.ok(!(await near.first().innerText()).includes('failed vs test passed'));
}
await pg.goto('https://lockedfree.test/calls/#record');await pg.waitForURL('**/record/');assert.equal(await pg.locator('main h1').innerText(),'The public record');
assert.match(await pg.locator('.eq-k').first().innerText(), /Worst drawdown/);
assert.match(await pg.locator('.eq-k').first().innerText(), /Current drawdown/);
await pg.goto('https://lockedfree.test/plan/');
assert.ok(await pg.getByRole('button',{name:'Next',exact:true}).isDisabled());
assert.match(await pg.locator('#plan-next-hint').innerText(),/Choose a goal/);
for(let step=0;step<5;step++){await pg.getByRole('radio').first().click();await pg.getByRole('button',{name:'Next',exact:true}).click();}
const list=await pg.locator('#plan-data').textContent();const chosen=Object.entries(JSON.parse(list)).find(([,x])=>x.symbols.length);if(chosen)await pg.locator('#scr').selectOption(chosen[0]);
await pg.getByRole('button',{name:'Finish'}).click();await pg.getByRole('heading',{name:'Your plan',exact:true}).waitFor();
if(chosen){
  await pg.getByRole('button',{name:/Record this month/}).click();
  const recorded=pg.getByRole('status').filter({hasText:'Paper deployment recorded for'});
  await recorded.waitFor();
  assert.match(await recorded.innerText(),/₹5,000.*Saved in this browser\. No money moved\./);
  assert.equal(await pg.locator('.cards tbody tr').count(),chosen[1].symbols.length);
  await pg.reload();
  await recorded.waitFor();
  assert.equal(await pg.getByRole('button',{name:/Record this month/}).count(),0);
}
const saved=pg.waitForEvent('download');await pg.getByRole('button',{name:'Download my plan'}).click();const plan=JSON.parse(fs.readFileSync(await (await saved).path()));assert.equal(plan.plan.monthly,5000);if(chosen){const split=plan.deployments[0].split;assert.equal(split.length,chosen[1].symbols.length);assert.ok(split.every(x=>Math.round(x.amount*100)===Math.floor(500000/split.length)));}await pg.emulateMedia({media:'print'});assert.ok(await pg.getByRole('heading',{name:'Your plan',exact:true}).isVisible());const pdf=await pg.pdf();assert.equal((pdf.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,1,'completed plan prints on one page');await pg.emulateMedia({media:'screen'});
await pg.clock.setFixedTime(new Date('2026-11-17T06:30:00Z'));
const book={schema:'rulebook-book/1',rules:{accountSize:500000,riskPct:1,dailyLossLimit:100,maxTradesPerDay:3,ruleText:'Stop after a loss.',strictUntil:null,setOn:'2026-11-16'},trades:[]};await pg.evaluate(b=>localStorage.setItem('rulebook-book/1',JSON.stringify(b)),book);await pg.goto('https://lockedfree.test/gate/');
const enter=pg.getByRole('button',{name:/Enter paper trade/});assert.ok(await enter.isDisabled());await pg.fill('#sym','TCS');await pg.selectOption('#setup','Breakout from a base');await pg.fill('#trigger','Close above entry');await pg.fill('#stop','90');await pg.fill('#target','130');await pg.fill('#entry','100');assert.equal(await pg.inputValue('#qty'),'500');await enter.click();await pg.fill('input[aria-label^="Exit price"]','85');await pg.getByRole('button',{name:'Close',exact:true}).click();await pg.getByRole('button',{name:/Skip/}).click();await pg.locator('.lock').waitFor();
const backup=pg.waitForEvent('download');await pg.getByRole('button',{name:'Download my book'}).click();const file=await (await backup).path();await pg.evaluate(()=>localStorage.removeItem('rulebook-book/1'));await pg.reload();await pg.locator('input[type=file]').setInputFiles(file);await pg.locator('.lock').waitFor();await pg.clock.setFixedTime(new Date('2026-11-18T06:30:00Z'));await pg.reload();await pg.locator('#sym').waitFor();
await pg.evaluate(()=>localStorage.removeItem('rulebook-sip/1'));
await pg.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new Error('Storage disabled')};});
await pg.goto('https://lockedfree.test/plan/');
if(chosen){
  const record=pg.getByRole('button',{name:/Record this month/});
  await record.click();
  await pg.getByRole('alert').filter({hasText:'did not confirm the save'}).waitFor();
  assert.ok(await record.isVisible());
  assert.equal(await pg.getByRole('status').filter({hasText:'Paper deployment recorded for'}).count(),0);
  assert.equal(await pg.evaluate(()=>localStorage.getItem('rulebook-sip/1')),null);
}
await pg.locator('#tb0').fill('12345');await pg.getByRole('alert').filter({hasText:'blocked storage'}).waitFor();const emergency=pg.waitForEvent('download');await pg.getByRole('button',{name:'Download my plan'}).click();assert.equal(JSON.parse(fs.readFileSync(await(await emergency).path())).plan.buckets[0].target,12345);
const nojs=await b.newContext({javaScriptEnabled:false});await nojs.route('https://lockedfree.test/**',r=>r.request().resourceType()==='document'?r.fulfill({path:path.join(DIST,decodeURIComponent(new URL(r.request().url()).pathname),'index.html')}):r.abort());const fallback=await nojs.newPage();await fallback.goto('https://lockedfree.test/calls/');assert.equal(await fallback.locator('main h1').count(),1);assert.ok(await fallback.locator('table.ent, .panel').count()>0,'the entries page reads without script');await nojs.close();
// TEMPORARY (13 Dec 2026, draft review only, removed before merge): print phone and desktop pictures of the main pages into
// the log as JPEG, because the reviewing session cannot reach the artifact store.
if(process.env.SHOTS_LOG){const sc=await b.newContext({locale:'en-IN',serviceWorkers:'block',reducedMotion:'reduce'});await sc.route('https://lockedfree.test/**',async route=>{const p=decodeURIComponent(new URL(route.request().url()).pathname);if(p.startsWith('/api/'))return route.fulfill({status:503,body:'{}'});const file=path.join(DIST,p,p.endsWith('/')?'index.html':'');if(!fs.existsSync(file))return route.fulfill({status:404,body:''});return route.fulfill({path:file});});const sp=await sc.newPage();
 for(const w of [390,1280]){await sp.setViewportSize({width:w,height:w===390?844:900});for(const p of ['/','/overview/','/calls/','/screens/','/record/','/practice/','/gate/','/editions/','/models/','/status/']){try{await sp.goto('https://lockedfree.test'+p);await sp.waitForTimeout(900);const nm=(p==='/'?'home':p.replace(/^\/|\/$/g,''))+'-'+w+'.jpg';const bb=(await sp.screenshot({type:'jpeg',quality:55})).toString('base64');console.log('SHOT-BEGIN '+nm);for(let i=0;i<bb.length;i+=6000)console.log('SHOT:'+bb.slice(i,i+6000));console.log('SHOT-END');}catch(e){console.log('SHOT-FAIL '+p+' '+e.message);}}}
 await sc.close();}
console.log({widthProblems:problems,errors});assert.equal(errors.length,0);assert.equal(problems.length,0);
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
