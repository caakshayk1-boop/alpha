import {test} from 'node:test'
import assert from 'node:assert/strict'
import {overlay,checkTargets,clock} from '../dist/session.mjs'
import {CALENDAR,HOLIDAYS,SPECIAL,covered,lastFinishedSession} from '../dist/calendar.mjs'
import worker from '../worker.mjs'
const now=Date.parse('2026-12-14T13:12:00+05:30'), t=now/1000, rows=[{sym:'TCS',price:98},{sym:'B'}],s={date:'2026-12-11',rows}
test('fresh session supersedes only eligible prices, screen untouched',()=>{
 const o=overlay(s,{quotes:{TCS:[101,100,t-90],B:[100,99,t-1801]}},now)
 assert.equal(o.trades.length,1);assert.equal(o.trades[0].r1d,1);assert.equal(rows[0].price,98)
 for(const q of [[0,0,t],[98,99,t+1],[98,0,t],[4,9,t-86400],[4,9,t*1000],[4,9,null]])assert.equal(overlay(s,{quotes:{B:q}},now).trades.length,0)
})
test('IST weekend and pre-open use previous session, published close wins after hours',()=>{
 assert.equal(clock(Date.parse('2026-12-14T03:00Z')).session,s.date)
 assert.equal(clock(Date.parse('2026-12-25T05:00Z')).active,false)
 const q={quotes:{TCS:[101,100,Date.parse('2026-12-14T10:00Z')/1000]}},later=Date.parse('2026-12-14T11:00Z')
 assert.equal(overlay(s,q,later).trades.length,1)
 assert.equal(overlay({...s,date:'2026-12-14'},q,later).trades.length,0)
})
test('watch conditions use later trades only and fire once',()=>{
 const a=[{sym:'TCS',target:101,side:'Above',since:now-30000}]
 assert.equal(checkTargets(a,{TCS:[102,100,t-45]},now)[0].hit,undefined)
 const hit=checkTargets(a,{TCS:[102,100,t-5]},now)
 assert.equal(hit[0].hit,t-5);assert.equal(checkTargets(hit,{TCS:[103,100,t]},now)[0].px,102)
})
test('partial quote feed and history validation',async()=>{
 globalThis.caches={default:{match:async()=>null,put:async()=>{}}}
 const env={ALPHA:{fetch:async r=>{if(r.url.endsWith('part=0'))return Response.json({quotes:{TCS:[100,99,Math.floor(Date.now()/1000)-2],BAD:[0,1,t]}});throw Error()}}}
 const get=path=>worker.fetch(new Request('https://radar.askakshay.com/api/'+path),env)
 assert.equal((await get('history?s=ABC,DEF')).status,400)
 const packet=await (await get('session')).json()
 assert.equal(packet.count,1);assert.ok(packet.quotes.TCS)
})
test('2027 follows NSE/CMTR/78111: known hours, ten weekday holidays, unknown again in 2028',()=>{
 assert.equal(clock(Date.parse('2027-01-01T05:00Z')).phase,'Session');assert.equal(clock(Date.parse('2027-01-01T03:00Z')).session,'2026-12-31')
 const days=Object.keys(HOLIDAYS).filter(d=>d>'2027')
 assert.deepEqual(days,['2027-01-26','2027-03-10','2027-03-22','2027-03-26','2027-04-14','2027-04-15','2027-04-19','2027-05-17','2027-06-16','2027-10-29'])
 for(const d of days){const c=clock(Date.parse(d+'T05:00Z'));assert.equal(c.active,false,d);assert.equal(c.phase,'Closed',d);assert.ok(c.session<d,d)}
 assert.equal(lastFinishedSession(Date.parse('2027-01-26T14:00Z')),'2027-01-25');assert.ok(SPECIAL['2027-10-29'])
 assert.equal(CALENDAR.through,'2027-12-31');assert.equal(covered('2028-01-03'),false);assert.equal(clock(Date.parse('2028-01-03T05:00Z')).phase,'Indicative hours')
})
