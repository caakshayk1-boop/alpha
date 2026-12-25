
import {test} from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker.mjs'
import {overlay} from '../dist/session.mjs'
import {reconcile,appendTrade} from '../dist/lens.mjs'

const open=Date.parse('2026-12-16T09:15:00+05:30')
test('the company chart removes yesterday, preserves the first trade and follows the latest price',()=>{
 const t=open/1000
 let p=appendTrade([[t-85000,90],[t-84000,95]],{ts:t,price:100})
 assert.deepEqual(p,[[t,100]])
 for(const delta of [1,2,10,20,310,315,320])p=appendTrade(p,{ts:t+delta,price:100+delta})
 assert.deepEqual(p,[[t,100],[t+20,120],[t+320,420]])
 assert.deepEqual(appendTrade(p,{ts:t+1,price:92}),p)
 assert.deepEqual(appendTrade(p,{ts:t+320,price:419}).at(-1),[t+320,419])
})
const read=(env,k)=>worker.fetch(new Request('https://radar.askakshay.com/api/'+k),env)
function market(t,now){
 let at=now
 t.mock.method(Date,'now',()=>at)
 const cache=new Map(),calls=[]
 globalThis.caches={default:{
  match:async req=>cache.get(req.url)?.clone(),
  put:async(req,r)=>cache.set(req.url,r)
 }}
 const provider={fetch:async req=>{
  const url=new URL(req.url),ts=Math.floor(at/1000)
  calls.push(url)
  if(url.pathname==='/api/tick'){
   const px=at<open?100:102
   const quotes=url.searchParams.has('s')?{HDFCBANK:{px,prev:100,pt:ts}}:{}
   return Response.json({quotes,pulse:{NIFTY:{px,prev:100,pt:ts}},macro:{MYRINR:{px:22,prev:21,pt:ts}}})
  }
  if(url.pathname==='/api/live')return Response.json({count:1,quotes:{HDFCBANK:[100,100,ts-2]}})
  return Response.json({})
 }}
 return {env:{ALPHA:provider,TRIPWIRE:provider},calls,cache,set:n=>at=n}
}
test('a pre-open cache hit cannot mask opening trades in either endpoint',async t=>{
 const m=market(t,open-1000)
 const before=await read(m.env,'session')
 assert.equal(before.headers.get('cache-control'),'public, max-age=45')
 assert.equal((await before.json()).tape.NIFTY[0],100)
 m.set(open+2000)
 const r=await read(m.env,'session'),q=await r.json()
 assert.equal(r.headers.get('cache-control'),'public, max-age=3')
 const trade=overlay({date:'2026-12-15',rows:[{sym:'HDFCBANK'}]},q,Date.now())
 assert.equal(trade.trades[0].price,102)
 assert.equal((await (await read(m.env,'tape')).json()).tape.NIFTY[0],102)
 assert.equal(m.cache.size,4)
 const symbols=m.calls.find(url=>url.searchParams.has('s')).searchParams.get('s').split(',')
 assert.ok(symbols.length<=60&&new Set(symbols).size===symbols.length)
 assert.ok(symbols.includes('LICI')&&symbols.includes('HDFCBANK'))
})
test('simultaneous reads of the fast feed and wide session each get a readable body',async t=>{
 const m=market(t,open+60000)
 const channels=['session','tape','tape','session','tape']
 const responses=await Promise.all(channels.map(k=>read(m.env,k)))
 for(const r of responses){
  assert.equal(r.status,200)
  const p=await r.json()
  assert.equal(p.quotes.HDFCBANK[0],102)
  assert.equal(p.tape.NIFTY[0],102)
 }
 assert.equal(m.calls.filter(url=>url.pathname==='/api/tick').length,1)
})
test('a delayed full packet cannot overwrite a newer observation inside the same bar',()=>{
 const t=open/1000
 const newer={checked:open+4000,tape:{GOLD:[105,100,t]},quotes:{HDFCBANK:[92,90,t]}}
 const late={checked:open+1000,tape:{GOLD:[102,100,t]},quotes:{HDFCBANK:[91,90,t],B:[70,69,t]}}
 const result=reconcile(newer,late,true,open+5000)
 assert.equal(result.tape.GOLD[0],105)
 assert.equal(result.quotes.HDFCBANK[0],92)
 assert.equal(result.quotes.B[0],70)
 assert.equal(reconcile(late,newer,true,open+5000).tape.GOLD[0],105)
})

test('missing batch keeps an eligible print, expires it and never rewinds its time',()=>{
 const first={quotes:{TCS:[5100,5000,open/1000]},tape:{},checked:open}
 const partial=reconcile(first,{quotes:{},checked:open+175000},true,open+175000)
 const screen={date:'2026-12-15',rows:[{sym:'TCS',price:5000}]}
 assert.equal(overlay(screen,partial,open+175000).trades[0].price,5100)
 assert.equal(overlay(screen,partial,open+1801000).trades.length,0)
 const later={quotes:{TCS:[5100.01,5000,open/1000+180]},checked:open+180000}
 const next=reconcile(partial,later,true,open+181000)
 assert.equal(overlay(screen,next,open+181000).trades[0].price,5100.01)
 assert.equal(reconcile(next,first,true,open+182000).quotes.TCS[0],5100.01)
 assert.equal(overlay(screen,next,open+86400000).trades.length,0)
})
test('quote window includes auction matching and rejects later out-of-session ticks',()=>{
 const screen={date:'2026-12-15',rows:[{sym:'TCS',price:5000}]}
 const at=Date.parse('2026-12-16T15:43:00+05:30')
 const reading=when=>overlay(screen,{quotes:{TCS:[5100,5000,when/1000]}},when)
 assert.equal(reading(at).c.phase,'Auction')
 assert.equal(reading(at).trades.length,1)
 assert.equal(reading(at+4*60000).trades.length,0)
})
