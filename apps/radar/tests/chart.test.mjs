import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import worker,{positionView} from '../worker.mjs'

const file=f=>readFileSync(new URL('../dist/'+f,import.meta.url),'utf8')
const env=asked=>({TRIPWIRE:{fetch:async r=>{asked.push(new URL(r.url).pathname+new URL(r.url).search);return Response.json({ok:true,k:100,d:[1,1],c:[1,1]})}}})
const ask=(q,e)=>worker.fetch(new Request('https://radar.askakshay.com/api/'+q),e)
globalThis.caches??={default:{match:async()=>undefined,put:async()=>{}}}

test('the chart asks Tripwire for a company or an instrument, and only for a span it knows',async()=>{
 const asked=[],e=env(asked)
 assert.equal((await ask('chart?s=M%26M&span=max',e)).status,200)
 assert.equal((await ask('chart?s=%5ENIFTY&span=2y',e)).status,200)
 assert.equal((await ask('intraday?s=TCS',e)).status,200)
 assert.deepEqual(asked,['/api/chart?s=M%26M&span=max','/api/chart?s=%5ENIFTY&span=2y','/api/intraday?s=TCS'])
 for(const q of ['chart?s=TCS','chart?s=TCS&span=9y','chart?s=%5Econstructor&span=max','chart?s=..%2Fx&span=max','intraday?s=%5ENIFTY'])assert.equal((await ask(q,e)).status,400,q)
 assert.equal(asked.length,3)
})
test('an upstream failure is an error, never an empty chart',async()=>{
 const e={TRIPWIRE:{fetch:async()=>Response.json({ok:false})}}
 assert.equal((await ask('chart?s=INFY&span=max',e)).status,503)
})
test('the chart is fetched only when one is on screen, and is kept for offline use',()=>{
 const app=file('app.mjs'),index=file('index.html'),sw=file('sw.js')
 assert.match(app,/import\('\.\/power-chart\.mjs'\)/);assert.doesNotMatch(app,/^import .*power-chart/m)
 assert.match(index,/data-extra="\/power-chart\.css/);assert.doesNotMatch(index,/href="\/power-chart\.css/)
 for(const f of ['./power-chart.mjs','./power-chart.css'])assert.ok(sw.includes("'"+f+"'"),f)
 for(const f of ['power-chart.mjs','power-chart.css'])assert.match(file(f),/Do not edit/)
})

const held={id:'a',book:'Tripwire',rule:'Momentum',state:'open',signal:'2026-12-03',signalPx:2553,entry:{day:'2026-12-04',px:2552.55},stop:2552.55,stopNote:'the stop moved up',targets:[{px:2858.24,hit:'2026-12-22'},{px:3163.92,hit:null}],lastDay:null,left:7,mark:{px:2860,day:'2026-12-22'},qty:10,held:5,why:[['Swing trend','Rising']],href:'https://tripwire.askakshay.com/book/X/'}
test('a paper position keeps its trigger, fills and result; the planned stop and target stay on the book page',async()=>{
 const asked=[],e={ALPHA:{fetch:async r=>{asked.push(new URL(r.url).pathname+new URL(r.url).search);return Response.json({ok:true,positions:[held],missing:['Rulebook']})}}}
 const r=await ask('position?s=M%26M',e),j=await r.json()
 assert.deepEqual(asked,['/api/position?s=M%26M']);assert.deepEqual(j.missing,['Rulebook'])
 const p=j.positions[0]
 assert.deepEqual(p.entry,held.entry);assert.deepEqual(p.why,held.why);assert.equal(p.href,held.href)
 for(const k of ['stop','targets','lastDay','left'])assert.ok(!(k in p),k)
 assert.doesNotMatch(JSON.stringify(j),/3163\.92/);assert.match(p.stopNote,/Half was sold at the first target on 22 Dec 2026 at ₹2,858\.24/)
 const done=positionView({...held,state:'closed',exit:{day:'2026-12-23',px:2552.55,why:'Stop'}})
 assert.deepEqual(done.targets,[held.targets[0]]);assert.ok(!('stopNote' in done))
 assert.equal(positionView({...held,state:'waiting',entry:null,enterOn:'2026-12-31'}).enterOn,'2026-12-31')
 assert.equal((await ask('position?s=..%2Fx',e)).status,400)
 assert.equal((await ask('position?s=INFY',{ALPHA:{fetch:async()=>Response.json({ok:false})}})).status,503)
})
test('the summary under the chart comes with the chart, not with the first screen',()=>{
 const app=file('app.mjs'),kit=file('power-chart.mjs')
 assert.match(app,/id="paper"/);for(const f of ['fetchPositions','positionHtml','positionLayers','paintPosition'])assert.ok(kit.includes(f),f)
})
