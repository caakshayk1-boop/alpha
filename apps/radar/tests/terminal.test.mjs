
import test from 'node:test'
import assert from 'node:assert/strict'
import {dailyEvents,weeklyEvents,sessionLog,jumps} from '../dist/journal.mjs'
import {evidence} from '../dist/research.mjs'
import {paintReport} from '../dist/snapshot.mjs'
test('signal, fill, first target and exit stay separate and voided records disappear',()=>{
 const dates=['2026-12-11','2026-12-14']
 const p={id:'p',sym:'A',engine:'ST',asOf:dates[0]}
 const outcomes={p:{status:'closed',entry:100,entryDay:dates[1],exit:110,exitDay:dates[1],t1Hit:true,t1Day:dates[1]},q:{status:'pending'},v:{status:'void'},s:{status:'skipped'}}
 const events=dailyEvents(['p','q','v','s'].map(id=>({...p,id})),outcomes,dates)
 assert.deepEqual(events.map(x=>x.kind),['Entries','Targets','Exits','Plans'])
 assert.equal(sessionLog({events},{},dates[1]).Plans.length,0)
})
test('weekly log uses actual fills and ignores voids',()=>{
 const p={symbol:'A',fills:[{side:'buy',price:20,date:'a'},{side:'sell',price:23,date:'b'}]}
 const events=weeklyEvents([p,{...p,voided:true}],['a','b'])
 assert.equal(events.length,2);assert.deepEqual(events.map(e=>e.kind),["Entries","Exits"]);assert.ok(events.every(e=>!("entry" in e||"exit" in e)))
})
test('no jumps on replay, opening, gaps, or noise',()=>{
 const prev=new Map([['A',{price:100,ts:200}]])
 const next=(ts,price)=>jumps(prev,[{sym:'A',ts,price}]).length
 assert.deepEqual([next(200,110),next(500,110),next(201,100.1),next(201,101)],[0,0,0,1])
 assert.equal(jumps(new Map(),[{sym:'A',ts:201,price:110}]).length,0)
})
test('peer medians exclude the subject, other sectors and missing values',()=>{
 const x={sym:'A',sector:'Tech',pe:150}
 const peers=[1,2,3,null].map((pe,i)=>({sym:String(i),sector:'Tech',pe}))
 assert.match(evidence(x,[x,...peers,{sector:'Energy',pe:40}])[0],/2.00× .3 peers/)
})
test('image both formats use 1080 by 1440 and render a footer',()=>{
 const texts=[],g={createLinearGradient:()=>({addColorStop(){}}),fillText:s=>texts.push(s),fillRect(){},beginPath(){},moveTo(){},lineTo(){},fill(){}}
 const canvas={getContext:()=>g}
 for(const model of [{fields:[]},{rows:[]}]){
 paintReport(canvas,model)
 assert.equal(canvas.width,1080);assert.equal(canvas.height,1440)
 }
 assert.equal(texts.filter(s=>s==='radar.askakshay.com').length,2)
})
