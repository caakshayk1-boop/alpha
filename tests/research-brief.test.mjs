import test from 'node:test';
import assert from 'node:assert/strict';
import {researchBrief} from '../worker/research-brief.mjs';
const req=(s='TCS',q='risk',method='GET')=>new Request('https://alpha.askakshay.com/api/research-brief?'+new URLSearchParams({s,q,p:'private'}),{method,headers:{cookie:'test=123'}});
test('Only a symbol and an allowed topic go to the shared public research model',async()=>{
 const r = await researchBrief(req('M&M'), async (url,init)=>{
   assert.equal(url,'https://radar.askakshay.com/api/research?s=M%26M&q=risk');
   assert.equal(init.headers,undefined);
   assert.equal(init.redirect,'manual');
   return Response.json({source:'workers-ai',date:'2026-12-16',lines:['First','First','Second'],internal:1});
 });
 assert.deepEqual(await r.json(),{s:'M&M',q:'risk',date:'2026-12-16',source:'workers-ai',lines:['First','Second']});
});
test('Unavailable, invalid and offline data never become an AI answer',async()=>{
 for(const [s,q,m,status] of [['../','risk','GET',400],['TCS','private','GET',400],['TCS','risk','POST',405]]) assert.equal((await researchBrief(req(s,q,m),()=>assert.fail())).status,status);
 for(const data of [{source:'model',lines:['one']},{date:'2026-02-30',source:'metrics',lines:['one']},{date:'2026-01-03',source:'workers-ai',lines:[null]}]) assert.equal((await researchBrief(req(),async()=>Response.json(data))).status,503);
 assert.equal((await researchBrief(req(),async()=>new Response(null,{status:404}))).status,404);
 assert.equal((await researchBrief(req(),async()=>{throw Error()})).status,503);
});

test('The brief rejects redirects and does not disclose the destination', async()=>{
 const r=await researchBrief(req(),async(url,init)=>{
   assert.equal(init.redirect,'manual');
   return Response.redirect('https://example.org/elsewhere',302);
 });
 assert.equal(r.status,503);
 assert.equal(r.headers.get('location'),null);
 assert.equal(r.headers.get('cache-control'),'no-store');
 assert.deepEqual(await r.json(),{error:'Research temporarily unavailable'});
});

test('a written answer keeps its label only as one checked paragraph from the model', async () => {
  const body = (o) => async () => new Response(JSON.stringify(o), { status: 200 });
  let r = await researchBrief(req(), body({ source: 'workers-ai', kind: 'written', date: '2026-12-18', lines: ['TCS moved +1.20% on the day while its sector median moved +0.40%, and it trades 8.00% below its 52-week high.'] }));
  let j = await r.json(); assert.equal(j.kind, 'written'); assert.equal(j.lines.length, 1);
  r = await researchBrief(req(), body({ source: 'metrics', kind: 'written', date: '2026-12-18', lines: ['A fact.', 'Another fact.'] }));
  j = await r.json(); assert.equal(j.kind, undefined);
});
