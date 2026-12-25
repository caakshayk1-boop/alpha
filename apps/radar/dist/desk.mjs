// All filters are intersections. Missing data cannot satisfy a numeric condition.
export const filters={
 trend:['Above 200D',x=>x.sma200>0&&x.price>x.sma200],
 high:['Near 52W high',x=>x.high52>0&&x.price>=.95*x.high52],
 quality:['ROCE ≥ 20%',x=>x.roce>=20],
 value:['P/E ≤ 25',x=>x.pe>0&&x.pe<=25],
 momentum:['1M ≥ 5%',x=>x.r1m>=5],
 dip:['RSI ≤ 35',x=>x.rsi!=null&&x.rsi<=35],
 rising:['Day ≥ 2%',x=>x.r1d>=2],
 falling:['Day ≤ −2%',x=>x.r1d<=-2],
 match:['Selected', (x,a)=>a.some(r=>r.sym===x.sym)],
 overlap:['2+ rules',(x,a)=>a.some(r=>r.sym===x.sym&&r.engines.length>=2)],
 watch:['Watchlist',(x,a,s)=>s.has(x.sym)]
}
export const presets={'Quality trend':['quality','trend','value'],'Breakout watch':['high','trend','momentum'],'Pullbacks':['dip','trend'],'Rule overlap':['overlap']}
export function screenRows(rows,selected,signals,saved){
 return rows.filter(x=>selected.every(k=>filters[k]?.[1](x,signals,saved)))
}
export function holdings(lots,by){
 const list=Object.entries(lots).map(([sym,p])=>{
 const x=by.get(sym),cost=p.qty*p.avg,mark=x?.price>0?x.price*p.qty:null
 return {sym,...p,x,cost,mark,change:mark==null?null:mark-cost}
 })
 const marked=list.filter(p=>p.mark!=null),cost=marked.reduce((n,p)=>n+p.cost,0),value=marked.reduce((n,p)=>n+p.mark,0)
 return {list,cost,value,profit:value-cost,percent:cost?(value/cost-1)*100:null,n:marked.length}
}
export function trace(points){
 if(points.length<2)return null
 const v=points.map(p=>p[1]),min=Math.min(...v),max=Math.max(...v)
 const coords=v.map((p,i)=>[Math.round(1000*i/(v.length-1)),min===max?160:Math.round(305-290*(p-min)/(max-min))])
 return {line:coords.map(p=>p.join(',')).join(' '),coords,min,max}
}
export function linkNames(rows,articles){
 const keys=new Map()
 for(const x of rows){
  const corp=x.name?.replace(/\s+(?:Ltd\.?|Limited)$/i,'').toUpperCase()
  if(corp?.length>5)keys.set(corp,x.sym)
  if((x.sym.length>=4||['TCS','HUL','ITC','SBI','HCL','L&T','M&M','JPL','HAL'].includes(x.sym))&&!['INDIA','GOLD','SILVER','POWER','BANK','NIFTY','CASH','IDEA','TIME','HOME','RATE','FACT','FINE','MARKET','FORCE','FIRST','RAIN','GREEN','CHEMICAL','OIL','LIFE','WIND','TRENT','MORE','NEWS','SIGNAL','ACTIVE','EASY','CREDIT'].includes(x.sym))keys.set(x.sym,x.sym)
 }
 const re=new RegExp('\\b(?:'+[...keys.keys()].sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\b','g')
 return articles.map(x=>{
  const names=(x.title.toUpperCase().match(re)||[]).map(k=>keys.get(k)).filter(Boolean)
  return {...x,syms:[...new Set([...x.syms,...names])],category:names.length?'Companies':x.category}
 })
}
import {codes} from './feed.mjs'
export function family(group){
 const daily=group.engines.some(e=>codes.includes(e.id)),weekly=group.engines.some(e=>!codes.includes(e.id))
 return daily&&weekly?'Both':daily?'Daily':'Weekly'
}
export function blendMatches(groups,rows,origin,keys){
 const by=new Map(rows.map(x=>[x.sym,x]))
 return groups.filter(o=>{
 if(!by.has(o.sym)||origin!=='All'&&origin!==family(o))return false
 return keys.every(k=>filters[k]?.[1](by.get(o.sym),[o]))
 })
}

// A portfolio is comparable only if every lot has a mark on the same basis.
// Use the actual previous price for a day's rupees, never a rounded percent.
export function walletValue(lots,prices,session=false) {
 const a=holdings(lots,prices)
 const current=a.list.filter(p=>p.mark!=null&&p.x?.ts)
 const full=a.n>0&&a.n===a.list.length&&(!session||current.length===a.list.length)
 const sum=key=>a.list.reduce((n,p)=>n+Math.round(p[key]*100),0)/100
 const cost=full?sum('cost'):null,value=full?sum('mark'):null
 const delta=full&&session&&current.every(p=>Number.isFinite(p.x.prev)&&p.x.prev>0)?
  current.reduce((n,p)=>n+Math.round(p.qty*(p.x.price-p.x.prev)*100),0)/100:null
 return {...a,full,cost,value,profit:full?Math.round((value-cost)*100)/100:null,percent:cost>0?(value/cost-1)*100:null,delta,
  current:current.length,oldest:current.length?Math.min(...current.map(p=>p.x.ts)):null}
}
