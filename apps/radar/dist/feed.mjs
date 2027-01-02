import {weeklyEvents,dailyEvents} from './journal.mjs'
// Sources used by the production Alpha, Tripwire and Rulebook apps.
export const sources={
  "book":"alpha/main/apps/tripwire/ledger/book-snapshots.json",
  "screen": "trading-dashboard/main/docs/screen.json",
  "bar": "trading-dashboard/main/docs/barometer.json",
  "flows": "alpha/main/apps/tripwire/ledger/fiidii.json",
  "daily": "alpha/main/apps/tripwire/ledger/ledger.json",
  "weekly": "alpha/main/apps/lockedfree/ledger/ledger.json",
  "wire": "alpha/tripwire-data/news-browser.json",
  "news": "trading-dashboard/main/docs/news.json",
  "gate": "alpha/main/public/signals.json"
};

// Magic Formula was paused on 28 Dec 2026 and Rulebook shows its book as if that screen never ran. Radar read the stored file as written, so
// its Rulebook page said -1.49 lakh while Rulebook, and Radar's own Books tab, said +0.67 lakh. Same rule here (withoutPaused in lockedfree).
const paused=new Set(['magic-formula'])
export function activeWeekly(v){
 const on=x=>!paused.has(x.screen_id),cents=n=>Math.round(n*100)/100
 const own=v.book_days.filter(x=>x.screen_id!=='all'&&on(x))
 const book_days=v.book_days.filter(on).map(d=>{
  if(d.screen_id!=='all')return d
  const same=own.filter(x=>x.date===d.date),sum=k=>cents(same.reduce((n,x)=>n+x[k],0))
  return {date:d.date,screen_id:'all',equity:sum('equity'),committed:sum('committed'),realised:sum('realised'),unrealised:sum('unrealised'),open_n:same.reduce((n,x)=>n+x.open_n,0),benchmark_close:d.benchmark_close}
 })
 return {...v,screens:v.screens.filter(x=>!paused.has(x.id)),runs:v.runs.filter(on),picks:v.picks.filter(on),book_days}
}

const origin='https://raw.githubusercontent.com/caakshayk1-boop/'
export const codes=['ST','MOM','QLT']
export const methods=[
 ['ST','Short-Term','Price trend, a retest of 20-day support and an RSI confirmation. Up to 10 sessions.'],
 ['MOM','Momentum','Twelve-month leaders, excluding the most recent month. The recorded score threshold and filters apply. Up to 20 sessions.'],
 ['QLT','Quality at a fair price','Profitable, inexpensive businesses that also meet a trend floor. Up to 60 sessions.'],
 ['piotroski','Piotroski F-Score','All nine financial health checks must pass, with sufficient liquidity and an uptrend.'],
 ['magic-formula','Magic Formula','Ranks large liquid companies by earnings yield and return on capital. Ten pass the screen.'],
 ['quality-momentum','Quality + Momentum','Strong profitability and growth paired with top-decile momentum. All five checks must pass.'],
 ['conservative-quality','Conservative Quality','Very low debt, three years of 30% or higher returns and profits covered by cash flow.']
]
const pick=(obj,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,obj[k]??null]))
const last=(a,k)=>[...a].sort((a,b)=>String(a[k]).localeCompare(String(b[k]))).at(-1)
const clean=t=>String(t||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim()
function skipLabel(value){
 const t=String(value||'')
 if(/already open|duplicate/i.test(t))return 'Already recorded'
 if(/threshold|score/i.test(t))return 'Outside the score threshold'
 if(/cap|allocation|limit/i.test(t))return 'Capacity limit'
 if(/cooldown/i.test(t))return 'Waiting period'
 if(/stop|risk/i.test(t))return 'Risk filter'
 return 'Excluded by the remaining rules'
}
export function normal(k,v){
 if(k==='book'){if(!v.days?.length)throw Error(k);return v.days.slice(-28)}
 if(k==='screen'){
  if(!v.ok||!v.rows?.length||!v.price_date)throw Error(k)
  return {date:v.price_date,generated:v.generated_at||v.built_at||'',comparison:v.changes?.compared_with,rows:v.rows.filter(x=>x.sym&&x.last_date===v.price_date).map(x=>({...pick(x,'sym name sector ind price r1d r1w r1m r1y mcap_cr roce pe rsi sma200 low52 high52 isin sma20 sma50 atr_pct macd_h vol_spike liquid turnover_cr'),rsiChange:x.delta?.rsi??null}))}
 }
 if(k==='bar'){
  if(!v.today?.nifty_date||!v.history?.length)throw Error(k)
  let h=new Map(v.history.filter(a=>a.nifty_date).map(a=>[a.nifty_date,a]));h.set(v.today.nifty_date,v.today)
  return {...v.today,history:[...h.values()].sort((a,b)=>a.nifty_date.localeCompare(b.nifty_date)).slice(-44).map(a=>pick(a,'nifty_date nifty vix score above_200dma_pct'))}
 }
 if(k==='flows'){if(!v.rows?.length)throw Error(k);return v.rows.slice(-35).map(a=>({date:a.date,fii:a.fii.net,dii:a.dii.net}))}
 if(k==='gate'){if(!v.gate?.date)throw Error(k);return {...v.gate,checks:v.gate.checks.map(c=>{
 if(!c.ok&&/^At least 50%/i.test(c.rule)&&/^50% above$/i.test(c.value))return {...c,value:'Below 50% · source rounded to 50%'}
 return c
 })}}
 if(k==='daily'){
  const d=last(v.days,'asOf')
  const picks=v.picks.filter(p=>codes.includes(p.engine)&&!Object.hasOwn(v.voided||{},p.id))
  const engines=codes.filter(c=>d.engines[c]).map(c=>{
   const names=picks.filter(x=>x.asOf===d.asOf&&x.engine===c).map(x=>({sym:x.sym,score:x.score,state:v.outcomes[x.id]?.status||'Observed'}))
   const skips=(d.funnel?.[c]||[]).filter(x=>x.kind==='not-picked').map(x=>[x.sym,skipLabel(x.detail)])
   return {id:c,date:d.asOf,eligible:d.engines[c].eligible,passed:d.engines[c].passed,selected:d.engines[c].picked,names,skips}
  })
  if(!engines.length)throw Error(k)
  return {date:d.asOf,paperOnly:true,events:dailyEvents(picks,v.outcomes,v.days.map(x=>x.asOf)),engines,history:v.days.slice(-28).map(d=>({date:d.asOf,n:codes.every(c=>Number.isFinite(d.engines[c]?.picked))?codes.reduce((s,c)=>s+d.engines[c].picked,0):null}))}
 }
 if(k==='weekly'){
  v=activeWeekly(v)
  const engines=v.screens.map(s=>{
   const d=last(v.runs.filter(x=>x.screen_id===s.id),'run_date');if(!d)return null
   return {id:s.id,date:d.run_date,eligible:d.judged_n,passed:d.passed.length,selected:d.listed.length,names:d.listed.map(sym=>({sym,state:d.taken.includes(sym)?'New entry':'Listed'})),skips:d.skipped.map(o=>[o.symbol,skipLabel(o.why)])}
  }).filter(Boolean)
  const days=v.book_days.filter(x=>x.screen_id==='all').sort((a,b)=>a.date.localeCompare(b.date)).slice(-60)
  if(!days.length||!engines.length)throw Error(k)
  return {date:days.at(-1).date,paperOnly:true,events:weeklyEvents(v.picks,days.map(x=>x.date)),days,engines,open:v.picks.filter(x=>x.status==='open'&&!x.voided).map(x=>({sym:x.symbol,engine:x.screen_id,entryDay:x.fills[0]?.date}))}
 }
 if(k==='wire'||k==='news'){
  let a=k==='news'?v:v.events
  const all=a.map(x=>({title:clean(x.title||x.headline),source:clean(x.source||x.sourceTitle),date:x.published||x.publishedAt,url:x.link||x.canonicalUrl,syms:x.entities?.map(o=>o.sym).filter(Boolean)||[],topic:x.eventType||''})).filter(x=>x.title&&x.source&&Number.isFinite(Date.parse(x.date))&&/^https:\/\//.test(x.url)).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,100)
  if(!all.length)throw Error(k)
  return all
 }
 throw Error('Invalid feed')
}
export async function loadRaw(k){
 const r=await fetch(origin+sources[k],{signal:AbortSignal.timeout(14000)})
 if(!r.ok)throw Error(k)
 return normal(k,await r.json())
}
// Adapted from alpha/sites/alpha/src/app-hub/rules.ts, using the dated screen only.
export function breadth(rows){
 let up=0,down=0,flat=0
 for(const {r1d:p} of rows){if(!Number.isFinite(p))continue;if(p>.05)up++;else if(p<-.05)down++;else flat++}
 return {up,flat,down,n:up+down+flat}
}
export function sectors(rows,period='r1d'){
 const g=new Map()
 for(const x of rows){if(!x.sector||!Number.isFinite(x[period]))continue
 if(!g.has(x.sector))g.set(x.sector,[]);g.get(x.sector).push(x[period])}
 return [...g].filter(([,a])=>a.length>=5).map(([name,a])=>{a.sort((x,y)=>x-y);let m=a.length>>1;return {name,n:a.length,median:a.length%2?a[m]:(a[m-1]+a[m])/2}}).sort((a,b)=>b.median-a.median)
}
export function matches(engines){
 const groups=new Map()
 for(const e of engines)for(const p of e.names){
 const key=e.date+'|'+p.sym
 if(!groups.has(key))groups.set(key,{sym:p.sym,date:e.date,engines:[]})
 let r=groups.get(key)
 if(!r.engines.some(o=>o.id===e.id))r.engines.push({id:e.id,...p})
 }
 return [...groups.values()].sort((a,b)=>b.date.localeCompare(a.date)||b.engines.length-a.engines.length)
}
export function newsList(d){
 const uniq=new Set()
 return [...d.news,...d.wire].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).filter(x=>{
 const key=x.title.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,62)
 if(uniq.has(key))return false;uniq.add(key);return true}).map(x=>{
 const t=x.title
 let art=/dollar|usd|currenc|rupee|forex|fed\b/i.test(t)?0:/bank|rates?|rbi\b|sebi|govt|treasury|inflation/i.test(t)?1:/crude|\boil\b|\bgas\b|opec|brent|energy (?:prices?|crisis|sector|stocks?|markets?)/i.test(t)?3:2
 return {...x,art,category:x.syms.length||/IPO|earnings|dividend|quarter/i.test(t)?'Companies':art===1?'Policy':art===3?'Energy':art===0?'Currencies':'Markets'}
 })
}
// TextRank on an undirected weighted graph of headline terms. Select diverse stories with links.
export function rankNews(list){
 let a=list.slice(0,60),n=a.length
 if(!n)return []
 let terms=a.map(x=>new Set((x.title.toLowerCase().match(/[a-z]{3,}/g)||[]).filter(t=>!['and','the','this','with','from','about','over','says','that','what','for','are','how','but','who','has','for','after'].includes(t))))
 let w=terms.map((s,i)=>terms.map((t,j)=>i===j?0:[...s].filter(k=>t.has(k)).length/(1+Math.log(1+s.size)+Math.log(1+t.size))))
 let den=w.map(r=>r.reduce((s,x)=>s+x,0)||1),p=w.map(()=>1/n)
 for(let i=0;i<18;i++)p=p.map((_,j)=>.15/n+.85*w.reduce((s,r,k)=>s+p[k]*r[j]/den[k],0))
 let ranked=a.map((x,i)=>[x,p[i]/(1+i*.044)]).sort((a,b)=>b[1]-a[1]),keep=[]
 for(const [x] of ranked)if(!keep.some(o=>o.category===x.category||o.source===x.source))keep.push(x)
 return keep.slice(0,3)
}

