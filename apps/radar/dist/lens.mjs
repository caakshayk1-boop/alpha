import {validTick} from './session.mjs'
import {istClock} from './calendar.mjs'
// Quotes arrive independently. Neither the slow batch nor an older cache may rewind the tape.
export function reconcile(before,payload,full,now=Date.now()){
 const quotes=Object.create(null),tape={},lines={}
 for(const [name,dest] of [['quotes',quotes],['tape',tape]]){
 const prev=before?.[name]||{},inc=payload[name]||{}
 for(const k of new Set([...Object.keys(prev),...Object.keys(inc)])){
 const b=prev[k],q=inc[k]
 if(!validTick(q,now)){
 // Preserve partial batches up to the overlay's session and age limits.
 if(validTick(b,now)&&(!full||name==='tape'||now/1000-b[2]<=1800))dest[k]=b
 }else{
 const older=q[2]<b?.[2]||q[2]===b?.[2]&&payload.checked<before?.checked
 dest[k]=validTick(b,now)&&older?b:q
 }
 if(name==='tape'&&dest[k]){
 let line=dest[k]===q?payload.lines?.[k]:null
 if(!line?.length)line=before?.lines?.[k]||[]
 if(line.length&&Math.abs(line.at(-1)[0]-dest[k][2])<1800)lines[k]=line
 }
 }
 }
 return {...before,...payload,checked:Math.max(payload.checked||0,before?.checked||0),tape,quotes,lines}
}
export function sessionLine(line,q){
 if(!q)return []
 const day=istClock(q[2]*1000).day
 const vals=(line||[]).filter(([ts,px])=>ts<q[2]&&px>0&&istClock(ts*1000).day===day)
 vals.push([q[2],q[0]])
 return vals
}
// Preserve the first observation, then one point per five-minute bucket and the current price.
export function appendTrade(day,x){
 if(!x?.ts||!Number.isFinite(x.price)||x.price<=0||day.at(-1)?.[0]>x.ts)return day
 const points=sessionLine(day,[x.price,x.prev,x.ts])
 const bucket=t=>Math.floor(t/300)
 if(points.length>2&&bucket(points.at(-2)[0])===bucket(x.ts))points.splice(-2,1)
 return points
}
export function dailyLine(history,key,q){
 const data=history.map(row=>[Date.parse(row.nifty_date+'T10:00:00Z')/1000,row[key]]).filter(([t,v])=>v>0&&Number.isFinite(t))
 if(q&&(!data.length||istClock(q[2]*1000).day>istClock(data.at(-1)[0]*1000).day))data.push([q[2],q[0]])
 return data
}
// Cross-sectional ranking adapted from Tripwire quant.ts and Rulebook feedscreens.ts.
// Ties share their rank. A missing observation is never treated as a zero return.
function ranks(rows,key){
 const sorted=rows.map(x=>x[key]).sort((a,b)=>a-b),r=new Map()
 for(let i=0;i<sorted.length;){
 let j=i+1
 while(j<sorted.length&&sorted[j]===sorted[i])j++
 r.set(sorted[i],100*(i+j-1)/2/Math.max(1,sorted.length-1))
 i=j
 }
 return r
}
export function combine(rows){
 const unique=new Map()
 for(const x of rows){
 if(!x.sym||!(x.mcap_cr>=2000)||x.sector==='Financial Services'||!Number.isFinite(x.r1y)||!Number.isFinite(x.r1m)||x.r1m<=-100||!(x.high52>0&&x.price>0&&x.sma200>0)||!Number.isFinite(x.roce))continue
 const mom=((1+x.r1y/100)/(1+x.r1m/100)-1)*100
 const near=(x.price/x.high52-1)*100
 unique.set(x.sym,{x,mom,near})
 }
 const ranked=[...unique.values()],m=ranks(ranked,'mom'),h=ranks(ranked,'near')
 return ranked.map(o=>{
 const momentum=m.get(o.mom),proximity=h.get(o.near)
 return {...o,momentum,proximity,rank:.7*momentum+.3*proximity,pass:o.x.roce>=20&&o.x.price>o.x.sma200&&o.mom>0&&momentum>=90}
 }).sort((a,b)=>b.rank-a.rank||a.x.sym.localeCompare(b.x.sym))
}
export function distribution(rows){
 const bins=Array(17).fill(0)
 for(const x of rows){
 if(!Number.isFinite(x.r1d))continue
 bins[bin(x.r1d)]++
 }
 return bins
}
export function bin(v){
 return Math.abs(v)<=.05?8:8+Math.sign(v)*Math.min(8,Math.ceil(Math.abs(v)*2))
}

export function trailing(points,period){
 if(!points.length)return []
 const d=new Date(points.at(-1)[0]*1000+19800000)
 if(period==='1W')d.setUTCDate(d.getUTCDate()-7)
 else{
 const day=d.getUTCDate()
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-({'1M':1,'3M':3,'6M':6,'1Y':12,'5Y':60}[period]||1))
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
 d.setUTCDate(Math.min(last,day))
 }
 const from=d.toISOString().slice(0,10)
 return points.filter(([t])=>istClock(t*1000).day>=from)
}
