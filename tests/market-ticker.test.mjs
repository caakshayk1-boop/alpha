import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICKER_SCHEMA, screenMovers, existingIndexRows, commodityRows, makeMarketTicker, relayMarketTicker } from '../worker/market-ticker.mjs';

const D='2026-12-02';
const now=new Date('2026-12-03T04:30:00Z');
const screen={as_of:D,cols:['price_as_of','r1d','sym'],
 rows:[[D,6,'A'],[D,4,'B'],[D,3,'C'],[D,2,'D'],[D,2,'E'],[D,1,'F'],[D,-4,'Z'],[D,-1,'Y'],[D,0,'FLAT'],['2026-12-01',90,'OLD'],[D,null,'NULL'],[D,-100,'DUP'],[D,100,'DUP'],[D,80,'<TAG>']]};
const xml='<gesmes:Envelope xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref"><Cube><Cube time="2026-12-02"><Cube currency="USD" rate="1.0856"/><Cube currency="INR" rate="100.949"/><Cube currency="MYR" rate="4.5194"/><Cube currency="IDR" rate="19988.12"/></Cube><Cube time="2026-12-01"><Cube currency="USD" rate="1.0907"/><Cube currency="INR" rate="100.8933"/><Cube currency="MYR" rate="4.5079"/><Cube currency="IDR" rate="20026.07"/></Cube></Cube></gesmes:Envelope>';
const quotes={quotes:[{id:'nifty',price:25670,at:Date.parse('2026-12-02T10:00:00Z')/1000,pct:-.86},{id:'vix',price:16.1,at:null,pct:2.04},{id:'banknifty',price:63785.55,at:Date.parse('2026-12-03T05:00:00Z')/1000,pct:-.6}]};

test('movers share the dated screen universe, exclude bad dates, flat extremes, ambiguous duplicates, and cap at five',()=>{
 const a=screenMovers(screen);
 assert.equal(a.asOf,D);assert.equal(a.total,12);assert.equal(a.coverage,9);
 assert.deepEqual(a.up.map(x=>x.symbol),['A','B','C','D','E']);
 assert.deepEqual(a.down.map(x=>x.symbol),['Z','Y']);
 assert.equal(screenMovers({...screen,as_of:'2026-02-31'}).coverage,0);
});
test('quotes use the actual print time; missing or future stamps do not become live prices',()=>{
 const a=existingIndexRows(quotes,now.valueOf());
 assert.equal(a[0].asOf,'2026-12-02T10:00:00.000Z');
 assert.equal(a[1].value,null);
 assert.equal(a[2].value,null);
});
test('one family payload has six synchronized FX pairs, index timestamps and commodity source links but no unverified prices',async()=>{
 const data=await (await makeMarketTicker(new Request('https://alpha.askakshay.com/api/market-ticker'),{
  ASSETS:{fetch:async r=>{assert.equal(new URL(r.url).pathname,'/data/screen-lite.json');return Response.json(screen);}}},
  {},{now,indices:()=>quotes,fetch:async (u,opt)=>{assert.match(u,/ecb.europa.eu/);assert.equal(opt.redirect,'manual');return new Response(xml);}})).json();
 assert.equal(data.schema,TICKER_SCHEMA);
 assert.equal(data.quotes.length,12);
 assert.equal(data.quotes.find(q=>q.id==='usdinr').asOf,D);
 assert.ok(Math.abs(data.quotes.find(q=>q.id==='usdinr').value-92.989129)<.0001);
 assert.match(data.quotes.find(q=>q.id==='aedinr').basis,/USD peg/);
 for(const q of data.quotes.slice(-3)){assert.equal(q.value,null);assert.equal(q.asOf,null);assert.match(q.sourceUrl,/^https:/);}
});
test('commodities ride the same delayed quotes as the indices when the payload prices them',async()=>{
 const priced={quotes:[...quotes.quotes,
  {id:'gold',price:4182.4,at:Date.parse('2026-12-02T10:00:00Z')/1000,pct:.42},
  {id:'silver',price:58.215,at:Date.parse('2026-12-02T10:00:00Z')/1000,pct:-1.05},
  {id:'brent',price:71.3,at:null,pct:.9}]};
 const rows=commodityRows(priced,now.valueOf());
 assert.equal(rows[0].value,4182.4);assert.equal(rows[0].change,.42);
 assert.equal(rows[0].basis,'delayed quote');assert.equal(rows[0].source,'Yahoo Finance via Alpha');
 assert.equal(rows[0].asOf,'2026-12-02T10:00:00.000Z');assert.equal(rows[0].unit,'USD/oz t');
 assert.equal(rows[1].value,58.215);assert.equal(rows[1].change,-1.05);
 assert.equal(rows[2].value,null);assert.match(rows[2].sourceUrl,/^https:/);   // no print time: not a price, keeps the reference row
 const data=await (await makeMarketTicker(new Request('https://alpha.askakshay.com/api/market-ticker'),{
  ASSETS:{fetch:async()=>Response.json(screen)}},{},{now,indices:()=>priced,fetch:async()=>new Response(xml)})).json();
 assert.equal(data.quotes.find(q=>q.id==='gold').value,4182.4);
 assert.equal(data.quotes.find(q=>q.id==='brent').value,null);
});
const publicSnapshot={schema:TICKER_SCHEMA,quotes:[],movers:{asOf:D,coverage:0,total:0,up:[],down:[]}};
test('both sibling routes request the exact Alpha snapshot through the service without caller data',async()=>{
 let calls=0;
 const env={MARKET_TICKER_UPSTREAM:{async fetch(r){
  calls++;
  assert.ok(r instanceof Request);
  assert.equal(r.url,'https://alpha.askakshay.com/api/market-ticker');
  assert.equal(r.method,'GET');
  assert.deepEqual([...r.headers],[['accept','application/json']]);
  assert.equal(r.redirect,'manual');
  return Response.json(publicSnapshot,{headers:{'cache-control':'public, max-age=30, s-maxage=60'}});
 }}};
 for(const host of ['tripwire.askakshay.com','lockedfree.askakshay.com']){
  const req=new Request('https://'+host+'/api/market-ticker/?v=1',{headers:{cookie:'private=x',authorization:'Bearer test','x-extra':'caller'}});
  const data=await relayMarketTicker(req,env,{});
  assert.equal(data.status,200);
  assert.equal(data.headers.get('cache-control'),'public, max-age=30, s-maxage=60');
  assert.deepEqual(await data.json(),publicSnapshot);
  const post=await relayMarketTicker(new Request(req.url,{method:'POST'}),env,{});
  assert.equal(post.status,405);
  assert.equal(post.headers.get('allow'),'GET');
 }
 assert.equal(calls,2);
});
test('missing binding, bad upstream HTTP/body/schema and stalled body fail closed without a public fallback',async()=>{
 const req=new Request('https://tripwire.askakshay.com/api/market-ticker');
 const testUpstream=(fetch)=>relayMarketTicker(req,{MARKET_TICKER_UPSTREAM:{fetch}},{},{timeoutMs:20});
 const cases=[await relayMarketTicker(req,{},{}),
  await testUpstream(()=>new Response('blocked',{status:403})),
  await testUpstream(()=>Response.redirect('https://another.example/api/fake',302)),
  await testUpstream(()=>new Response('{bad')),
  await testUpstream(()=>Response.json({schema:'bad'})),
  await testUpstream(()=>Response.json({...publicSnapshot,big:'x'.repeat(26000)})),
  await testUpstream(()=>new Promise(()=>{})),
  await testUpstream(()=>new Response(new ReadableStream({start(){}})))];
 for(const res of cases){
  assert.equal(res.status,503);
  assert.equal(res.headers.get('cache-control'),'no-store');
  assert.equal((await res.json()).schema,TICKER_SCHEMA);
 }
});
test('a healthy sibling relay caches the unmodified payload on its own query-free route',async()=>{
 const req=new Request('https://lockedfree.askakshay.com/api/market-ticker?caller=random');
 const key='https://lockedfree.askakshay.com/api/market-ticker';
 let saved;
 const cache={async match(k){assert.equal(k,key);return saved?.clone()},async put(k,r){assert.equal(k,key);saved=r}};
 let put;
 const env={MARKET_TICKER_UPSTREAM:{async fetch(){
  return Response.json(publicSnapshot,{headers:{'cache-control':'public, max-age=120, s-maxage=900'}});
 }}};
 const response=await relayMarketTicker(req,env,{waitUntil:p=>{put=p}},{cache});
 await put;
 assert.equal(response.headers.get('cache-control'),'public, max-age=120, s-maxage=900');
 assert.deepEqual(await (await relayMarketTicker(req,{}, {},{cache})).json(),publicSnapshot);
});
