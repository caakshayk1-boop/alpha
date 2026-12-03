import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src=readFileSync(new URL('../worker.js',import.meta.url),'utf8').replace("from '../../worker/market-ticker.mjs'", `from '${new URL('../../../worker/market-ticker.mjs', import.meta.url).href}'`).replace("from './members.js'", `from '${new URL('../members.js', import.meta.url).href}'`).replace("import { DurableObject } from 'cloudflare:workers';",'class DurableObject {}');
const worker=(await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))).default;
test('only explicit delivery consent with configured provider can request double opt-in',async t=>{
  let requests=0;const mock=t.mock.method(globalThis,'fetch',async(_url:string,init:RequestInit)=>{requests++;assert.deepEqual(JSON.parse(String(init.body)).includeListIds,[7]);return new Response(null,{status:201})});
  const env={SUBSCRIBERS:{idFromName:()=>1,get:()=>({add:async()=>true,reserveConfirm:async()=>({ok:true,prev:null}),markSent:async()=>true,releaseConfirm:async()=>true})}};
  const configured={...env,BREVO_API_KEY:'mock',BREVO_LIST_ID:7,BREVO_DOI_TEMPLATE_ID:12};
  const post=(delivery:string,config:object)=>worker.fetch(new Request('https://example.test/api/subscribe',{method:'POST',body:new URLSearchParams({email:'test@example.invalid',consent:'weekly-note-v1',delivery})}),config);
  assert.equal((await(await post('',configured)).json()).delivery,'registered');
  assert.equal((await(await post('email-v1',env)).json()).delivery,'registered');assert.equal(requests,0);
  assert.equal((await(await post('email-v1',configured)).json()).delivery,'confirmation');assert.equal(requests,1);
  mock.mock.mockImplementation(async()=>new Response(null,{status:401}));assert.equal((await post('email-v1',configured)).status,503);
});

test('a second request for the same address within a day sends no second confirmation email, and the reply does not say so',async t=>{
  let requests=0;t.mock.method(globalThis,'fetch',async()=>{requests++;return new Response(null,{status:201})});
  const seen=new Map<string,number>();const stub={add:async()=>true,markSent:async()=>true,reserveConfirm:async(e:string,now:string)=>{const at=seen.get(e);if(at!==undefined&&Date.parse(now)-at<864e5)return{ok:false,state:'sent'};seen.set(e,Date.parse(now));return{ok:true,prev:at??null}},releaseConfirm:async()=>true};
  const env={SUBSCRIBERS:{idFromName:()=>1,get:()=>stub},BREVO_API_KEY:'mock',BREVO_LIST_ID:7,BREVO_DOI_TEMPLATE_ID:12};
  const post=()=>worker.fetch(new Request('https://example.test/api/subscribe',{method:'POST',body:new URLSearchParams({email:'victim@example.invalid',consent:'weekly-note-v1',delivery:'email-v1'})}),env);
  assert.equal((await(await post()).json()).delivery,'confirmation');assert.equal(requests,1);
  for(let i=0;i<5;i++)assert.equal((await(await post()).json()).delivery,'confirmation');assert.equal(requests,1,'five repeats, still one email');
  seen.set('victim@example.invalid',Date.now()-25*3600e3);assert.equal((await(await post()).json()).delivery,'confirmation');assert.equal(requests,2,'a day later a retry is allowed');
});
test('a failed confirmation request is not recorded, so the visitor can try again at once',async t=>{
  let requests=0,recorded=0;t.mock.method(globalThis,'fetch',async()=>{requests++;return new Response(null,{status:500})});
  const env={SUBSCRIBERS:{idFromName:()=>1,get:()=>({add:async()=>true,reserveConfirm:async()=>({ok:true,prev:null}),markSent:async()=>true,releaseConfirm:async()=>{recorded++;return true}})},BREVO_API_KEY:'mock',BREVO_LIST_ID:7,BREVO_DOI_TEMPLATE_ID:12};
  const post=()=>worker.fetch(new Request('https://example.test/api/subscribe',{method:'POST',body:new URLSearchParams({email:'a@example.invalid',consent:'weekly-note-v1',delivery:'email-v1'})}),env);
  assert.equal((await post()).status,503);assert.equal((await post()).status,503);assert.equal(requests,2);assert.equal(recorded,2,'each refused send released its slot');
});

const realStore=async()=>{
  const { DatabaseSync } = await import('node:sqlite');
  const Subscribers=(await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))).Subscribers;
  const db=new DatabaseSync(':memory:');const sql={exec:(q:string,...a:unknown[])=>{const st=db.prepare(q);const rows=/^\s*SELECT/i.test(q)?st.all(...(a as never[])):(st.run(...(a as never[])),[]);return{toArray:()=>rows}}};
  const ctx={storage:{sql}};const store=new Subscribers(ctx,{});store.ctx=ctx;   // the test stands in for cloudflare:workers, whose base class sets ctx
  return {store,db};
};
const burst=(store:unknown,email:string,n=6)=>{
  const env={SUBSCRIBERS:{idFromName:()=>1,get:()=>store},BREVO_API_KEY:'mock',BREVO_LIST_ID:7,BREVO_DOI_TEMPLATE_ID:12};
  const post=()=>worker.fetch(new Request('https://example.test/api/subscribe',{method:'POST',body:new URLSearchParams({email,consent:'weekly-note-v1',delivery:'email-v1'})}),env);
  return Promise.all(Array.from({length:n},post));
};
test('simultaneous requests for one address send one confirmation email, and every caller is told it was sent',async t=>{
  const {store}=await realStore();
  let requests=0;t.mock.method(globalThis,'fetch',async()=>{requests++;await new Promise(r=>setTimeout(r,600));return new Response(null,{status:201})});
  const replies=await burst(store,'burst@example.invalid');
  assert.ok(replies.every((r)=>r.status===200));assert.equal(requests,1,'six simultaneous requests, one email');
  for(const r of replies)assert.equal((await r.json()).delivery,'confirmation');
});
test('when the one in-flight send fails, no simultaneous caller is told a confirmation was sent (Codex review on #154)',async t=>{
  const {store}=await realStore();
  let requests=0;t.mock.method(globalThis,'fetch',async()=>{requests++;await new Promise(r=>setTimeout(r,600));return new Response(null,{status:500})});
  const replies=await burst(store,'fail@example.invalid');
  assert.equal(requests,1,'the duplicates did not send');
  assert.ok(replies.every((r)=>r.status===503),'all six hear the send failed');
  assert.equal(store.confirmState('fail@example.invalid'),null,'the slot is free for a retry');
});
test('a pending slot left by a request that never finished can be taken again',async t=>{
  const {store,db}=await realStore();
  db.prepare("INSERT INTO doi (email, at, status) VALUES (?, ?, 'pending')").run('stuck@example.invalid',new Date(Date.now()-60e3).toISOString());
  let requests=0;t.mock.method(globalThis,'fetch',async()=>{requests++;return new Response(null,{status:201})});
  const [r]=await burst(store,'stuck@example.invalid',1);
  assert.equal((await r.json()).delivery,'confirmation');assert.equal(requests,1);assert.equal(store.confirmState('stuck@example.invalid').status,'sent');
});
