
import test from 'node:test'
import assert from 'node:assert/strict'
import {atlasRows,rectangle,segment,snapshot,differences} from '../dist/atlas.mjs'
const rows=[{sym:'A',r1d:-3,r1m:10,sector:'Energy',price:10},{sym:'B',r1d:4,r1m:-7,sector:'Energy',price:20},{sym:'C',r1d:2,r1m:null,sector:'IT',price:30}]
test('direction and missing observations remain distinct',()=>{
 assert.deepEqual([[1,1],[1,-1],[-1,1],[-1,-1],[0,1]].map(p=>segment(...p)),['Rising','Pullbacks','Rebounds','Falling','Flat'])
 assert.equal(atlasRows(rows).list.length,2)
 assert.equal(atlasRows(rows,{band:'Pullbacks'}).chosen[0].r.sym,'A')
})
test('box selection handles reverse drag and retains axis bounds',()=>{
 const box=rectangle({u:.5,v:.5},{u:0,v:0})
 const out=atlasRows(rows,{box})
 assert.equal(out.sx,atlasRows(rows).sx)
 assert.deepEqual(out.chosen.map(p=>p.r.sym),['B'])
})
test('watchlist and sector filters intersect',()=>{
 const state={onlySaved:true,saved:new Set(['B','C']),sector:'Energy'}
 assert.deepEqual(atlasRows(rows,state).chosen.map(p=>p.r.sym),['B'])
 assert.equal(atlasRows(rows,{...state,band:'Falling'}).chosen.length,0)
})
test('only compare matched prices with forward dates',()=>{
 const base=snapshot(rows,'2026-12-14',1000)
 assert.deepEqual(differences(rows,base,base.day),[])
 const later=[{sym:'A',price:15},{sym:'D',price:33}]
 assert.equal(differences(later,base,'2026-12-15')[0].delta,50)
 assert.equal(differences(later,base,'2026-12-11').length,0)
 assert.equal(differences(later,base,base.day).length,1)
})
test('older quotes never qualify as changes and missing checkpoints work',()=>{
 const base=snapshot([{sym:'Q',price:22,ts:120}],'2026-12-14',1000)
 assert.deepEqual(differences([{sym:'Q',price:25,ts:119}],base,base.day),[])
 assert.deepEqual(differences(rows,null,base.day),[])
})
test('against-sector filter requires an opposing sign, a full point gap and a valid median',()=>{
 const state={contrary:true,medians:new Map([['Energy',-.4]])}
 assert.deepEqual(atlasRows(rows,state).chosen.map(o=>o.r.sym),['B'])
 assert.equal(atlasRows([{...rows[1],r1d:.4}],state).chosen.length,0)
 assert.equal(atlasRows(rows,{contrary:true}).chosen.length,0)
})
test('zoom fills a single quadrant and extreme values stay distinct',()=>{
 const a=atlasRows([1,13,25,300].map(x=>({sym:'X'+x,r1m:x,r1d:x})),{band:'Rising'})
 assert.equal(a.zoom,true)
 assert.ok(a.chosen[0].u>.95&&a.chosen.at(-1).u<.25)
 assert.equal(new Set(a.chosen.map(p=>p.u)).size,4)
})
