import {publication} from './editions.mjs'
import {models,setup} from './dist/quant.mjs'
import {parseFeed,parseDate} from './rss.mjs'
import {instruments,validTick,overlay,clock} from './dist/session.mjs'
import {sources,normal,loadRaw,sectors,breadth} from './dist/feed.mjs'
import {onTopic,noisy} from './topics.mjs'
import {relayStream} from '../../worker/stream-relay.mjs'
import {relayNse} from '../../worker/nse.mjs'

const pending=new Map()
function json(obj,ttl=0,status=200){return Response.json(obj,{status,headers:{'cache-control':ttl?'public, max-age='+ttl:'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'"}})}
async function cache(key,task,buffered=false){
 const req=new Request('https://radar.askakshay.com/cache/v1/'+key)
 let hit=await caches.default.match(req)
 if(hit)return hit
 if(!pending.has(key))pending.set(key,task().then(async r=>{
  if(r.ok)await caches.default.put(req,r.clone()).catch(()=>{})
  // Concurrent tape and session requests must not share a Worker's body stream.
  if(buffered)return {body:await r.text(),headers:[...r.headers],status:r.status}
  return r
 }).finally(()=>pending.delete(key)))
 const result=await pending.get(key)
 return buffered?new Response(result.body,{headers:result.headers,status:result.status}):result.clone()
}
function priceCache(kind,load){
 const {day,active,phase}=clock()
 return cache('price-v4/'+kind+'/'+day+'/'+phase,()=>load(active),true)
}
// Feeds carry an ETag (20 Dec 2026): the app re-checks every feed every three minutes, and a feed
// that has not changed now answers 304 with no body instead of sending the whole file again.
function feed(k){
 return cache('feed-paper-v2/'+k,async()=>{
  let raw=await loadRaw(k)
  if(['news','wire'].includes(k)&&Array.isArray(raw))raw=raw.filter(x=>!noisy(x))
  const body=JSON.stringify(raw)
  const tag='"'+[...new Uint8Array(await crypto.subtle.digest('SHA-1',new TextEncoder().encode(body)))].slice(0,12).map(b=>b.toString(16).padStart(2,'0')).join('')+'"'
  return new Response(body,{headers:{'content-type':'application/json','cache-control':'public, max-age='+(['news','wire'].includes(k)?90:180),etag:tag,'x-content-type-options':'nosniff','content-security-policy':"default-src 'none'"}})
 })
}
const bare=t=>(t||'').replace(/^W\//,'')
// The model selects an editorial contrast from grounded statements only.

function candidates(s,b,intraday=false){
 const rows=s.rows.filter(x=>Number.isFinite(x.r1d)).sort((x,y)=>x.r1d-y.r1d)
 const a=breadth(rows),decline=a.down>a.up,n=rows.length
 if(!n)return []
 const median=(rows[(n-1)>>1].r1d+rows[n>>1].r1d)/2
 const show=v=>(v>0?'+':'')+v.toFixed(2)+'%'
 const count=check=>rows.filter(check).length
 const list=[
 `${count(x=>x.r1d<=-2)} shares lost at least 2% and ${count(x=>x.r1d>=2)} gained at least 2%.`,
 `The median daily move across ${n} priced companies was ${show(median)}.`,
 `The widest moves ranged from ${rows[0].sym} at ${show(rows[0].r1d)} to ${rows.at(-1).sym} at ${show(rows.at(-1).r1d)}.`
 ]
 if(!intraday){
 list.push(`${a.up} shares rose, ${a.down} fell and ${a.flat} were flat.`)
 const sec=sectors(rows)
 if(sec.length>=2)list.push(`${sec[0].name} had the strongest median move at ${show(sec[0].median)} and ${sec.at(-1).name} the weakest at ${show(sec.at(-1).median)}.`)
 const heavy=rows.filter(x=>x.vol_spike>=2)
 if(heavy.length)list.push(`Among ${heavy.length} names with at least twice their 20-day volume reference, ${heavy.filter(x=>x.r1d>.05).length} advanced and ${heavy.filter(x=>x.r1d<-.05).length} declined.`)
 const wide=rows.filter(x=>x.atr_pct>0&&Math.abs(x.r1d)>=x.atr_pct)
 if(wide.length)list.push(`${wide.length} stocks moved at least one average true range, including ${wide.filter(x=>x.r1d<0).length} to the downside.`)
 const recover=count(x=>x.r1m<0&&x.r1d>=2)
 if(recover)list.push(`${recover} stocks gained at least 2% despite remaining down over the past month.`)
 }
 if(s.date===b.nifty_date&&b.history?.length>1&&b.history.at(-2).nifty>0){
 const d=(b.nifty/b.history.at(-2).nifty-1)*100
 if(a.down!==a.up)list.unshift(`The Nifty moved ${show(d)} while ${decline?'decliners':'advancers'} led by ${Math.abs(a.up-a.down)} stocks.`)
 }
 return list
}
async function synopsis(env,intraday=false){
 if(intraday)return cache('session-issue/'+Math.floor(Date.now()/300000),async()=>{
 const [s,q]=await Promise.all([(await feed('screen')).json(),(await quotes(env)).json()])
 const {trades,newest,c}=overlay(s,q)
 if(trades.length<Math.min(50,s.rows.length)||!sectors(trades).length)return json({source:'insufficient',text:null},20)
 const n=q.tape.NIFTY
 const b=n&&n[2]>=newest-1800&&Math.abs(n[2]-newest)<1800?{nifty:n[0],history:[{nifty:n[1]},{}],nifty_date:c.session}:{}
 const lines=candidates({date:c.session,rows:trades},b,true)
 return rank(env,lines,c.session,newest)
 })
 const [s,b]=await Promise.all(['screen','bar'].map(async k=>(await feed(k)).json()))
 const statements=candidates(s,b)
 return cache('close-note/'+s.date+'-'+breadth(s.rows).up+'-'+b.nifty_date,async()=>(await write(env,statements,s.date))||rank(env,statements,s.date))
}
// The close note (20 Dec 2026, step 3 of the owner's plan): a model writes two or three plain sentences from the
// same dated statements the ranker uses, and the note is published only if it passes a check. Every number in it must
// appear in the statements, it may not name a cause the statements do not give, and it may not advise. A note that
// fails is dropped and the ranked statements stand, so nothing unchecked reaches the page.
const WRITER='@cf/meta/llama-3.3-70b-instruct-fp8-fast'
const numbers=t=>(t.match(/\d[\d,]*(?:\.\d+)?/g)||[]).map(x=>x.replace(/,/g,'').replace(/\.0+$/,'').replace(/(\.\d*?)0+$/,'$1'))
const ADVICE=/\b(buy|sell|should|recommend|target|expect|will|likely|because of|due to|investors|traders|news|rbi|fed|budget|earnings|policy|outlook)\b/gi
// Words that grade a figure (cheap, risky, strong) are the model's opinion, not the facts' comparison: a note that uses one is dropped.
const JUDGE=/\b(relatively|moderate(ly)?|cheap|expensive|overbought|oversold|attractive|undervalued|overvalued|safe|risky|strong(ly)?|weak|solid|healthy|concern(ing)?|impressive|poor|good|bad)\b|\brisks? (is|are|was|were) (low|high|lower|higher)\b|\b(lower|higher|low|high) risks?\b/i
export function checkNote(text,facts,max=520){
 if(typeof text!=='string')return 'empty'
 const t=text.trim().replace(/\s+/g,' ')
 if(t.length<60||t.length>max)return 'length'
 const said=facts.join(' ').toLowerCase()
 if((t.match(ADVICE)||[]).some(w=>!said.includes(w.toLowerCase())))return 'words'
 if(JUDGE.test(t))return 'judgement'
 const known=new Set(numbers(facts.join(' ')))
 const stray=numbers(t).filter(n=>!known.has(n))
 return stray.length?'number:'+stray[0]:''
}
async function write(env,facts,date){
 if(!env.AI||facts.length<3)return null
 try{
  const out=await env.AI.run(WRITER,{max_tokens:180,temperature:0.2,messages:[
   {role:'system',content:'You explain how the Indian stock market closed, for a reader who is not an expert. Write two or three short plain sentences. Use only the facts given, and copy every number exactly as written there. Do not give causes, news, forecasts or advice, and do not mention dates.'},
   {role:'user',content:'Facts for the close:\n- '+facts.join('\n- ')}]})
  const text=String(out?.response??'').trim().replace(/\s+/g,' ')
  const why=checkNote(text,facts)
  const usage=out?.usage?{in:out.usage.prompt_tokens,out:out.usage.completion_tokens}:undefined
  if(why){console.log('close note dropped',why);return null}
  return json({date,source:'workers-ai',model:WRITER.split('/').pop(),kind:'written',text,usage},21600)
 }catch(err){console.log('close note failed',String(err?.message||'').slice(0,80));return null}
}
async function rank(env,statements,date,asOf){
 let why='missing-ranks'
 try{
 const out=await env.AI.run('@cf/baai/bge-reranker-base',{
   query:'Which unusual price swings, volume extremes and reversals stand out compared to the wider market? Highlight the size and direction of the moves.',
   contexts:statements.map(text=>({text})),top_k:statements.length
 })
 const scores=out?.response??out?.data??out
 const ids=[...new Set(scores.slice().sort((a,b)=>b.score-a.score).map(o=>Number(o.id??o.index??o.document_id)).filter(id=>Number.isInteger(id)&&id>=0&&id<statements.length))]
 if(ids.length>=2)return json({date,asOf,source:'workers-ai',model:'bge-reranker-base',text:ids.slice(0,2).map(i=>statements[i]).join(' ')},asOf?300:21600)
 }catch(err){why=String(err?.message||'').match(/\b\d{3,6}\b/)?.[0]||'model-unavailable'}
 return json({date,asOf,source:'fallback',reason:why,text:null},asOf?60:900)
}
async function handle(request,env,ctx){
 const {pathname:path}=new URL(request.url)
 if(/^\/(?:markets|news|watch|books|search|settings|learn\/[a-z]+|company\/[A-Z0-9%&-]{1,60}\/alert)\/?$/.test(path)){
 if(!['GET','HEAD'].includes(request.method))return new Response('Read only',{status:405})
 return env.ASSETS.fetch(new Request(new URL('/',request.url),{method:request.method}))
 }
 if(path==='/sitemap.xml'||/^\/(company|scans|books|brief|og)\//.test(path)){
 if(!['GET','HEAD'].includes(request.method))return new Response('Read only',{status:405})
 try{return await publication(request,env,feed,cache,quotes,()=>tripwireBook(env).then(r=>r.json()))}catch(err){console.error('Publication failed',err.message);return new Response('Edition temporarily unavailable',{status:503,headers:{'retry-after':'30'}})}
 }
 if(!path.startsWith('/api/'))return env.ASSETS.fetch(request)
 if(!['GET','HEAD'].includes(request.method))return json({error:'Read only'},0,405)
 if(path==='/api/health')return json({ok:true,app:'radar',sources:Object.keys(sources).length,ai:!!env.AI})
 if(path==='/api/stream')return relayStream(request,env)
 if(path.startsWith('/api/nse/'))return relayNse(request,env)   // NSE delayed layer (worker/nse.mjs), held by Alpha
 if(path==='/api/pnl-live')return livePnl(env)   // live open P&L (worker/pnl-live.js), held by Alpha
 try{
 if(path==='/api/research')return await research(env,new URL(request.url))
 if(path==='/api/tape')return await stream(env)
 if(path==='/api/session')return await quotes(env)
 if(path==='/api/history')return await history(env,new URL(request.url).searchParams.get('s'))
 if(path==='/api/chart'||path==='/api/intraday')return await priceChart(env,path.slice(5),new URL(request.url).searchParams)
 if(path==='/api/position')return await paperPosition(env,new URL(request.url).searchParams.get('s')||'')
 if(path==='/api/headlines')return await headlines(env,ctx)
 if(path==='/api/book')return await tripwireBook(env)
 if(path==='/api/pnl')return await booksPnl(env)
 if(path==='/api/synopsis')return await synopsis(env,new URL(request.url).searchParams.get('mode')==='session')
 let field=path.match(/^\/api\/feed\/([a-z]+)$/)?.[1]
 if(field&&Object.hasOwn(sources,field)){
  const r=await feed(field),tag=r.headers.get('etag'),asked=request.headers.get('if-none-match')
  if(tag&&asked&&asked.split(',').map(x=>bare(x.trim())).includes(bare(tag)))return new Response(null,{status:304,headers:{etag:tag,'cache-control':r.headers.get('cache-control')}})
  return r
 }
 return json({error:'Missing route'},0,404)
 }catch{return json({error:'Feed temporarily unavailable'},0,503)}
}

export {candidates}; export default {fetch:handle}

const symbol=/^[A-Z0-9&-]{1,20}$/
async function call(env,svc,path,timeout=13500){
 const req=new Request(`https://${svc.toLowerCase()}.askakshay.com/api/${path}`,{signal:AbortSignal.timeout(timeout)})
 const r=await env[svc].fetch(req)
 if(!r.ok)throw Error('upstream')
 return r.json()
}
const settled=ps=>Promise.all(ps.map(p=>p.catch(()=>null)))

const core=['RELIANCE','HDFCBANK','ICICIBANK','INFY','BHARTIARTL','TCS','LT','SBIN','ITC','TITAN','AXISBANK','BAJFINANCE','HINDUNILVR','KOTAKBANK','HCLTECH','SUNPHARMA','MARUTI','NTPC','ADANIPORTS','JPL','M&M','JSWSTEEL','POWERGRID','HAL','BEL','ADANIENT','ONGC','TATASTEEL','ULTRACEMCO','BAJAJFINSV','WIPRO','INDUSINDBK','COALINDIA','HINDALCO','ASIANPAINT','NESTLEIND','TATACONSUM','TECHM','CIPLA','TRENT']
// Complete the current large-cap heatmap within Tripwire's 60-symbol budget.
core.push('LICI','ETERNAL','ADANIPOWER','DIVISLAB','BAJAJ-AUTO','EICHERMOT','DMART','HINDZINC','INDIGO','GRASIM','SHRIRAMFIN','DLF','TORNTPHARM','ADANIGREEN','SBILIFE','MOTHERSON','SOLARINDS')
async function stream(env){
 return priceCache('tape',async market=>{
 const path='tick?i=1&m=1&compact=1'+(market?'&s='+encodeURIComponent(core.join(',')):'')
 const [t,m]=await settled([call(env,'ALPHA','ticker',6500),call(env,'TRIPWIRE',path,6500)])
 const now=Date.now(),quotes={},tape={},lines={}
 for(const sym of core){
 const x=m?.quotes?.[sym],q=[x?.px,x?.prev,x?.pt]
 if(validTick(q,now))quotes[sym]=q
 }
 for(const key in instruments){
 const stock=t?.quotes?.[key],spark=m?.pulse?.[key==='INDIAVIX'?'VIX':key]||m?.macro?.[key]
 const latest=[[stock?.price,stock?.prevClose,stock?.ts],[spark?.px,spark?.prev,spark?.pt]].filter(q=>validTick(q,now)).sort((a,b)=>b[2]-a[2])[0]
 if(!latest)continue
 tape[key]=latest
 if(spark?.t&&Math.abs(spark.pt-latest[2])<1800)lines[key]=series(spark).slice(-310)
 }
 if(!Object.keys(tape).length)throw Error()
 const reference={}
 // Keep reference data separate so it can never be presented as a tick.
 if(!tape.MYRINR)try{
 const ref=await cache('ref-myr-v2',async()=>{
 const data=await call(env,'ALPHA','market-ticker',1500)
 const r=data?.quotes?.find(q=>q.id==='myrinr'&&q.source==='ECB')
 const age=now-Date.parse(r?.asOf)
 if(!Number.isFinite(r?.value)||r.value<=0||!(age>=0&&age<8*86400000))throw Error('No dated reference')
 return json({day:r.asOf,value:r.value},1800)
 })
 reference.MYRINR=await ref.json()
 }catch{}
 return json({quotes,tape,lines,reference,checked:now},market?3:6)
 })
}
function quotes(env){
 return priceCache('session',async market=>{
 const [a,b,fast]=await settled([call(env,'ALPHA','live?part=0',9700),call(env,'ALPHA','live?part=1',9700),stream(env).then(r=>r.json())])
 const now=Date.now(),quotes={}
 for(const part of [a,b,fast])for(const [sym,q] of Object.entries(part?.quotes||{})){
 if(symbol.test(sym)&&validTick(q,now)&&(!quotes[sym]||quotes[sym][2]<=q[2]))quotes[sym]=q
 }
 const count=Object.keys(quotes).length
 if(!count&&!fast)throw Error()
 return json({count,quotes,reference:fast?.reference||{},tape:fast?.tape||{},lines:fast?.lines||{},checked:now,parts:[a?.count||0,b?.count||0]},market?3:45)
 })
}

function series(z){
 if(!Array.isArray(z?.t)||!Array.isArray(z?.c))return []
 const now=Date.now()/1000
 return z.t.map((t,i)=>[t,z.c[i]]).filter(([t,v])=>Number.isFinite(t)&&t>1e9&&t<=now&&Number.isFinite(v)&&v>0)
}
function history(env,s){
 if(!symbol.test(s||''))return json({error:'Invalid symbol'},0,400)
 return cache('series-v3/'+s,async()=>{
 const [a,b,c]=await settled(['bars','intraday','chart'].map(p=>call(env,'TRIPWIRE',p+'?s='+encodeURIComponent(s))))
 const z=a?.bars?.[s],day=series(b?.quotes?.[s]),recent=series(z)
 // 21 Dec 2026: /api/bars holds about six months, so 1Y and 5Y said "insufficient history" for every company. The older
 // closes come from Tripwire's full daily chart, kept to five years and a margin; the recent bars stay as they were.
 const long=series(c),first=recent[0]?.[0]??Infinity,last=(recent.at(-1)??long.at(-1))?.[0]??0
 const daily=[...long.filter(([t])=>t<first-43200&&t>=last-(5*365+45)*86400),...recent]
 if(!daily.length&&!day.length)throw Error()
 // Without the long series (a slow first fetch) the answer is kept 20 s, not 2 min, so the next open has five years.
 return json({symbol:s,day,daily,forming:!!z?.forming},long.length?120:20)
 })
}
// The chart's own feeds, as Tripwire serves them: the packed daily history (two years, or everything since listing) for a
// company or a ^INSTRUMENT, and one session's line. Kept at the edge as long as Tripwire says.
async function priceChart(env,kind,q){
 const s=q.get('s')||'',span=q.get('span')
 if(!symbol.test(s)&&!(kind==='chart'&&s[0]==='^'&&Object.hasOwn(instruments,s.slice(1))))return json({error:'Invalid symbol'},0,400)
 if(kind==='chart'&&span!=='2y'&&span!=='max')return json({error:'Invalid span'},0,400)
 return cache('price-chart-v1/'+(kind==='chart'?span:'day')+'/'+encodeURIComponent(s),async()=>{
 const body=await call(env,'TRIPWIRE',kind+'?s='+encodeURIComponent(s)+(kind==='chart'?'&span='+span:''),20000)
 if(!body?.ok)throw Error('upstream')
 return json(body,kind==='chart'?300:45)
 },true)
}
// What the two paper books did with one share, for the summary under its chart. Alpha joins the books. Radar does not publish
// trading levels, so only what already happened leaves here: the trigger, the fills, the exit and the result. The planned stop
// and targets stay on the book's own page, which every card links to.
const dayWords=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
export function positionView(p){
 const {id,book,rule,state,signal,signalPx,entry,exit,mark,qty,put,held,result,why,note,href,enterOn,entryRule}=p,half=p.targets?.length>1&&p.targets[0].hit?p.targets[0]:null
 const out={id,book,rule,state,signal,signalPx,entry,exit,mark,qty,put,held,result,why,note,href,enterOn,entryRule}   // the session a waiting pick is bought at is a date, not a level (31 Dec 2026)
 if(state==='closed'&&half)out.targets=p.targets.filter(t=>t.hit)
 if(state==='open')out.stopNote=(half?'Half was sold at the first target on '+dayWords(half.hit)+' at ₹'+half.px.toLocaleString('en-IN',{minimumFractionDigits:2})+'. ':'')+'The planned stop and target are in the full record, linked below'
 return out
}
async function paperPosition(env,s){
 if(!symbol.test(s))return json({error:'Invalid symbol'},0,400)
 return cache('position-v1/'+encodeURIComponent(s),async()=>{
 const body=await call(env,'ALPHA','position?s='+encodeURIComponent(s),9000)
 if(!body?.ok||!Array.isArray(body.positions))throw Error('upstream')
 return json({ok:true,sym:s,positions:body.positions.map(positionView),missing:Array.isArray(body.missing)?body.missing:[]},body.missing?.length?20:120)
 },true)
}
const channels=[
 ['https://news.google.com/rss/search?q=Nifty+OR+Sensex+OR+%22NSE%22+when:1d&hl=en-IN&gl=IN&ceid=IN:en',''],
 ['https://www.bing.com/news/search?q=Nifty%20Sensex%20market&format=rss&setmkt=en-IN',''],
 ['https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms','The Economic Times'],
 ['https://rbi.org.in/pressreleases_rss.xml','Reserve Bank of India'],
 ['https://www.sebi.gov.in/sebirss.xml','SEBI']
]
async function business([url,publisher]){
 const res=await fetch(url,{signal:AbortSignal.timeout(6800)})
 if(!res.ok)throw Error()
 const items=[]
 for(const row of parseFeed(await res.text())){
 const t=parseDate(row.dateText,publisher?'Asia/Kolkata':'UTC')?.sec*1000
 if(!t||t>Date.now()||Date.now()-t>3*86400000||!/^https:\/\//.test(row.link))continue
 items.push({title:row.title,source:publisher||row.publisher,link:row.link,published:new Date(t).toISOString()})
 }
 return normal('news',items)
}

// News freshness (28 Dec 2026). Building the list waits on seven outside feeds, which took several seconds when the 55-second
// copy had expired, so News showed the stored feed (hours old) until it finished. The last list is now kept for six hours and
// served at once while a fresh one builds in the background. The same story from two hosts (www.rbi.org.in and rbi.org.in)
// counts once, so duplicates no longer take places in the hundred.
const lastHeadlines=new Request('https://radar.askakshay.com/cache/v1/headlines-last')
export const titleKey=t=>(t||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,80)
export function freshList(all){
 const seen=new Set()
 return all.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).filter(x=>{const k=titleKey(x.title);if(seen.has(k))return false;seen.add(k);return true}).slice(0,100)
}
async function headlines(env,ctx){
 const hit=await caches.default.match(new Request('https://radar.askakshay.com/cache/v1/headlines-v5'))
 if(hit)return hit
 const build=cache('headlines-v5',async()=>{
 const all=(await settled([...channels.map(business),call(env,'TRIPWIRE','news/catchup').then(v=>normal('wire',v)),call(env,'TRIPWIRE','news').then(v=>normal('wire',v))])).filter(Boolean).flat().filter(onTopic)
 if(!all.length)throw Error()
 const list=freshList(all)
 await caches.default.put(lastHeadlines,json(list,21600)).catch(()=>{})
 return json(list,55)
 })
 const last=ctx&&await caches.default.match(lastHeadlines)
 if(!last)return build
 ctx.waitUntil(build.catch(()=>{}))
 return new Response(last.body,{headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'"}})
}

import {questions,evidence} from './dist/research.mjs'
async function research(env,url){
 const sym=url.searchParams.get('s'),topic=url.searchParams.get('q')
 if(!sym||!symbol.test(sym)||(!Object.hasOwn(questions,topic)&&!Object.hasOwn(models,topic)))return json({error:'Unsupported query'},0,400)
 const screen=await (await feed('screen')).json()
 const x=screen.rows.find(x=>x.sym===sym)
 if(!x)return json({error:'No coverage'},0,404)
 return cache('research/6/'+screen.date+'/'+sym+'/'+topic,async()=>{
 const facts=evidence(x,screen.rows)
 if(Object.hasOwn(models,topic)){
 const scan=setup(x,topic)
 if(!scan)return json({error:'No match in this close'},0,404)
 facts.unshift(scan.risk)
 facts.push('Volume was '+x.vol_spike.toFixed(2)+'× the 20-day reference. Average true range was '+x.atr_pct.toFixed(2)+'% of price.',
 'The close was '+(100*(x.price/x.sma20-1)).toFixed(2)+'% relative to its 20-day average. The MACD histogram was '+x.macd_h.toFixed(2)+'.')
 }
 // Risk answers stay ranked facts: in tests the model turned peer comparisons into risk levels the facts do not state.
 if(facts.length>=3&&env.AI&&topic!=='risk')try{
  // Step 3 (20 Dec 2026): the research card's answer is written in plain words from the same facts, checked like the close note.
  const ask=models[topic]?.query??questions[topic]
  const out=await env.AI.run(WRITER,{max_tokens:150,temperature:0.2,messages:[
   {role:'system',content:'You answer a question about one Indian listed company for a reader who is not an expert. Write two or three short plain sentences, under 380 characters in all. Use only the facts given, and copy every number exactly as written there. Do not give causes, news, forecasts or advice, do not mention dates, and do not grade anything as high, low, good, bad, cheap or risky: say only how each figure compares with the peer median, as the facts do.'},
   {role:'user',content:'Question: '+ask+'\nCompany: '+x.sym+(x.name?' ('+x.name+')':'')+'\nFacts:\n- '+facts.join('\n- ')}]})
  const text=String(out?.response??'').trim().replace(/\s+/g,' ')
  const why=checkNote(text,[...facts,x.sym,x.name||''],400)
  if(!why)return json({source:'workers-ai',kind:'written',date:screen.date,lines:[text]},3600)
  console.log('research note dropped',why)
 }catch(err){console.log('research note failed',String(err?.message||'').slice(0,80))}
 if(facts.length>=2)try{
 const result=await env.AI.run('@cf/baai/bge-reranker-base',{query:models[topic]?.query??questions[topic],contexts:facts.map(text=>({text})),top_k:facts.length})
 const ranks=result?.response??result?.data??result
 const selected=[...new Set(ranks.sort((a,b)=>b.score-a.score).map(r=>facts[r.id??r.index??r.document_id]).filter(Boolean))].slice(0,3)
 if(selected.length>=2)return json({source:'workers-ai',date:screen.date,lines:selected},3600)
 }catch{}
 return json({source:'metrics',date:screen.date,lines:facts},90)
 })
}

// Tripwire's own paper-book headline (21 Dec 2026). Books used to show the sum of every research observation
// (+139.49 R on 18 Dec) as Tripwire's result; the book itself stood at +24.66 R over 47 closes. Read from the
// figure Tripwire publishes, never recomputed here; when it cannot be read the app says what it shows instead.
// Both paper books' smart P&L summaries (24 Dec 2026), as Alpha's /api/pnl reads them from each book's own /data/pnl.json. Read
// through the Alpha binding so Radar and Alpha show the same figures; nothing is recomputed here, and a book Alpha could not read
// stays missing. Only the fields the card shows pass through.
// Live open P&L (28 Dec 2026): Alpha's /api/pnl-live, as the review copy's alpha-preview or the live Alpha answers it. Passed through.
async function livePnl(env){
 const alpha=env.STREAM_UPSTREAM||env.ALPHA
 try{const r=await alpha.fetch(new Request('https://alpha.askakshay.com/api/pnl-live',{headers:{accept:'application/json'},signal:AbortSignal.timeout(12000)}));if(!r.ok)throw Error('upstream');return new Response(await r.text(),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=15','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'"}})}
 catch{return json({schema:'pnl-live/1',books:[],missing:['lockedfree','tripwire'],error:'Live P&L is unavailable'},0)}
}
function booksPnl(env){
 return cache('books-pnl-v1/'+Math.floor(Date.now()/300000),async()=>{
  const r=await env.ALPHA.fetch(new Request('https://alpha.askakshay.com/api/pnl',{signal:AbortSignal.timeout(9000)}))
  if(!r.ok)throw Error('upstream')
  const j=await r.json()
  if(j?.schema!=='pnl-books/1'||!Array.isArray(j.books))throw Error('shape')
  const n=x=>x===null||Number.isFinite(x),pick=b=>({site:String(b.site),name:String(b.name).slice(0,40),href:/^https:\/\/(lockedfree|tripwire)\.askakshay\.com\//.test(b.href||'')?b.href:null,asOf:b.asOf,total:b.total,share:b.share??null,capital:b.capital??null,r:b.r??null,open:b.open,booked:b.booked,day:b.day&&Number.isFinite(b.day.value)?{value:b.day.value,label:String(b.day.label||'').slice(0,120)}:null,fromPeak:b.fromPeak??null,drawdown:b.drawdown??null,hit:b.hit?{text:String(b.hit.text).slice(0,40),note:String(b.hit.note||'').slice(0,120)}:null,up:b.up??null,down:b.down??null,read:String(b.read).slice(0,600),reconciles:b.reconciles===true,mismatch:b.mismatch?String(b.mismatch).slice(0,400):null,curve:Array.isArray(b.curve)?b.curve.slice(-60):[],curveKind:b.curveKind??null})
  const books=j.books.filter(b=>b?.schema==='pnl-brief/1'&&/^\d{4}-\d{2}-\d{2}$/.test(b.asOf||'')&&n(b.total)&&n(b.open?.value)&&n(b.booked?.value)&&typeof b.read==='string'&&typeof b.reconciles==='boolean').map(pick)
  return json({books,missing:Array.isArray(j.missing)?j.missing.map(String):[]},300)
 })
}
function tripwireBook(env){
 return cache('tripwire-book-v1/'+Math.floor(Date.now()/600000),async()=>{
  const r=await env.TRIPWIRE.fetch(new Request('https://tripwire.askakshay.com/data/book.json',{signal:AbortSignal.timeout(8000)}))
  if(!r.ok)throw Error('upstream')
  const b=await r.json()
  if(b?.schema!=='tripwire-book/1'||!Number.isFinite(b.closedR)||!Number.isInteger(b.closes)||!Number.isInteger(b.open)||!/^\d{4}-\d{2}-\d{2}$/.test(b.asOf||''))throw Error('shape')
  return json({asOf:b.asOf,closedR:b.closedR,closes:b.closes,open:b.open,winRate:Number.isFinite(b.winRate)?b.winRate:null,basis:String(b.basis||'').slice(0,200)},600)
 })
}
