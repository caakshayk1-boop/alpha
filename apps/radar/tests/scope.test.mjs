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
import {nearby} from '../dist/scope.mjs'
test('A tap lists the companies under the finger, nearest first, instead of guessing one',()=>{
 const p=(sym,x,y,r=2)=>({x,y,r,o:{sym}})
 const pts=[p('FAR',100,100),p('B',10,0),p('A',3,0),p('C',0,20),p('D',0,27,4),p('E',0,25),p('F',-12,0),p('G',0,-14),p('H',-20,-5)]
 const got=nearby(pts,0,0).map(o=>o.sym)
 assert.deepEqual(got,['A','B','F','G','C','H'])
 assert.equal(nearby(pts,0,0,26,20).some(o=>o.sym==='FAR'),false)
 assert.deepEqual(nearby(pts,500,500),[])
})
test('A tap never depends on the browser saying it was a touch: the pointer kind is kept from pointerdown',()=>{
 const src=readFileSync(new URL('../dist/scope.mjs',import.meta.url),'utf8')
 assert.ok(src.includes("addEventListener('pointerdown'"))
 assert.ok(!/click',e=>\{[^}]*e\.pointerType/.test(src))
 for(const k of ['scopePick','scopeX','scopeMore'])assert.ok(readFileSync(new URL('../dist/pro.css',import.meta.url),'utf8').includes('.'+k),k)
})
import {labelAt} from '../dist/scope.mjs'
test('A tap on a company name opens that company, even where other dots sit under the name',()=>{
 const ind={sym:'INDHOTEL'},adani={sym:'ADANIPORTS'},labels=[[ind,200,150,62,270,-1],[adani,40,200,70,115,1]]
 assert.equal(labelAt(labels,230,152),ind)
 assert.equal(labelAt(labels,193,160),ind)
 assert.equal(labelAt(labels,230,175),null)
 assert.equal(labelAt(labels,100,200),adani)
 const src=readFileSync(new URL('../dist/scope.mjs',import.meta.url),'utf8'),click=src.slice(src.indexOf("addEventListener('click',e=>{\n"))
 assert.ok(click.indexOf('if(named)')<click.indexOf('if(rim)')&&click.indexOf('if(rim)')<click.indexOf('nearby('))
})
test('The radar beam turns only while NSE is open, and says the market is closed otherwise',()=>{
 const src=readFileSync(new URL('../dist/scope.mjs',import.meta.url),'utf8')
 assert.ok(src.includes("import {marketActiveNow} from './calendar.mjs'"))
 assert.ok(/const turning=[^\n]*&&trading/.test(src))
 assert.ok(/still\|\|!trading\?1/.test(src),'no opening sweep after hours')
 assert.ok(src.includes("'Market closed'"))
})
test('The sector strip can show the week and the month on a wider scale (28 Dec 2026)',async()=>{
 const {place,PERIODS,distance}=await import('../dist/scope.mjs')
 const {blips}=place(Array.from({length:6},(_,i)=>({sym:'S'+i,sector:'Tech',mcap_cr:100+i,r1d:i-3,r1w:2*i,r1m:-i,price:10})))
 assert.equal(blips[0].w,0);assert.equal(blips[5].m,-5)
 assert.deepEqual(Object.keys(PERIODS),['1D','1W','1M'])
 // Each period's widest grid line lands inside the radar's scale.
 for(const [f,grid] of Object.values(PERIODS))assert.ok(distance(Math.max(...grid)/f)<=1&&distance(Math.min(...grid)/f)>=0)
 const src=readFileSync(new URL('../dist/scope.mjs',import.meta.url),'utf8')
 assert.match(src,/class="scopePer"/);assert.match(src,/perBox\.hidden=!focusZone/)
})
test('My companies puts the Watchlist on the radar and dims the rest',()=>{
 const src=readFileSync(new URL('../dist/scope.mjs',import.meta.url),'utf8')
 assert.match(src,/mineBt\.hidden=!n\|\|zoomed\(\)/)
 assert.match(src,/only\(\)&&!stars\.has\(o\.sym\)/)
 assert.match(src,/if\(only\(\)\)want=mineRows/)
})
test('After the close Radar stops the fast checks, the stream and the NSE timer',()=>{
 const app=readFileSync(new URL('../dist/app.mjs',import.meta.url),'utf8'),nse=readFileSync(new URL('../dist/nse.mjs',import.meta.url),'utf8')
 assert.match(app,/lastFull>=6e5/);assert.match(app,/if\(c\.active&&\(fastFail/);assert.match(app,/if\(!pack\|\|!clock\(\)\.active\)return \[\]/)
 assert.match(nse,/document\.hidden\|\|!marketActiveNow\(\)/);assert.doesNotMatch(nse,/nseBreadth/)
 assert.doesNotMatch(app,/view\.c\.active\?'Last trade · '/)
})
