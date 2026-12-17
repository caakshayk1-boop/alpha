import test from 'node:test';
import assert from 'node:assert/strict';
import {researchBrief} from '../worker/research-brief.mjs';
const req=(s='TCS',q='risk',method='GET')=>new Request('https://alpha.askakshay.com/api/research-brief?'+new URLSearchParams({s,q,p:'private'}),{method,headers:{cookie:'test=123'}});
test('Only a symbol and an allowed topic go to the shared public research model',async()=>{
 const r = await researchBrief(req('M&M'), async (url,init)=>{
   assert.equal(url,'https://radar.askakshay.com/api/research?s=M%26M&q=risk');
   assert.equal(init.headers,undefined);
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
