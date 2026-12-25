
import {models,measures,setup} from './quant.mjs'

const ok=Number.isFinite
const price=n=>ok(n)&&n>0
const fmt=(n,d=1)=>ok(n)?n.toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d}):'—'
const money=n=>price(n)?'₹'+fmt(n,2):'—'
const signed=(n,d=1)=>!ok(n)?'—':(n>=.5*10**(-d)?'+':n<=-.5*10**(-d)?'−':'')+fmt(Math.abs(n),d)
const pct=(n,d=1)=>ok(n)?signed(n,d)+'%':'—'
const gap=(a,b)=>price(a)&&price(b)?(a/b-1)*100:null
const ratio=n=>ok(n)&&n>=0?fmt(n,2)+'×':'—'
const periods=[20,50,200]
const stamp=day=>/^\d{4}-\d\d-\d\d$/.test(day)?new Date(day+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}):'Undated'
const dayOf=ts=>new Date(ts*1000+19800000).toISOString().slice(0,10)
function quoteLabel(x,day){
 if(!price(x.ts))return stamp(day)+' close'
 const at=new Date(x.ts*1000).toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata',hour12:false})
 return stamp(dayOf(x.ts))+' · '+at+' IST · Delayed'
}
function median(values){
 if(!values.length)return null
 const a=[...values].sort((a,b)=>a-b),i=Math.floor(a.length/2)
 return a.length%2?a[i]:(a[i-1]+a[i])/2
}
// All peer inputs come from one closing screen. Never compare a partial trading day with a completed day.
export function comparePeers(x,rows,key){
 const a=rows.filter(y=>x.sector&&y.sector===x.sector&&x.sym!==y.sym&&ok(y[key])&&(key!=='pe'||price(y[key]))).map(y=>y[key])
 const med=a.length>=3?median(a):null
 const value=ok(x[key])&&(key!=='pe'||price(x[key]))?x[key]:null
 return {n:a.length,med,value,delta:ok(med)&&ok(value)?value-med:null}
}
function averages(x,ref){
 return periods.map(n=>{
  const v=ref['sma'+n]
  return {days:n,px:price(v)?v:null,gap:gap(x.price,v)}
 })
}
function summary(levels){
 const items=levels.filter(a=>ok(a.gap)),up=items.filter(a=>a.gap>0).length
 if(items.length<3)return items.length?'Partial trend data':'Trend unavailable'
 if(up===3)return 'Above all three averages'
 if(items.every(a=>a.gap<0))return 'Below all three averages'
 if(items.some(a=>a.gap===0))return 'At the '+items.find(a=>a.gap===0).days+'-day average'
 if(items[0].gap>0&&items[2].gap<0)return 'Above 20D, below 200D'
 if(items[0].gap<0&&items[2].gap>0)return 'Below 20D, above 200D'
 return 'Above '+up+' of 3 averages'
}
function peerLine(peer){
 const d=peer.delta
 if(!ok(d))return null
 const vs=Math.abs(d)<.05?'in line with':fmt(Math.abs(d))+' pp '+(d>0?'above':'below')
 return '1M return '+pct(peer.value)+', '+vs+' the sector median of '+pct(peer.med)+'.'
}

function watchPoint(levels,px,q,ref){
 if(!price(px))return 'Check for a dated quote before comparing prices.'
 const near=levels.filter(a=>ok(a.gap)).sort((a,b)=>Math.abs(a.px-px)-Math.abs(b.px-px))[0]
 if(q==='drive')return 'Can volume reach 1.25× again with a close above '+money(Math.max(ref.sma20,ref.sma50))+'?'
 if(q==='turn')return 'Can price close above '+money(ref.sma20)+' with RSI still above 35?'
 if(q==='coil')return 'Will the 20D and 50D averages remain within one ATR of each other?'
 if(!near)return 'Check the next published close for missing trend data.'
 const verb=near.gap>0?'stay above':near.gap===0?'move above':'recover above'
 return 'Will price '+verb+' the '+near.days+'-day average of '+money(near.px)+'?'
}
function tension(x,ref,kind,stretch,peer){
 if(!price(x.price))return 'A current price is unavailable.'
 if(kind==='turn'&&x.price<ref.sma50)return 'Price remains '+fmt(Math.abs(gap(x.price,ref.sma50)))+'% below the 50-day average.'
 if(ok(stretch)&&Math.abs(stretch)>=2)return 'Price is '+fmt(Math.abs(stretch))+' ATR '+(stretch>0?'above':'below')+' the 20-day average.'
 if(ref.rsi>=70||ok(ref.rsi)&&ref.rsi<=30)return 'RSI closed at '+fmt(ref.rsi)+'. One extreme reading cannot confirm a reversal.'
 if(ref.macd_h<0&&price(ref.sma20)&&x.price>ref.sma20)return 'Price is above the 20D average, but the MACD histogram closed at '+fmt(ref.macd_h,2)+'.'
 if(ref.macd_h>0&&price(ref.sma20)&&x.price<ref.sma20)return 'MACD histogram was positive, yet price is '+fmt(Math.abs(gap(x.price,ref.sma20)))+'% below the 20D average.'
 if(kind==='drive'&&ref.r1d>ref.r1m)return 'The '+fmt(ref.r1d)+'% gain in one day exceeds the entire month’s '+pct(ref.r1m)+' return.'
 if(kind==='turn')return 'The bounce leaves a '+fmt(Math.abs(ref.r1m))+'% loss over the past month.'
 if(kind==='coil')return 'Weekly move '+pct(ref.r1w)+' on low volume. Direction is still unclear.'
 if(ok(ref.vol_spike)&&ref.vol_spike>=0&&ref.vol_spike<.8)return 'Closing volume was only '+ratio(ref.vol_spike)+' its 20-day average.'
 if(ok(peer.delta)&&peer.delta>0)return 'P/E of '+fmt(peer.value)+'× exceeds the sector median of '+fmt(peer.med)+'×.'
 if(ok(ref.r1w)&&ok(ref.r1m)&&ref.r1w*ref.r1m<0)return 'The week ('+pct(ref.r1w)+') and month ('+pct(ref.r1m)+') moved in opposite directions.'
 if(price(ref.high52)&&price(ref.low52)&&ref.high52>ref.low52&&x.price<ref.high52)return 'Price sits '+fmt(Math.abs(gap(x.price,ref.high52)))+'% below the published 52-week high.'
 return 'A single close cannot establish a lasting trend.'
}
function changeSinceClose(x,ref,day,levels){
 if(!price(x.ts)||dayOf(x.ts)<=day||!price(ref.price)||!price(x.price)||!price(x.prev))return null
 if(Math.abs(x.prev/ref.price-1)>.005)return 'The quoted prior close differs from the screen. Check the price basis.'
 const crossed=levels.filter(a=>price(a.px)&&(ref.price<=a.px&&x.price>a.px||ref.price>=a.px&&x.price<a.px))
 if(!crossed.length)return null
 return 'Price moved '+(x.price>ref.price?'above ':'below ')+crossed.map(a=>a.days+'D').join(' / ')+' since the published close.'
}
const scanReason=(k,ref)=>({
 coil:'20D and 50D are within one ATR. Volume was '+ratio(ref.vol_spike)+' its 20-day average.',
 turn:'RSI rose '+fmt(ref.rsiChange)+' points while the one-month return was '+pct(ref.r1m)+'.',
 drive:'The close rose '+fmt(ref.r1d)+'% on '+ratio(ref.vol_spike)+' the 20-day average volume.'
})[k]
function valuation(p,key){
 const value=n=>!ok(n)?'—':fmt(n)+(key==='pe'?'×':'%')
 return value(p.value)+' vs '+value(p.med)+' ('+p.n+' peers)'
}
// Only the public, dated screen and eligible quote fields are consumed. No personal storage.
export function stockBrief({x,screen,gate,engines=[],kind}){
 const ref=screen.rows.find(r=>r.sym===x.sym)
 if(!ref)throw Error('No published close for this company')
 const levels=averages(x,ref),trend=summary(levels),day=screen.date
 const peer=comparePeers(ref,screen.rows,'r1m'),pe=comparePeers(ref,screen.rows,'pe'),roce=comparePeers(ref,screen.rows,'roce')
 const atr=price(ref.atr_pct)&&price(ref.price)?ref.price*ref.atr_pct/100:null
 const stretch=atr&&price(ref.sma20)&&price(x.price)?(x.price-ref.sma20)/atr:null
 const m=measures(ref)
 const hits=Object.keys(models).filter(k=>setup(ref,k,m))
 const selected=hits.includes(kind)?kind:hits[0]
 const scan=selected&&setup(ref,selected,m)
 const focus=selected?models[selected].name:null
 const candidates=hits.length?hits.map(k=>models[k].name).join(' + '):m?'No scan match':'Outside scan universe'
 const relative=peerLine(peer)
 const compare=relative||'1W '+pct(ref.r1w)+'   /   1M '+pct(ref.r1m)+'   /   1Y '+pct(ref.r1y)
 const changed=changeSinceClose(x,ref,day,levels)
 const reason=changed||(scan?scanReason(selected,ref):compare)
 const check=watchPoint(levels,x.price,selected,ref)
 const caution=tension(x,ref,selected,stretch,pe)
 const eligibleRange=price(ref.low52)&&price(ref.high52)&&ref.high52>ref.low52&&price(x.price)
 const highGap=eligibleRange?gap(x.price,ref.high52):null
 const gateText=gate?.date&&typeof gate.on==='boolean'?(gate.on?'On':'Off')+(gate.checks?.length&&ok(gate.passed)?' · '+gate.passed+'/'+gate.checks.length:''):'Unavailable'
 const books=engines.filter(e=>e.names?.some(y=>y.sym===x.sym)).map(e=>[e.id,stamp(e.date)])
 const asOf=quoteLabel(x,day)
 const facts=[
  ['1W / 1M / 1Y',pct(ref.r1w)+' / '+pct(ref.r1m)+' / '+pct(ref.r1y)],
  ['1M vs sector',ok(peer.delta)?signed(peer.delta)+' pp vs '+pct(peer.med)+' ('+peer.n+' peers)':'Insufficient data'],
  ['P/E vs sector',valuation(pe,'pe')],['ROCE vs sector',valuation(roce,'roce')],
  ['ATR at close',atr?money(atr)+' · '+fmt(ref.atr_pct,2)+'%':'—'],
  ['Closing scans',candidates],['Tripwire gate',gateText+(gate?.date?' · '+stamp(gate.date):'')]
 ]
 if(scan)facts.push([focus+' at close',scanReason(selected,ref)])
 for(const test of gate?.checks||[])if(test.ok===false)facts.push(['Gate check missed',test.rule])
 const heading=trend
 const readings=[['RSI',fmt(ref.rsi)],['Volume / 20D',ratio(ref.vol_spike)],['ATR',atr?fmt(ref.atr_pct,2)+'%':'—']]
 const lines=[[changed?'Change':scan?'At close':'Evidence',reason],['Caution',caution],['Next close',check]]
 return {
  type:'stock',title:x.sym,name:x.name||x.sym,sector:x.sector||'NSE',px:x.price,price:money(x.price),change:x.r1d,move:pct(x.r1d,2),asOf,reference:stamp(day),captureDay:x.ts?dayOf(x.ts):day,
  heading,levels:levels.map(a=>[a.days+'D',money(a.px),pct(a.gap),a.gap]),lines,readings,focus,candidates,gateText,gateDate:gate?.date?stamp(gate.date):'',
  range:eligibleRange?{low:money(ref.low52),high:money(ref.high52),pos:(x.price-ref.low52)/(ref.high52-ref.low52),label:pct(highGap)+' vs high'}:null,
  facts,books,peer,returns:[['1W',pct(ref.r1w),ref.r1w],['1M',pct(ref.r1m),ref.r1m],['1Y',pct(ref.r1y),ref.r1y]],
  relative:ok(peer.delta)?signed(peer.delta)+' pp':'—',fit:scan?.fit??null
 }
}
export function listBrief({rows,screen,title,filters,sort,asOf}){
 const sample=rows.slice(0,8)
 const list=sample.map(x=>{
  const ref=screen.rows.find(z=>z.sym===x.sym)||x
  const ms=averages(x,ref),vs=comparePeers(ref,screen.rows,'r1m').delta
  const trend=ms.every(a=>ok(a.gap))?ms.filter(a=>a.gap>0).length:null
  return [[x.sym],[fmt(x.price,2)],[pct(x.r1d),x.r1d],[pct(ref.r1m),ref.r1m],[ok(vs)?signed(vs):'—',vs],[ok(trend)?trend+'/3':'—'],[ratio(ref.vol_spike)]]
 })
 const known=rows.filter(x=>price(x.price)&&price(x.sma200))
 const month=median(rows.map(x=>x.r1m).filter(ok))
 return {type:'list',title,filters,asOf,sort,reference:stamp(screen.date),list,
 stats:[['Matches',String(rows.length)],['Above 200D',known.length?known.filter(x=>x.price>x.sma200).length+'/'+known.length:'—'],['Median 1M',pct(month)]],
 labels:['Symbol','Price ₹','Day','1M','vs sector','Above','Vol / 20D']}
}
