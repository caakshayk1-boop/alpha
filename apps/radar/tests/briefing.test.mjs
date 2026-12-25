
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stockBrief,listBrief,comparePeers} from '../dist/briefing.mjs'
import {paintReport} from '../dist/snapshot.mjs'

const x={name:'Example',sym:'TEST',price:100,sector:'Retail',r1m:7,r1w:2,r1d:1.1,r1y:18,
 sma20:103,sma50:105,sma200:80,low52:60,high52:120,rsi:54,vol_spike:1.15,pe:28,roce:16,atr_pct:2.5}
const rows=[x,...[3,0,4,1].map((r1m,i)=>({...x,r1m,pe:[24,-3,14,20][i],sym:'PEER'+i})),{sym:'OTHER',sector:'Tech',r1m:800,pe:200}]
const screen={date:'2026-12-15',rows}
const at=Date.parse('2026-12-16T03:48:11Z')/1000
const gate={on:false,passed:1,date:'2026-12-14',checks:[{ok:true},{ok:false,rule:'Market breadth'}]}
test('sector return uses an even median, excludes the issuer and requires three valid peers',()=>{
 assert.deepEqual(comparePeers(x,rows,'r1m'),{n:4,med:2,value:7,delta:5})
 assert.deepEqual(comparePeers(x,rows,'pe'),{n:3,med:20,value:28,delta:8})
 assert.equal(comparePeers(x,rows.slice(0,3),'r1m').delta,null)
 assert.equal(comparePeers({...x,sector:''},rows,'r1m').delta,null)
})
test('the snapshot separates a delayed price from closing comparisons, gate and paper records',()=>{
 const y={...x,price:106,prev:100,ts:at,r1d:6,r1m:220,notes:'never-export',target:111}
 const m=stockBrief({x:y,screen,gate,engines:[{id:'ST',date:'2026-12-11',names:[{sym:'TEST',entry:87}]}]})
 assert.match(m.asOf,/16 Dec 2026.*09:18:11 IST.*Delayed/)
 assert.equal(m.reference,'15 Dec 2026')
 assert.equal(m.gateDate,'14 Dec 2026')
 assert.equal(m.heading,'Above all three averages')
 assert.equal(m.relative,'+5.0 pp')
 assert.match(m.lines[0][1],/above 20D . 50D/)
 assert.deepEqual(m.books,[['ST','11 Dec 2026']])
 assert.ok(!/never-export|"target"|"entry"/.test(JSON.stringify(m)))
 assert.match(stockBrief({x:{...y,prev:106},screen}).lines[0][1],/price basis/)
})
test('missing and out-of-range data stay explicit, without zeroes or an assumed scan',()=>{
 const row={sym:'A',name:'New listing',sector:'Other',price:5,sma50:null,high52:5,low52:5}
 const m=stockBrief({x:row,screen:{...screen,rows:[row]}})
 assert.equal(m.range,null);assert.equal(m.relative,'—')
 assert.equal(m.readings[2][1],'—');assert.equal(m.focus,null)
 assert.equal(m.candidates,'Outside scan universe')
 assert.equal(m.gateText,'Unavailable')
 assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(m)))
 const high=stockBrief({x:{...x,price:125},screen})
 assert.ok(high.range.pos>1);assert.match(high.range.label,/^\+/)
})
test('the original scan result is based on closing data even when intraday price moves',()=>{
 const a={...x,sma20:96,sma50:92,r1d:3,vol_spike:2,macd_h:2,turnover_cr:60,liquid:true}
 const s={...screen,rows:[a,...rows.slice(1)]}
 const m=stockBrief({x:{...a,ts:at,prev:100,price:90,r1d:-10},screen:s,kind:'drive'})
 assert.equal(m.focus,'Impulse')
 assert.equal(m.move,'−10.00%')
 assert.match(m.lines[0][1],/below 20D . 50D/)
 assert.match(m.facts.find(a=>a[0]==='Impulse at close')[1],/3.0%/)
})
test('the comparison sheet keeps screener order, shows eight rows and measures all valid matches',()=>{
 const a=Array.from({length:11},(_,i)=>({...x,sym:'X'+i,r1m:i,sma200:i===10?null:i<4?104:98}))
 const m=listBrief({rows:a,screen:{...screen,rows:a},title:'Market screen',sort:'Size'})
 assert.equal(m.list.length,8);assert.equal(m.list[0][0][0],'X0')
 assert.deepEqual(m.stats.map(t=>t[1]),['11','6/10','+5.0%'])
 assert.equal(m.list[0][5][0],'0/3')
 const empty=listBrief({rows:[],screen})
 assert.equal(empty.stats[1][1],'—')
})
test('both new PNGs include the close date, risk context and research footer',()=>{
 const texts=[]
 const g={createLinearGradient:()=>({addColorStop(){}}),fillText:v=>texts.push(v),fillRect(){},beginPath(){},moveTo(){},lineTo(){},fill(){},measureText:s=>({width:s.length*18})}
 for(const model of [stockBrief({x,screen,gate}),listBrief({rows,screen,sort:'Size',filters:'All companies',title:'Screen',asOf:'15 Dec 2026'})]){
  const c={getContext:()=>g}
  paintReport(c,model)
  assert.equal(c.width,1080);assert.equal(c.height,1440)
 }
 assert.ok(texts.includes('CAUTION')&&texts.includes('NEXT CLOSE'))
 assert.equal(texts.filter(a=>a==='Paper research only').length,2)
 assert.ok(!/NaN|undefined/.test(texts.join(' ')))
})
