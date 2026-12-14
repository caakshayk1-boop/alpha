import {test} from 'node:test'
import assert from 'node:assert/strict'
import {nextCue,rollDiff} from '../dist/motion.mjs'
import {reconcile,sessionLine,dailyLine,bin,distribution,combine} from '../dist/lens.mjs'
import worker from '../worker.mjs'
const t=Date.parse('2026-12-14T06:00:00Z')/1000
test('price cue compares consecutive observations, including an uptick in a losing session',()=>{
 const a={v:100,basis:'session',text:'100.00'},b={v:99,basis:'session',text:'99.00'}
 assert.equal(nextCue(a,b),'down');assert.equal(nextCue(b,a),'up')
 assert.equal(nextCue(a,a),'none');assert.equal(nextCue(a,{...a,v:100.0002}),'none')
 assert.equal(nextCue(a,{...b,basis:'recorded'}),'neutral')
 assert.equal(nextCue(null,a),'neutral')
 assert.equal(nextCue(a,{...b,state:'failed'}),'none')
 assert.equal(nextCue(a,{...b,state:'stale'}),'none')
})
test('rolling digits align from the right and keep punctuation steady',()=>{
 const d=rollDiff('₹999.54','₹1,000.55')
 assert.equal(d.length,4);assert.equal(d[0].fromEnd,0)
 assert.deepEqual(rollDiff('2.00','2.00'),[])
})
test('late batch cannot undo a newer tape or advance a stock to a future timestamp',()=>{
 let p=reconcile(null,{quotes:{A:[99,102,t]},tape:{GOLD:[150,148,t]},lines:{GOLD:[[t-60,149]]}},true,t*1000)
 p=reconcile(p,{quotes:{A:[103,102,t-20],B:[100,99,t+30]},tape:{GOLD:[151,148,t-2]}},true,t*1000)
 assert.equal(p.tape.GOLD[0],150);assert.equal(p.quotes.A[0],99);assert.equal(p.quotes.B,undefined)
 assert.equal(p.lines.GOLD.length,1)
 assert.equal(reconcile(p,{tape:{}},false,t*1000).quotes.A[0],99)
})
test('chart joins the newest print once, without connecting to other days',()=>{
 assert.deepEqual(sessionLine([[t-86400,89],[t-1,99],[t,101]],[102,100,t]),[[t-1,99],[t,102]])
 const bars=[{nifty_date:'2026-12-14',nifty:111}]
 assert.equal(dailyLine(bars,'nifty',[101,100,t]).length,1)
})
test('17 bars add back to source breadth, thresholds and tails are represented',()=>{
 let xs=[-20,-3.5,-.05,0,.05,.06,2.7,21,null]
 let bins=distribution(xs.map(r1d=>({r1d})))
 assert.equal(bins.length,17);assert.equal(bins.reduce((a,b)=>a+b),8)
 assert.equal(bins[8],3);assert.equal(bin(-3.5),1);assert.equal(bin(21),16)
})
test('combined rank uses quality and price trend checks, excludes missing inputs and duplicate symbols',()=>{
 const rows=Array.from({length:20},(_,i)=>({sym:'A'+i,roce:25,price:80+i,high52:100,r1y:i*3,r1m:0,sma200:75,mcap_cr:3000}))
 const result=combine([...rows,rows[0],{...rows[1],sym:'bank',sector:'Financial Services'},{...rows[2],sym:'none',roce:null}])
 assert.equal(result.length,20);assert.equal(result[0].rank,100);assert.equal(result[0].pass,true)
 assert.equal(result.filter(x=>x.pass).length,2);rows[19].roce=19;rows[18].price=65
 assert.equal(combine(rows).some(x=>x.pass),false)
})
test('eight-second tape returns FX and metals through either upstream',async()=>{
 globalThis.caches={default:{match:async()=>null,put:async()=>{}}}
 const pt=Math.floor(Date.now()/1000)-20
 const provider={fetch:async()=>Response.json({macro:{GOLD:{px:12,prev:11,pt,t:[pt],c:[12]},MYRINR:{px:20,prev:21,pt}}})}
 const r=await worker.fetch(new Request('https://radar.askakshay.com/api/tape'),{TRIPWIRE:provider})
 assert.equal(r.status,200);const j=await r.json();assert.equal(j.tape.GOLD[0],12);assert.ok(j.tape.MYRINR)
})
import {trailing} from '../dist/lens.mjs'
test('sparse observations still use a calendar month, including end of February',()=>{
 const bars=['2026-02-20','2026-02-28','2026-03-24','2026-03-31'].map(d=>[Date.parse(d)/1000,100])
 assert.equal(trailing(bars,'1M').length,3)
 assert.equal(trailing(bars,'1W').length,2)
})
