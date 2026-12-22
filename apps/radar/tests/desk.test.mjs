import test from 'node:test'
import assert from 'node:assert/strict'
import {screenRows,trace,linkNames,holdings,presets} from '../dist/desk.mjs'
const rows=[{sym:'INFY',name:'Infosys Ltd.',roce:40,pe:21,sma200:1000,price:1200},{sym:'TCS',name:'Tata Consultancy Services Ltd.',roce:35,pe:null,sma200:100,price:2500}]
test('conditions intersect and exclude missing data',()=>{
 assert.deepEqual(screenRows(rows,presets['Quality trend']),[rows[0]])
 assert.deepEqual(screenRows(rows,['watch','trend'],[],new Set(['TCS'])),[rows[1]])
 assert.deepEqual(screenRows(rows,['overlap'],[{sym:'TCS',engines:[{}]},{sym:'INFY',engines:[{},{}]}]),[rows[0]])
})
test('paper positions exclude unavailable holdings from both cost and value',()=>{
 const a=holdings({INFY:{qty:3,avg:1190},OTHER:{qty:1,avg:22}},new Map([['INFY',rows[0]]]))
 assert.equal(a.n,1);assert.equal(a.value,3600);assert.equal(a.cost,3570);assert.equal(a.profit,30)
})
test('flat plots, extremes and one-point charts',()=>{
 assert.equal(trace([[0,1]]),null);assert.equal(trace([[0,10],[1,10]]).line,'0,160 1000,160')
 assert.deepEqual(trace([[0,3],[1,5],[2,2]]).coords[1],[500,15])
})
test('story linking keeps source symbols and matches whole company names',()=>{
 const n=linkNames(rows,[{title:'Infosys, TCS in focus',syms:['OTHER']},{title:'TCSX',syms:[]}])
 assert.deepEqual(n[0].syms,['OTHER','INFY','TCS']);assert.deepEqual(n[1].syms,[])
})
import {family,blendMatches} from '../dist/desk.mjs'
import {matches} from '../dist/feed.mjs'
import {parseFeed,parseDate} from '../rss.mjs'
test('two weekly signals are distinct from a same-day cross-family listing',()=>{
 const rule={id:'quality-momentum',date:'2026-11-18',names:[{sym:'INFY'}]}
 const signals=matches([rule,{...rule,id:'magic-formula'},{...rule,id:'MOM',date:'2026-11-17'}])
 assert.equal(family(signals[0]),'Weekly')
 assert.equal(blendMatches(signals,rows,'Both',[]).length,0)
 assert.equal(blendMatches(signals,rows,'All',['trend','quality']).length,2)
 const pair=matches([rule,{...rule,id:'ST'}])
 assert.equal(blendMatches(pair,rows,'Both',['quality']).length,1)
 assert.equal(blendMatches(pair,rows.slice(1),'Both',[]).length,0)
})
test('news source and IST dates are preserved, supplied markup stripped',()=>{
 const [x]=parseFeed('<rss><item><title><![CDATA[<b>Policy</b> - Source]]></title><link>https://example.org/story</link><source>Source</source><pubDate>Mon, 14 Dec 2026 12:00:00 IST</pubDate></item></rss>')
 assert.equal(x.title,'Policy');assert.equal(x.publisher,'Source')
 assert.equal(x.link,'https://example.org/story')
 assert.equal(parseDate(x.dateText,'Asia/Kolkata').sec*1000,Date.parse('2026-12-14T06:30:00Z'))
})

import {walletValue} from '../dist/desk.mjs'
test('portfolio follows exact prints and withholds totals on partial delayed coverage',()=>{
 const lots={INFY:{qty:100,avg:1000},TCS:{qty:2,avg:3300}}
 const data=new Map([['INFY',{price:1200.01,prev:1200,ts:100,r1d:0}],['TCS',{price:3000,prev:3001,ts:90}]])
 const first=walletValue(lots,data,true)
 assert.equal(first.value,126001)
 assert.equal(first.delta,-1)
 assert.equal(first.oldest,90)
 data.set('TCS',{price:3010,prev:3001,ts:105})
 const second=walletValue(lots,data,true)
 assert.equal(second.delta,19)
 assert.equal(second.value-first.value,20)
 assert.equal(first.cost,second.cost)
 data.set('INFY',{price:1200})
 assert.equal(walletValue(lots,data,true).value,null)
 data.delete('TCS')
 assert.equal(walletValue(lots,data,false).profit,null)
})
