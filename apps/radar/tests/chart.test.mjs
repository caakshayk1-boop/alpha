import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import worker from '../worker.mjs'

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
