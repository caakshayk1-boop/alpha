
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {normal,breadth} from '../dist/feed.mjs'
import {recap,sessionLog,ledgerDate} from '../dist/journal.mjs'
const data=JSON.parse(readFileSync(new URL('../dist/edition.json',import.meta.url)))
test('the public record never includes plan levels, even with an open market gate',()=>{
 for(const x of [data.daily,data.weekly]){
 assert.equal(x.paperOnly,true)
 assert.doesNotMatch(JSON.stringify(x),/"(?:entry|stop|exit|ref|targets?|stopPct|targetPct|t1R|t2R|horizon|checks)":/i)
 }
})
test('a rounded gate display never changes the underlying result',()=>{
 const gate=normal('gate',{gate:{date:'2026-12-15',on:false,checks:[{rule:'At least 50% of stocks',ok:false,value:'50% above'}]}})
 assert.match(gate.checks[0].value,/Below 50%/)
 assert.equal(gate.on,false)
})
test('the recap uses published dates and partitions all recorded activity',()=>{
 const day=ledgerDate(data.daily,data.weekly)
 const g=sessionLog(data.daily,data.weekly,day)
 for(const k of Object.keys(g))assert.equal(recap(g)[k],recap(g,'Tripwire')[k]+recap(g,'Rulebook')[k])
 const demo={date:'2026-12-15',events:[{kind:'Plans',origin:'Tripwire',day:'2026-12-15'}]}
 assert.equal(recap(sessionLog(demo,{date:'2026-12-14'},demo.date)).Plans,1)
})
test('the Alpha hub row method and Radar agree at the same published close',()=>{
 const a=breadth(data.screen.rows),rows=data.screen.rows.filter(x=>Number.isFinite(x.r1d))
 assert.equal(a.n,rows.length)
 assert.equal(a.up,rows.filter(x=>x.r1d>0.05).length)
 assert.equal(a.down,rows.filter(x=>x.r1d< -0.05).length)
 assert.equal(a.flat,rows.length-a.up-a.down)
})
