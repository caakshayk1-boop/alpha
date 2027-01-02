
import {parsePath,pathFor,pastBrief,host,scans} from './dist/paths.mjs'
import {breadth} from './dist/feed.mjs'
import {models,measures,setup} from './dist/quant.mjs'
import {clock,overlay} from './dist/session.mjs'
import {printCard} from './press.mjs'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=n=>Number.isFinite(n)?n.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}):'N/A'
const change=n=>Number.isFinite(n)?(n>0?'+':'')+num(n)+'%':'N/A'
const notes=n=>n<0?3:n>0?2:1
export function describe(route,data){
 const {k,v}=route,{screen,bar}=data
 const day=screen?.date
 if(k==='stock'){
 const x=screen.rows.find(r=>r.sym===v)
 if(!x)return null
 const figure=(Number.isFinite(x.price)?'₹'+num(x.price):'N/A')+'   '+change(x.r1d)
 return {day,label:'NSE / Company',heading:v,sub:`1M  ${change(x.r1m)}    /    1Y  ${change(x.r1y)}`,figure,tone:notes(x.r1d),title:`${x.name} (${v})`,desc:`${day} close · ${figure}. ${x.sector||'NSE'} · One month ${change(x.r1m)}, one year ${change(x.r1y)}. See price history and company research.`}
 }
 if(k==='quant'){
 const m=models[v];let count=0,total=0
 for(const x of screen.rows){const a=measures(x);if(!a)continue;total++;if(setup(x,v,a))count++}
 return {day,label:'Rule scan / NSE',heading:m.name,sub:m.short,figure:`${count} / ${total} eligible`,title:m.name+' · '+m.short,desc:`${day} close · ${count} matches across ${total} eligible shares. ${m.description} ${m.rule}`}
 }
 if(k==='book'){
 const weekly=v==='w',rec=weekly?data.weekly.days.at(-1):data.book.at(-1)
 const tb=!weekly&&data.tbook
 if(tb){
  const figure=(tb.closedR>0?'+':tb.closedR<0?'-':'')+num(Math.abs(tb.closedR))+' R'
  return {day:tb.asOf,label:'Paper record / Daily',heading:'Tripwire',sub:`${tb.closes} closed  /  ${tb.open} open`,figure,tone:notes(tb.closedR),title:'Tripwire · Paper record',desc:`${tb.asOf} · Tripwire's closed paper book: ${figure} over ${tb.closes} closes, in units of initial risk after modelled costs. ${tb.open} positions open, not in the total. Paper. Not a recommendation.`}
 }
 const name=weekly?'Rulebook':'Tripwire',n=weekly?rec.equity:rec.closedR+rec.openR
 const date=weekly?rec.date:rec.day,opened=weekly?rec.open_n:rec.open
 const figure=(n>0?'+':n<0?'-':'')+(weekly?'₹':'')+num(Math.abs(n))+(weekly?'':' R')
 return {day:date,label:weekly?'Paper record / Weekly':'Research observations / Daily',heading:name,sub:`${opened} open positions`,figure,tone:notes(n),title:name+(weekly?' · Paper record':' · Research observations'),desc:weekly?`${date} · ${opened} open paper positions. Cumulative paper result ${figure}. Paper. Not a recommendation.`:`${date} · Every Tripwire research observation, open and closed, before costs: ${figure}. This is not Tripwire's paper book; its record is at tripwire.askakshay.com/record/. Paper. Not a recommendation.`}
 }
 if(k!=='brief')return null
 if(day===v){
 const b=breadth(screen.rows)
 if(screen.intraday)return {day,label:'Delayed / NSE',heading:'Breadth',sub:b.flat+' flat   /   '+b.n+' priced',figure:b.up+' up   '+b.down+' down',tone:1,title:'Session brief · '+day,desc:b.up+' advanced, '+b.down+' declined and '+b.flat+' were flat across delayed quotes on '+day+'.'}
 return {day,label:'Market brief / NSE',heading:'Breadth',sub:`${b.flat} flat   /   ${b.n} priced`,figure:`${b.up} up   ${b.down} down`,tone:1,title:'Market brief · '+day,desc:`${b.up} advanced, ${b.down} declined and ${b.flat} were flat among ${b.n} shares on ${day}.`+(bar?.nifty_date===day?' Nifty 50 closed at '+num(bar.nifty)+'.':'')}
 }
 const a=pastBrief(bar,v)
 if(!a||!Number.isFinite(a.close))return null
 const figure=num(a.close)+'   '+change(a.change)
 return {day:v,label:'Closing archive / NSE',heading:'Nifty 50',sub:'India VIX   '+num(a.vix),figure,tone:notes(a.change),title:'Market brief · '+v,desc:`${v} · Nifty 50 closed at ${num(a.close)}. India VIX ${num(a.vix)}. ${num(a.above)}% above the 200-day moving average.`,archive:a}
}
export function sitemap(d){
 const paths=new Set(['/',...d.screen.rows.map(x=>pathFor('stock',x.sym)),...Object.keys(scans).map(k=>pathFor('quant',k)),pathFor('brief',d.screen.date),...d.bar.history.filter(x=>Number.isFinite(x.nifty)).map(x=>pathFor('brief',x.nifty_date)),'/books/tripwire','/books/rulebook','/privacy','/support'])
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...paths].map(p=>`<url><loc>${host}${esc(p)}</loc></url>`).join('')+'</urlset>'
}
export function pageHTML(base,path,card,record){
 const title=esc(card.title+' · Radar'),desc=esc(card.desc),url=host+path,png=host+'/og'+(path==='/'?'/today':path)+'.png?day='+card.day
 const tags=`<title>${title}</title><meta name="description" content="${desc}"><link rel="canonical" href="${url}">
 <meta property="og:type" content="article"><meta property="og:site_name" content="Radar"><meta property="og:url" content="${url}">
 <meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:image" content="${png}">
 <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:type" content="image/png"><meta property="og:image:alt" content="${title} · ${esc(card.figure)} · ${card.day}">
 <meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${png}">`+(record?`<meta name="radar-record" content="${esc(JSON.stringify(record))}">`:'')
 return base.replace(/<meta (?:property="og:|name="twitter:)[^>]*>/g,'').replace(/<title>.*?<\/title>|<meta name="description"[^>]*>|<link rel="canonical"[^>]*>/g,'').replace('</head>',()=>tags+'</head>').replace('<section class="skeleton" role="status" aria-label="Loading market data"><i></i><i></i><i></i><i></i></section>',()=>`<article class="editionLoad"><small>${card.day} · RADAR</small><h1>${esc(card.title)}</h1><p>${desc}</p><a href="/">Today on Radar</a></article>`)
}
let pixels
export async function publication(request,env,feed,cache,quotes,tripwireBook=async()=>null){
 const path=new URL(request.url).pathname
 const png=path.startsWith('/og/')&&path.endsWith('.png')
 const target=png?path.slice(3,-4):path
 const today=target==='/today'&&png
 const map=path==='/sitemap.xml'
 const route=parsePath(target)
 const missing=()=>new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>Unavailable · Radar</title><body style="background:#0c1210;color:#f7f3ea;font:18px system-ui;margin:10vw"><h1>Edition unavailable</h1><p>This link is outside the published records.</p><a style="color:#c0f655" href="/">Open today’s Radar</a>',{status:404,headers:{'content-type':'text/html;charset=utf-8','x-robots-tag':'noindex'}})
 if(!map&&!route&&!today)return missing()
 if(route&&route.canonical!==target)return Response.redirect(host+(png?'/og':'')+route.canonical+(png?'.png':''),308)
 const key='print-fx1/'+(map?'map':today?'cover':(png?'png':'html')+route.canonical)
 const response=await cache(key,async()=>{
 const {k,v}=route||{}
 const keys=map||today||k==='brief'?['screen','bar']:k==='book'?[v==='w'?'weekly':'book']:['screen']
 let fallback
 const data={}
 const asset=async path=>{const r=await env.ASSETS.fetch(new Request(host+path));if(!r.ok)throw Error('Asset unavailable');return r}
 await Promise.all(keys.map(async key=>{
 try{data[key]=await (await feed(key)).json()}catch{
 fallback??=asset('/edition.json').then(r=>r.json())
 data[key]=(await fallback)[key]
 }
 }))
 if(k==='book'&&v!=='w')data.tbook=await tripwireBook().catch(()=>null)
 const headers={'cache-control':'public, max-age=120, s-maxage=180','x-content-type-options':'nosniff'}
 if(k==='brief'&&v>data.screen.date&&clock().session===v){
 const live=overlay(data.screen,await (await quotes(env)).json())
 if(live.trades.length)data.screen={date:v,rows:live.trades,intraday:true}
 }
 if(map)return new Response(sitemap(data),{headers:{...headers,'content-type':'application/xml;charset=utf-8'}})
 const card=describe(today?{k:'brief',v:data.screen.date}:route,data)
 if(!card)return missing()
 if(png){
 pixels??=asset('/assets/press.bin').then(r=>r.arrayBuffer()).catch(e=>{pixels=null;throw e})
 return new Response(await printCard(await pixels,card),{headers:{...headers,'content-type':'image/png'}})
 }
 const index=await asset('/')
 const h=new Headers(index.headers)
 for(const name of ['content-length','content-encoding','etag','last-modified','content-range'])h.delete(name)
 Object.entries(headers).forEach(([k,v])=>h.set(k,v))
 const record=card.archive?{archive:card.archive}:k==='stock'?{company:data.screen.rows.find(x=>x.sym===v),day:card.day}:null
 return new Response(pageHTML(await index.text(),target,card,record),{headers:h})
 })
 return request.method==='HEAD'?new Response(null,{status:response.status,headers:response.headers}):response
}
