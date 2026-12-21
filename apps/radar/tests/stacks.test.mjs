import test from 'node:test'
import assert from 'node:assert/strict'
import {firstCards,ring,decks,uniqueWire,covers,movement,medianOf,alsoReported} from '../dist/stacks.mjs'
test('Session and desk open independently',()=>{
 assert.deepEqual(firstCards(),{market:'story',desk:'rank'})
 assert.deepEqual(firstCards({},{positions:true,active:true}),{market:'chart',desk:'booklet'})
 assert.equal(firstCards({},{watched:true,positions:true}).desk,'watching')
 assert.equal(firstCards({},{triggered:true}).desk,'watching')
 assert.deepEqual(firstCards({market:'cash',desk:'moving'},{triggered:true,active:true}),{market:'cash',desk:'moving'})
 assert.equal(firstCards({market:'moving'}).market,'story')
})
test('Both decks wrap around in both directions',()=>{
 for(const [k,list] of Object.entries(decks)){
 assert.equal(ring(k,list[0],-1),list.at(-1))
 assert.equal(ring(k,list.at(-1),1),list[0])
 }
})
test('Tracked links and syndicated stories appear once with separate front art',()=>{
 const a={url:'https://news.test/x',title:'New dollar rally shifts expectations for foreign markets',art:1}
 const b={url:'https://news.test/y',title:'Indian banks report results',art:1}
 const c={url:'https://news.test/z',title:'Silver prices steady',art:2}
 const out=uniqueWire([a,{...a,url:a.url+'?utm_source=a',title:'Other'},{...a,url:a.url+'2',title:a.title+' - Wire'},b,c])
 assert.deepEqual(out,[a,b,c]);assert.deepEqual(covers(out),[a,c])
})
test('Brief uses median and highlights a meaningful list divergence',()=>{
 assert.equal(medianOf([{r1d:1},{r1d:-4},{r1d:2},{r1d:3},{r1d:null}]),1.5)
 const sample={n:4,up:3,down:1}
 assert.equal(movement(sample,[{name:'Utilities',median:2},{name:'Banks',median:-1}],1).title,'Utilities lead')
 assert.equal(movement(sample,[],1,{n:3,median:-1}).title,'Your list trails')
})
test('One event told by several outlets is one row, keeping the newest; different stories with the same verbs stay apart',()=>{
 const at=h=>'2026-12-21T0'+h+':00:00Z'
 const rows=[
  {url:'https://a.test/1',title:'Rupee Climbs 14 Paise To 92.24 Against US Dollar, Foreign Fund Inflows Cushion Crude Oil Shock',date:at(5)},
  {url:'https://b.test/2',title:'Rupee gains 14 paise against US dollar, but crude oil surge and Fed outlook pose risks',date:at(4)},
  {url:'https://c.test/3',title:'Rupee rises 14 paise to 92.24 against US dollar in early trade',date:at(4)},
  {url:'https://d.test/4',title:'Adani Enterprises shares tank 9% after Rs 10,682 crore block deal as nearly 5 crore shares change hands',date:at(4)},
  {url:'https://e.test/5',title:'Adani Enterprises shares fall 4.5% after about Rs 11,000-crore block deals; 3.5% equity changes hands',date:at(3)},
  {url:'https://f.test/6',title:'Nifty rises 100 points as banks gain',date:at(3)},
  {url:'https://g.test/7',title:'Sensex rises 100 points as metals gain',date:at(3)},
  {url:'https://h.test/8',title:'Rupee rises 14 paise to 92.24 against US dollar in early trade',date:'2026-12-19T04:00:00Z'}
 ]
 const out=uniqueWire(rows)
 assert.deepEqual(out.map(x=>x.url),['https://a.test/1','https://d.test/4','https://f.test/6','https://g.test/7','https://h.test/8'])
 assert.equal(alsoReported(out[0]),2);assert.equal(alsoReported(out[1]),1);assert.equal(alsoReported(out[2]),0)
})
