import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {normal} from '../dist/feed.mjs'
const stored=JSON.parse(readFileSync(new URL('../../lockedfree/ledger/ledger.json',import.meta.url)))
test('the Rulebook book is the running screens only, as Rulebook itself shows it',()=>{
 const w=normal('weekly',structuredClone(stored)),end=w.days.at(-1)
 const rows=stored.book_days.filter(x=>x.date===end.date&&!['all','magic-formula'].includes(x.screen_id))
 assert.equal(end.equity,Math.round(rows.reduce((n,x)=>n+x.equity,0)*100)/100)
 assert.ok(Math.abs(end.equity-end.realised-end.unrealised)<.02)
 assert.equal(end.open_n,w.open.length)
 assert.ok(!JSON.stringify([w.engines,w.events]).includes('magic-formula'))
})
