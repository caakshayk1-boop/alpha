const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://alpha.test',dist=path.join(__dirname,'..','dist');
const now=new Date('2026-12-02T11:55:00Z');
const pub=(h)=>new Date(now.getTime()-h*3600000).toISOString();
const wire=[{title:'Old test headline',source:'Yesterday Wire',published:pub(96),link:'https://example.org/old'},
  {title:'Newer company announcement',source:'Wire',published:pub(1),link:'https://example.org/wire?utm_medium=1'}];
const event={schema:'tripwire-news/1',status:'ok',lastSuccessfulAt:pub(4),nextScheduledAt:pub(3),events:[{
  eventClusterId:'verified-event',headline:'Newer company announcement',sourceTitle:'Exchange',canonicalUrl:'https://example.org/new',
  eventType:'Filing',sourceTier:'primary',publishedAt:pub(2),entities:[{sym:'TCS',confidence:.95}]
},{eventClusterId:'future',headline:'Future test row',sourceTitle:'Exchange',canonicalUrl:'https://example.org/next',eventType:'Results',publishedAt:pub(-5)}]};
(async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  for(const width of [320,390,768,1280]){
   const p=await b.newPage({viewport:{width,height:840}}), errs=[];let fail=false,gets=0;
   p.on('pageerror',e=>errs.push(e.message));await p.clock.setFixedTime(now);
   await p.route(origin+'/**',r=>{const u=new URL(r.request().url()),n=u.pathname;
    if(n==='/data/news.json'){gets++;return r.fulfill({status:fail?502:200,json:fail?{}:wire});}
    if(n==='/data/news-events.json')return r.fulfill({status:fail?502:200,json:fail?{}:width===390?{...event,nextScheduledAt:pub(-1)}:event});
    if(n.startsWith('/api/'))return r.fulfill({status:503,json:{}});
    const f=path.join(dist,n,n.endsWith('/')?'index.html':'');return fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''});
   });
   await p.goto(origin+'/news/');
   const f=p.locator('.newsdesk-focus'), w=p.locator('section[aria-labelledby=news-wire]');
   await f.getByText('Newer company announcement',{exact:true}).waitFor();
   const provenance=await p.locator('.newsdesk-provenance').innerText();
   if(width===390)assert.doesNotMatch(provenance,/overdue/);else assert.match(provenance,/overdue/);
   assert.equal(await f.locator('time').getAttribute('datetime'),pub(2));
   assert.equal(await f.getByRole('link',{name:'Wire',exact:true}).getAttribute('href'),'https://example.org/wire');
   assert.match(await f.innerText(),/original exchange filing/);
   assert.equal(await w.getByText('Newer company announcement',{exact:true}).count(),1);
   assert.equal(await w.getByText('Old test headline',{exact:true}).count(),0);
   assert.equal(await p.getByText('Future test row',{exact:true}).count(),0);
   await p.getByRole('button',{name:'Last 7 days'}).focus();await p.keyboard.press('Space');
   await w.getByText('Old test headline',{exact:true}).waitFor();
   await p.getByRole('searchbox').fill('TCS');
   assert.equal(await w.getByText('Old test headline',{exact:true}).count(),0);
   await p.getByRole('searchbox').clear();
   fail=true;await p.getByRole('button',{name:'Check for new stories'}).click();
   await p.getByText(/Could not refresh/).waitFor();
   await f.getByText('Newer company announcement',{exact:true}).waitFor();
   assert.ok(gets>=2);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=width+1);assert.deepEqual(errs,[]);
   await p.close(); console.log(width,'source, fresh/old, timeout fallback, keyboard and no overflow passed');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
