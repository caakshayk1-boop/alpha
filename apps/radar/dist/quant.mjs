
export const models={
 coil:{name:'Coil',short:'Quiet trend',description:'A long-term uptrend with unusually little movement and light volume.',query:'What challenges a low-volume price compression in an uptrend? Compare weak momentum, trend support and volatility.',rule:'Close above the 200-day average. The gap between the 20- and 50-day averages and the absolute weekly move must each be below one ATR. Volume ≤ 0.85× its 20-day reference and RSI 44–63.',fit:'Smaller moving-average gap, lower weekly movement, lighter volume and RSI nearer 53.'},
 turn:{name:'Rebound',short:'RSI recovery',description:'A positive session and recovering RSI after a weak month.',query:'What price weakness, volume or longer-term trend argues against a sustained RSI recovery after a negative month?',rule:'Negative month, daily gain ≥ 0.5%, RSI up at least 3 points from the prior feed, current RSI between 35 and 56 (exclusive). Volume ≥ 0.8× and close at least 97% of the 20-day average.',fit:'Larger RSI gain, stronger volume and daily movement per ATR, and smaller distance to the 20-day average.'},
 drive:{name:'Impulse',short:'Volume surge',description:'A higher-volume advance with momentum and trend confirmation.',query:'What could undermine a high-volume advance? Prioritise overextension, volatility and longer-term weakness.',rule:'The gain must reach 0.55 ATR, volume ≥ 1.25×, positive MACD histogram, RSI below 78 and close above both the 20- and 50-day averages.',fit:'Greater volume, daily gain and MACD histogram relative to ATR, with less extension above the 20-day average.'}
}
const cap=x=>Math.max(0,Math.min(1,x))
const f=n=>n.toFixed(2)
const fit=(...parts)=>Math.round(parts.reduce((s,p)=>s+cap(p),0)*100/parts.length)
export function measures(x){
 if(!x?.sym||!x.liquid||![x.price,x.turnover_cr,x.r1d,x.r1w,x.r1m,x.sma20,x.sma50,x.sma200,x.atr_pct,x.macd_h,x.rsi,x.vol_spike].every(Number.isFinite))return null
 if(Math.min(x.price,x.sma20,x.sma50,x.sma200,x.atr_pct)<=0||x.vol_spike<0||x.turnover_cr<5||x.rsi<0||x.rsi>100)return null
 const atr=x.price*x.atr_pct/100
 const gap=Math.abs(x.sma20-x.sma50)/atr,week=Math.abs(x.r1w)/x.atr_pct,stretch=(x.price-x.sma20)/atr,move=x.r1d/x.atr_pct,hist=x.macd_h/atr,vol=x.vol_spike
 return {gap,week,stretch,move,hist,vol,vector:[gap,stretch,move,hist,Math.log1p(vol),x.rsi,x.r1m/x.atr_pct]}
}
export function setup(x,k,m=measures(x)){
 if(!m)return null
 const {gap,week,stretch,move,hist,vol}=m
 const volume=['Volume vs 20D',f(vol)+'×'],rsi=['RSI',x.rsi.toFixed(1)],day=['Daily move',f(move)+' ATR'],ma=['vs 20D',f(stretch)+' ATR']
 if(k==='coil'&&x.price>x.sma200&&gap<1&&week<1&&vol<=.85&&x.rsi>=44&&x.rsi<=63)return {
 fit:fit(1-gap,1-week,1-vol,1-Math.abs(x.rsi-53)/12),
 factors:[['20D–50D gap',f(gap)+' ATR'],['Week |move|',f(week)+' ATR'],volume,rsi,ma,['vs 200D','+'+f((x.price/x.sma200-1)*100)+'%']],
 risk:hist<0?'The MACD histogram is still negative despite the narrow range.':'Low volume leaves the direction of the next move unresolved.'}
 if(k==='turn'&&x.r1m<0&&x.r1d>=.5&&Number.isFinite(x.rsiChange)&&x.rsiChange>=3&&x.rsi>35&&x.rsi<56&&vol>=.8&&x.price>=x.sma20*.97)return {
 fit:fit(x.rsiChange/10,vol/2,move,1-Math.abs(stretch)/2),
 factors:[['RSI change','+'+x.rsiChange.toFixed(1)],rsi,['Month',f(x.r1m)+'%'],day,volume,ma],
 risk:stretch<0?'The close is still below its 20-day average.':'The monthly return remains negative after this bounce.'}
 if(k==='drive'&&move>=.55&&vol>=1.25&&hist>0&&x.rsi<78&&x.price>x.sma20&&x.price>x.sma50)return {
 fit:fit(vol/3,move/1.5,hist/.35,1-stretch/4),
 factors:[volume,day,['MACD histogram',f(hist)+' ATR'],rsi,ma,['vs 50D','+'+f((x.price/x.sma50-1)*100)+'%']],
 risk:stretch>2?'The close is more than two daily ranges above its 20-day average.':'One strong session does not establish sustained demand.'}
 return null
}

// Seeded isolation forest. Rank short average isolation paths against the same closing universe.
export function rarity(vectors){
 const n=vectors.length,size=Math.min(n,96),depth=Math.ceil(Math.log2(size||1)),paths=new Float64Array(n)
 if(n<32)return Array(n).fill(null)
 let seed=1234567
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const correction=[0,0]
 for(let i=2;i<=size;i++)correction[i]=correction[i-1]+2/i
 function grow(ids,d){
 if(ids.length<2||d>=depth)return d+correction[ids.length]
 const start=Math.floor(rand()*7)
 for(let j=0;j<7;j++){
 const k=(start+j)%7
 let lo=Infinity,hi=-Infinity
 for(const i of ids){const v=vectors[i][k];lo=Math.min(lo,v);hi=Math.max(hi,v)}
 if(hi===lo)continue
 const cut=lo+(hi-lo)*rand(),left=[],right=[]
 for(const i of ids)(vectors[i][k]<=cut?left:right).push(i)
 if(left.length&&right.length)return {k,cut,l:grow(left,d+1),r:grow(right,d+1)}
 }
 return d+correction[ids.length]
 }
 const indices=Array.from({length:n},(_,i)=>i)
 for(let t=0;t<48;t++){
 for(let i=0;i<size;i++){
 const j=i+Math.floor(rand()*(n-i)),v=indices[i]
 indices[i]=indices[j];indices[j]=v
 }
 const tree=grow(indices.slice(0,size),0)
 for(let i=0;i<n;i++){
 let node=tree
 while(typeof node!=='number')node=vectors[i][node.k]<=node.cut?node.l:node.r
 paths[i]+=node
 }
 }
 const order=indices.sort((a,b)=>paths[b]-paths[a]),scores=[]
 for(let i=0;i<n;){
 let j=i+1
 while(j<n&&paths[order[j]]===paths[order[i]])j++
 const score=Math.round((i+j-1)*50/(n-1))
 for(;i<j;i++)scores[order[i]]=score
 }
 return scores
}
export function discover(rows){
 const eligible=[]
 for(const x of rows){const m=measures(x);if(m)eligible.push({x,m})}
 eligible.sort((a,b)=>a.x.sym<b.x.sym?-1:a.x.sym>b.x.sym?1:0)
 const rare=rarity(eligible.map(o=>o.m.vector))
 const labels=['20D–50D gap / ATR','Distance above 20D / ATR','Daily move / ATR','MACD histogram / ATR','Relative volume','RSI','Monthly move / ATR']
 const columns=labels.map((_,i)=>eligible.map(o=>o.m.vector[i]).sort((a,b)=>a-b))
 function contrast(m){
 if(eligible.length<32)return []
 return labels.map((label,i)=>{
 const a=columns[i],v=m.vector[i],lo=a.indexOf(v),hi=a.lastIndexOf(v)
 return [label,Math.round(50*(lo+hi)/(a.length-1))]
 }).sort((a,b)=>Math.abs(b[1]-50)-Math.abs(a[1]-50)).slice(0,2)
 }
 const pool={count:eligible.length}
 for(const k of Object.keys(models)){
 const list=[]
 eligible.forEach(({x,m},i)=>{
 const match=setup(x,k,m)
 if(match)list.push({x,...match,rare:rare[i],uncommon:contrast(m)})
 })
 pool[k]=list.sort((a,b)=>b.fit-a.fit||b.rare-a.rare)
 }
 return pool
}

// Use only completed daily closes at or before the screen date.
export function pathStats(history,day){
 const dates=new Map()
 for(const [ts,v] of history?.daily||[]){
 if(!Number.isFinite(ts)||ts<=0||ts>=1e11||!Number.isFinite(v)||v<=0)continue
 const key=new Date((ts+19800)*1000).toISOString().slice(0,10)
 if(key<=day)dates.set(key,v)
 }
 const sorted=[...dates].sort(([a],[b])=>a.localeCompare(b))
 if(history?.forming&&sorted.at(-1)?.[0]===day&&!history.daily.some(([ts])=>Number.isFinite(ts)&&ts<1e11&&new Date((ts+19800)*1000).toISOString().slice(0,10)>day))return null
 if(sorted.length<28||sorted.at(-1)[0]!==day)return null
 const p=sorted.slice(-28).map(([,v])=>v)
 let path=0,dd=0
 for(let i=8;i<28;i++)path+=Math.abs(p[i]-p[i-1])
 for(let i=14;i<28;i++){
 const peak=Math.max(...p.slice(i-13,i+1))
 dd+=(100*(p[i]/peak-1))**2
 }
 const er=path?Math.abs(p[27]-p[7])/path:0
 return {prices:p,efficiency:er,ulcer:Math.sqrt(dd/14)}
}
