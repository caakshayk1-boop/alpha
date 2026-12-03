import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICKER_SCHEMA, screenMovers, existingIndexRows, makeMarketTicker, relayMarketTicker } from '../worker/market-ticker.mjs';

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
test('a same-origin proxy uses a fixed public request without credentials or search; non-GET or malformed payload fail closed',async()=>{
 let calls=0;
 const options={fetch:async (u,opt)=>{calls++;assert.equal(u,'https://alpha.askakshay.com/api/market-ticker');assert.deepEqual(Object.keys(opt.headers),['accept']);assert.equal(opt.redirect,'error');return Response.json({schema:TICKER_SCHEMA,quotes:[],movers:{}});}};
 const req=new Request('https://tripwire.askakshay.com/api/market-ticker?v=1',{headers:{cookie:'private=x',authorization:'Bearer test'}});
 assert.equal((await relayMarketTicker(req,{},options)).status,200);
 assert.equal((await relayMarketTicker(new Request(req.url,{method:'POST'}),{},options)).status,405);
 assert.equal(calls,1);
 assert.equal((await relayMarketTicker(req,{}, {fetch:()=>Response.json({schema:'bad'})})).status,503);
});
