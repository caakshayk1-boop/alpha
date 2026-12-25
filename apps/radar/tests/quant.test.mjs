
import test from 'node:test'
import assert from 'node:assert/strict'
import {measures,setup,discover,pathStats,rarity} from '../dist/quant.mjs'
import {normal} from '../dist/feed.mjs'
import worker,{candidates} from '../worker.mjs'

const base={sym:'ABC',liquid:true,price:100,turnover_cr:5,r1d:1,r1w:.5,r1m:-2,sma20:99,sma50:98,sma200:92,atr_pct:2,macd_h:.34,rsi:53,vol_spike:.8,rsiChange:4}
test('keep publication timestamps and finite zero values through normalisation',()=>{
 const v=normal('screen',{price_date:'2026-12-14',ok:true,changes:{compared_with:'2026-12-11'},rows:[{...base,last_date:'2026-12-14',delta:{rsi:0}},{...base,last_date:'2026-12-11'}]})
 assert.equal(v.rows.length,1)
 assert.equal(v.rows[0].rsiChange,0)
 assert.equal(v.comparison,'2026-12-11')
 assert.equal(v.rows[0].vol_spike,.8)
})
test('liquidity, incomplete input and zero ATR stop the screen',()=>{
 for(const pair of [{liquid:false},{rsi:NaN},{price:0},{turnover_cr:4.99},{macd_h:null},{sma200:0},{atr_pct:0},{vol_spike:-1}]){
 assert.equal(measures({...base,...pair}),null)
 }
})
test('each screen enforces its own rules, including overlap and edge conditions',()=>{
 assert.ok(setup(base,'coil'));assert.ok(setup(base,'turn'));assert.equal(setup(base,'drive'),null)
 for(const p of [{sma200:100},{r1w:-2},{sma50:97},{vol_spike:.86}])assert.equal(setup({...base,...p},'coil'),null)
 for(const p of [{rsiChange:null},{rsi:56},{r1m:0},{vol_spike:.79},{r1d:.49}])assert.equal(setup({...base,...p},'turn'),null)
 const drive={...base,vol_spike:1.25,r1d:1.1}
 assert.equal(setup(drive,'drive').factors.length,6)
 for(const p of [{sma20:100},{rsi:78},{macd_h:0},{vol_spike:1.24}])assert.equal(setup({...drive,...p},'drive'),null)
})
test('rarity ranks a separated outlier, deals with ties and skips tiny populations',()=>{
 const a=Array.from({length:100},()=>Array(7).fill(1))
 assert.deepEqual(rarity(a.slice(0,2)),[null,null])
 assert.equal(rarity(a)[0],50)
 assert.equal(rarity(a.concat([Array(7).fill(50)])).at(-1),100)
})
test('deterministic ranks independent of feed order, bounded fit and percentile readings',()=>{
 const rows=Array.from({length:126},(_,i)=>({...base,sym:'S'+i,r1m:-i*.5,rsiChange:i/3}))
 const p=discover(rows)
 assert.equal(p.count,126)
 assert.deepEqual(discover(rows.reverse()),p)
 assert.ok(p.turn.every((q,i)=>q.fit>=0&&q.fit<=100&&q.uncommon.length===2&&(!i||p.turn[i-1].fit>=q.fit)))
})
test('only uses completed prices through the requested date, ignores future quotes',()=>{
 const stop=Date.parse('2026-12-14T10:00:00Z')/1000
 const daily=Array.from({length:29},(_,i)=>[stop+(i-27)*86400,100+i])
 const day='2026-12-14'
 const z=pathStats({daily,forming:true},day)
 assert.equal(z.prices.at(-1),127);assert.equal(z.efficiency,1);assert.equal(z.ulcer,0)
 assert.ok(pathStats({daily:daily.map(([t,v])=>[t,200-v])},day).ulcer>0)
 assert.equal(pathStats({daily:daily.slice(0,28),forming:true},day),null)
 assert.equal(pathStats({daily},'2026-12-11'),null)
})
test('AI can only return ranked facts, unavailable inference falls back and invalid match is rejected',async t=>{
 const old=globalThis.caches
 t.after(()=>{globalThis.caches=old})
 globalThis.caches={default:{match:async req=>req.url.includes('feed-paper-v2/screen')?Response.json({rows:[base],date:'2026-12-14'}):null,put:async()=>{}}}
 const call=(k,AI)=>worker.fetch(new Request('https://radar.askakshay.com/api/research?s=ABC&q='+k),{AI})
 const mock={run:async(model,{query,contexts})=>{
 assert.match(query,/compression/);assert.ok(contexts.length>=2)
 return {response:[{id:99,score:100},{id:1,score:3},{id:0,score:1}]}
 }}
 const r=await (await call('coil',mock)).json()
 assert.equal(r.source,'workers-ai')
 assert.equal(r.lines.length,2)
 assert.equal((await (await call('turn')).json()).source,'metrics')
 assert.equal((await call('drive')).status,404)
 assert.equal((await call('other')).status,400)
})

test('brief separates closing-only indicators from intraday movers',()=>{
 const s={date:'2026-12-14',rows:[{...base,sym:'LOW',r1d:-3,vol_spike:3},{...base,sym:'HIGH',r1d:3}]}
 const a=candidates(s,{}).join(' '),live=candidates(s,{},true).join(' ')
 assert.match(a,/twice their 20-day/)
 assert.match(a,/2 stocks moved at least one/)
 assert.match(live,/LOW at -3.00% to HIGH at .3.00%/)
 assert.doesNotMatch(live,/volume|average true range|sector/)
})
