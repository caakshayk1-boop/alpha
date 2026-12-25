import {test} from 'node:test'
import assert from 'node:assert/strict'
import {freshness,parseBackup,replaceResearch,schema} from '../dist/trust.mjs'
const data={watch:['M&M','HDFCBANK'],notes:{HDFCBANK:'Compare <estimated> charges'}}
test('research files round-trip and reject unexpected data, malformed notes and prototype keys',()=>{
 const encode=v=>JSON.stringify({schema,...data,...v})
 assert.deepEqual(parseBackup(encode({})),data)
 for(const bad of [{schema:'other'},{watch:['X','X']},{watch:['<a>']},{notes:{TCS:5}},{lots:{}},{notes:{TCS:'x'.repeat(1501)}}])assert.throws(()=>parseBackup(encode(bad)))
 assert.throws(()=>parseBackup('{"schema":"radar-research/1","watch":[],"notes":{"__proto__":"fail"}}'))
})
test('failed second write rolls back the watchlist and concurrent changes are protected',()=>{
 const m=new Map([['rd:saved','["X"]'],['rd:notes','{}']])
 const store={getItem:k=>m.get(k)??null,setItem(k,v){if(k==='rd:notes')throw Error('full');m.set(k,v)}}
 assert.throws(()=>replaceResearch(store,data))
 assert.equal(m.get('rd:saved'),'["X"]')
 assert.throws(()=>replaceResearch(store,data,[null,null]),/another tab/)
 assert.equal(m.get('rd:notes'),'{}')
})
test('last closed session governs freshness, even when the market is open',()=>{
 const now=Date.parse('2026-12-16T10:05:00+05:30')
 assert.equal(freshness('gate','ok','2026-12-15',now),'Checked')
 assert.equal(freshness('screen','ok','2026-12-14',now),'Stale')
 assert.equal(freshness('screen','loading',null,now),'Checking…')
 assert.match(freshness('weekly','error','2026-12-15',now),/Unavailable/)
 assert.equal(freshness('wire','ok','2026-12-13T00:00:00Z',now),'Stale')
})
