import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {distance,tint,wedges,place} from '../dist/scope.mjs'
const row=(sym,sector,r1d,mcap_cr=1000)=>({sym,name:sym,sector,r1d,mcap_cr,price:100})
const rows=['A','B','C','D','E','F'].flatMap((k,i)=>[row(k+'1','Energy',i-3),row(k+'2','Utilities',3-i,50000)])
test('Up sits outside the no-change ring, down inside, and a wider move is always further from it',()=>{
 const zero=distance(0)
 let last=zero
 for(const p of [.1,.5,1,2,5,10]){assert.ok(distance(p)>last);last=distance(p)}
 last=zero
 for(const p of [-.1,-.5,-1,-2,-5,-10]){assert.ok(distance(p)<last);last=distance(p)}
 assert.ok(distance(400)<=1+1e-9&&distance(-99)>=.1-1e-9)
})
test('Each company keeps its own angle when only its price changes, inside its own sector',()=>{
 const a=place(rows),b=place(rows.map(x=>({...x,r1d:-x.r1d})))
 assert.deepEqual(a.blips.map(o=>o.angle),b.blips.map(o=>o.angle))
 const zone=new Map(a.zones.map(z=>[z.name,z]))
 for(const o of a.blips){const z=zone.get(o.sector);assert.ok(o.angle>=z.from&&o.angle<=z.to)}
 assert.ok(Math.abs(a.zones.at(-1).to-Math.PI*2)<1e-9)
})
test('A company without a price change is left out, never drawn as zero, and a sector under five companies has no wedge',()=>{
 assert.equal(place([...rows,row('X','Energy',null)]).blips.length,rows.length)
 assert.equal(wedges([...rows,row('Y','Tiny',1)]).length,2)
})
test('Colour says up, down or flat',()=>{
 const up=tint(3),down=tint(-3)
 assert.ok(up[1]>up[0]);assert.ok(down[0]>down[1]);assert.deepEqual(tint(0),tint(.04))
})
test('The price stream client is the shared one, unedited, and both new files work offline',()=>{
 const file=u=>readFileSync(new URL(u,import.meta.url),'utf8'),sw=file('../dist/sw.js')
 assert.equal(file('../dist/tick-stream.mjs'),file('../../../sites/packages/ui/src/tick-stream.mjs'))
 for(const f of ['./scope.mjs','./tick-stream.mjs'])assert.ok(sw.includes("'"+f+"'"),f)
})
