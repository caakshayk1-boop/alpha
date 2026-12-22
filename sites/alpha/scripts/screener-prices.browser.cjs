const {chromium}=require('playwright'), assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://alpha.test', dist=path.join(__dirname,'..','dist');
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  for(const [width,scenario] of [[390,'preview'],[1280,'published']]){
   const p=await browser.newPage({viewport:{width,height:900}}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   const clock=new Date('2026-12-02T10:30:00Z');
   await p.clock.install({time:clock});
   const day=scenario==='published'?'2026-12-02':'2026-12-01';
   await p.route(origin+'/**',r=>{
    const {pathname,searchParams}=new URL(r.request().url());
    if(pathname==='/data/screen-lite.json')return r.fulfill({json:{as_of:day,rows:[['TCS','Tata Consultancy','IT','large',2625.1,1,2,20,20,90,900000,day],['INFY','Infosys','IT','large',1176.7,1,2,20,20,70,800000,day]]}});
    if(pathname==='/api/live')return r.fulfill({json:{quotes:searchParams.get('part')==='0'?{TCS:[2522.3,3000,1796205488]}:{}}});
    if(pathname.startsWith('/api/'))return r.fulfill({status:503,json:{}});
    const f=path.join(dist,pathname,pathname.endsWith('/')?'index.html':'');return fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''});
   });
   await p.goto(origin+'/screen/');
   const row=p.getByRole('row').filter({has:p.getByRole('link',{name:/TCS/})});
   const price=row.locator('[data-price-basis]');
   await price.waitFor();
   if(scenario==='preview'){
    await row.locator('[data-price-basis="last-trade"]').waitFor();
    assert.equal(await price.textContent(),'2,522.30');
    assert.match(await row.innerText(),/Delayed last trade · 2 Dec 2026, 15:28 IST/);
    assert.match(await row.innerText(),/−3.9%/);
    const noQuote=p.getByRole('row').filter({has:p.getByRole('link',{name:/INFY/})});
    /* A4: an unquoted row keeps its published edition move while the overlay is active — the overlay
       must not blank it to a dash (this assertion used to expect the dash; that was the bug). The cell
       text carries the move's word as well as its figure since the Catalogue enrichment (AK's live
       review, 6 Dec 2026: day move as a designed cell, tone + word). */
    assert.equal(await noQuote.locator('td').nth(3).textContent(),'+1.0% up');
    const controls=p.getByRole('group',{name:'Screener prices'});
    const current=controls.getByRole('button',{name:'Current',exact:true});
    const close=controls.getByRole('button',{name:'Last close',exact:true});
    assert.equal(await current.getAttribute('aria-pressed'),'true');
    assert.ok((await close.boundingBox()).height>=40);
    await close.click();
    assert.equal(await close.getAttribute('aria-pressed'),'true');
    assert.equal(await price.textContent(),'2,625.10');
    assert.match(await row.innerText(),/Published screen price · 1 Dec 2026/);
    await current.click();
    assert.equal(await price.textContent(),'2,522.30');
    assert.equal(await noQuote.locator('td').nth(3).textContent(),'+1.0% up');
   }else{
    assert.equal(await price.getAttribute('data-price-basis'),'published');
    assert.equal(await price.textContent(),'2,625.10');
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=width+1);
   assert.deepEqual(errors,[]);
   await p.close();
   console.log(width,scenario,'passed');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
