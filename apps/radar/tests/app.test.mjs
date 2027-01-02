import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {breadth,sectors,matches,newsList,rankNews} from '../dist/feed.mjs'
import worker,{candidates} from '../worker.mjs'
const d=JSON.parse(readFileSync(new URL('../dist/edition.json',import.meta.url)))
const a=matches([...d.daily.engines,...d.weekly.engines])
test('thresholds include endpoints and ignore missing',()=>assert.deepEqual(breadth([-.06,-.05,.05,.06,null,NaN].map(r1d=>({r1d}))),{up:1,flat:2,down:1,n:4}))
test('screen and source dates',()=>{assert(d.screen.rows.length>0);assert(sectors(d.screen.rows).length>0);assert(candidates(d.screen,d.bar).length>=3);assert(d.bar.history.length>=2)})
test('rules and paper books stay separate',()=>{assert.deepEqual(d.daily.engines.map(e=>e.id).filter(id=>id!=='ST'),['MOM','QLT']);// Short-Term retired 28 Dec 2026, so new daily runs carry two rules
 assert.equal(d.weekly.engines.length,3);/* Magic Formula paused 28 Dec 2026 */assert(!a.some(o=>o.engines.some(e=>e.id==='ST-TRAIL')));assert(d.book.length>0);assert(d.weekly.days.length>0)})
test('overlaps must share a run date and distinct ids',()=>{let e={id:'MOM',date:'2026-12-11',names:[{sym:'TEST'}]};assert.deepEqual(matches([e,e,{...e,date:'2026-12-10'},{...e,id:'ST'}]).map(x=>x.engines.length),[2,1])})
test('dated regression cases',()=>{
 if(d.screen.date==='2026-12-11'){assert.deepEqual(breadth(d.screen.rows),{up:434,flat:32,down:530,n:996});assert.equal(sectors(d.screen.rows).at(-1).median,-1)}
 if(d.daily.date==='2026-12-11')assert.equal(d.daily.engines.reduce((s,x)=>s+x.selected,0),6)
 const f=d.weekly.days.find(o=>o.date==='2026-12-11')
 if(f){assert.equal(f.open_n,19);/* 24 in the stored file, 5 of them the paused screen's */assert.equal((f.unrealised+f.realised).toFixed(2),f.equity.toFixed(2))}
 if(d.weekly.date==='2026-12-11')assert(a.some(x=>x.sym==='INFY'&&x.engines.length===2))
})
test('news grounding',()=>{const n=newsList(d),r=rankNews(n);assert(r.length);assert(n.every(x=>x.url.startsWith('https://')));assert(r.every(x=>n.includes(x)))})
test('read-only public API',async()=>{let req=(path,method='GET')=>worker.fetch(new Request('https://radar.askakshay.com/api/'+path,{method}),{});assert.equal((await req('health')).status,200);assert.equal((await req('feed/private')).status,404);assert.equal((await req('feed/screen','POST')).status,405)})
test('AI may select only validated statements',async()=>{globalThis.caches={default:{match:async req=>{let k=req.url.split('/').at(-1);return ['bar','screen'].includes(k)?Response.json(d[k]):undefined},put:async()=>{}}}
 let r=await worker.fetch(new Request('https://radar.askakshay.com/api/synopsis'),{AI:{run:async()=>({response:[{id:0,score:.89},{id:2,score:.8},{id:999999,score:.1}]})}})
 assert.equal((await r.json()).text,[0,2].map(i=>candidates(d.screen,d.bar)[i]).join(' '))
})
