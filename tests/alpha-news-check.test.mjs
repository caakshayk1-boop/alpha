import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkAlphaMarketNews} from '../worker/news-check.mjs';
import {buildNewsDesk, checkedNewsRows, eventSnapshot, isNewsCheckDue, newsCheckSnapshot} from '../sites/alpha/src/lib/news-desk.ts';

const instant='2026-12-03T06:00:00Z', now=()=>Date.parse(instant);
const base='https://alpha.askakshay.com', api=base+'/api/news/check';
const action={'origin':base,'x-alpha-news-check':'1','sec-fetch-site':'same-origin'};
const request=(init={},u=api)=>new Request(u,{method:'POST',headers:action,...init});
const story=(id,title='New policy details',url='https://publisher.example/story',publishedAt='2026-12-03T05:40:00Z')=>({
  eventClusterId:id,headline:title,canonicalUrl:url,sourceTitle:'Publisher',eventType:'Policy',sourceTier:'wire',publishedAt
});
const published=at=>({schema:'tripwire-news/1',status:'ok',lastSuccessfulAt:at,events:[]});
const live={ok:true,schema:'tripwire-news-ondemand/1',scope:'market',onDemand:true,status:'ok',refreshedAt:instant,events:[story('id-1')]};

test('verify market-session, off-session, weekend, and unknown publication eligibility without inventing dates',()=>{
 const at=now();
 assert.equal(isNewsCheckDue(eventSnapshot(published('2026-12-03T05:30:00Z'),at),at),false);
 assert.equal(isNewsCheckDue(eventSnapshot(published('2026-12-03T05:29:00Z'),at),at),true);
 for(const at of ['2026-12-05T06:00:00Z','2026-12-03T14:00:00Z','2026-12-25T06:00:00Z']){
   const t=Date.parse(at), a=mins=>eventSnapshot(published(new Date(t-mins*60_000).toISOString()),t);
   assert.equal(isNewsCheckDue(a(45),t),false);assert.equal(isNewsCheckDue(a(61),t),true);
 }
 assert.equal(isNewsCheckDue(null,at),false);
 assert.equal(isNewsCheckDue(eventSnapshot(published('2026-12-03T06:05:00Z'),at),at),false);
});

test('new stories stay separate, de-duplicate by title / ID / canonical URL, and keep true story times',()=>{
 const original=story('archive','Published headline','https://publisher.example/archive','2026-12-03T04:40:00Z');
 const scheduled=eventSnapshot({...published('2026-12-03T05:00:00Z'),events:[original]},now());
 const rows=buildNewsDesk([],scheduled,now()), before=JSON.stringify(rows);
 const checked=newsCheckSnapshot({...live,status:'partial',events:[
   story('new',undefined,undefined,'2026-12-03T05:40:00Z'),
   story('archive','Changed headline','https://other.example/dup'),
   story('dup-2','Published Headline','https://other.example/dup2'),
   story('dup-3','Fourth headline','https://publisher.example/archive?utm_source=x'),
   story('future','Future headline','https://publisher.example/future','2026-12-03T07:05:00Z'),
   story('old','Old headline','https://publisher.example/old','2026-12-01T05:40:00Z'),
   story('bad','URL invalid','javascript:alert(1)'),
   story('promo','Three stocks to buy','https://publisher.example/promo'),
 ]},now());
 assert.ok(checked?.partial);const newRows=checkedNewsRows(checked,rows,now());
 assert.deepEqual(newRows.map(x=>[x.id,x.timestamp]),[['new',Date.parse('2026-12-03T05:40:00Z')]]);
 assert.equal(JSON.stringify(rows),before);
 assert.equal(newsCheckSnapshot({...live,scope:'ticker'},now()),null);
 assert.equal(newsCheckSnapshot({...live,refreshedAt:'2026-12-03T06:01:00Z'},now()),null);
});

test('relay uses only a same-origin explicit action and cannot forward metadata, input or redirects',async()=>{
 let calls=0;
 const o={now,fetcher:async(url,init)=>{
  calls++;assert.equal(url,'https://tripwire.askakshay.com/api/news/catchup');
  assert.equal(init.method,'GET');assert.equal(init.redirect,'manual');
  assert.deepEqual(init.headers,{accept:'application/json'});assert.equal(init.body,undefined);
  return Response.json({...live,publishedSnapshot:{checkedAt:'unchanged'},rejections:['details not forwarded']});
 }};
 const accepted=await checkAlphaMarketNews(request({headers:{...action,cookie:'dummy=1',authorization:'Bearer ignored','x-forwarded-for':'1.2.3.4'}}),o);
 assert.equal(accepted.status,200);assert.equal(accepted.headers.get('cache-control'),'no-store');
 assert.deepEqual(await accepted.json(),live);
 for(const bad of [new Request(api),request({headers:{...action,origin:'https://different.example'}}),request({headers:{...action,'sec-fetch-site':'same-site'}}),request({headers:{origin:base}}),request({body:'inputs forbidden'}),request({},api+'?source=other')]){
  const res=await checkAlphaMarketNews(bad,o);assert.ok([403,405].includes(res.status));
 }
 assert.equal(calls,1);
});

test('reject non-JSON, non-market / stale output, oversized streams, 3xx and hanging bodies',async()=>{
 const failureCases=[
  ()=>new Response('html'),
  ()=>Response.json({...live,scope:'filings'}),
  ()=>Response.json({...live,refreshedAt:'2026-12-01T06:00:00Z'}),
  ()=>Response.json({...live,events:new Array(31).fill(story('too-many'))}),
  ()=>Response.redirect('https://not-tripwire.invalid/elsewhere',302),
  ()=>Response.json({...live,overflow:'A'.repeat(193_000)}),
  ()=>new Response(new ReadableStream({start(){}}),{headers:{'content-type':'application/json'}}),
 ];
 for(const fetcher of failureCases){
  const rejected=await checkAlphaMarketNews(request(),{now,fetcher,timeoutMs:15});
  assert.equal(rejected.status,503);assert.equal(rejected.headers.get('cache-control'),'no-store');
 }
 const current=await checkAlphaMarketNews(request(),{now,fetcher:()=>Response.json({ok:true,onDemand:false,reason:'private upstream string'})});
 assert.deepEqual(await current.json(),{ok:true,onDemand:false});
});
