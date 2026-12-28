import {leaders,search,dayChange,reorder,terms,clusters,sections,sectionAt} from './night.mjs'
import {recap,ledgerDate} from './journal.mjs'
import {decks,names,firstCards,ring,uniqueWire,covers,movement,medianOf,alsoReported as also} from './stacks.mjs'

import {clock,overlay,checkTargets,usable,validTick,instruments} from './session.mjs'
import {istClock,holidayName,nextSession,isTradingDay,OPEN_MIN} from './calendar.mjs'
import {family,blendMatches,filters,screenRows,presets,trace,walletValue,linkNames} from './desk.mjs?v=prices10'
import icons from './icons.mjs'
import {breadth,sectors,matches,newsList,rankNews,methods,sources,loadRaw,codes} from './feed.mjs'
import {nextCue,rollDiff,CUE_MS} from './motion.mjs'
import {reconcile,combine,distribution,bin,sessionLine,dailyLine} from './lens.mjs'

const $=s=>document.querySelector(s),app=$('#app'),panel=$('#panel'),finite=Number.isFinite
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ic=(s,size=18)=>`<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[s]||icons.CircleDot}</svg>`
const btn=(a,l,c='',title='')=>`<button class="${c}" data-act="${esc(a)}" ${title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':''}>${l}</button>`
const numberFormats=new Map()
function fmt(n,d=2){
 if(!finite(n))return '—'
 if(!numberFormats.has(d))numberFormats.set(d,new Intl.NumberFormat('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d}))
 return numberFormats.get(d).format(n)
}
const sign=(n,d=2)=>finite(n)?(n>0?'+':n<0?'−':'')+fmt(Math.abs(n),d):'—',ru=n=>finite(n)?'₹'+fmt(n):'—',pnl=n=>finite(n)?(n<0?'−':n>0?'+':'')+ru(Math.abs(n)):'—'
const color=n=>n>0?'pos':n<0?'neg':'',pct=n=>finite(n)?sign(n)+'%':'—',price=n=>`<span class="num ${color(n)}">${pct(n)}</span>`
const val=(a,b)=>`<div class="kv"><span>${a}</span><strong>${b}</strong></div>`
const dayFormats=[false,true].map(year=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:year?'numeric':undefined,timeZone:'Asia/Kolkata'}))
const date=(s,year=false)=>{const ms=+new Date(s);return s&&finite(ms)?dayFormats[year?1:0].format(ms):'—'}
const stamp=s=>date(s)+' · '+timeOf(+new Date(s)/1000)+' IST'
const nav=[['home','Today','LayoutDashboard'],['markets','Markets','ChartNoAxesCombined'],['watch','Watchlist','Bookmark'],['news','News','Newspaper'],['strategies','Books','Layers']]
const method=k=>methods.find(m=>m[0]===k)||[k,k,'See published screen.']
const read=(k,def)=>{try{return JSON.parse(localStorage.getItem('rd:'+k))??def}catch{return def}}
let saved=new Set(read('saved',[])),bookmarks=new Set(read('stories',[])),notes=read('notes',{}),mode=read('motion','calm'),D,stocks,by,bre,all,events,eng,sect,metrics,stories,current,notice,activeVoice=false,focusList=[],page=sectionAt(location.pathname,location.hash),tab='All',group='All',sector='All',period='r1d',sort='Cap',limit=30,needle='',lastFetch='',feedStatus='Published snapshot',syncing=false,ai=null
const production=location.hostname==='radar.askakshay.com'||location.hostname.startsWith('radar-preview.')
const charts=new Map()
let tbook=null,drawnBook=false
function loadBook(){return fetch('/api/book').then(r=>r.ok?r.json():null).then(b=>{if(b&&Number.isFinite(b.closedR)&&Number.isInteger(b.closes)&&Number.isInteger(b.open))tbook=b}).catch(()=>{})}
let startupQuote,pack,view,live=false,closeOnly=false,pendingQuotes=false,quoteError=false,lastPoll='',pendingNews=false,checkingNews=false,delayedDraw=false
let moreNews=read('newsCache',[]),archive=read('archive',{}),alerts=read('alerts',[]),basket=read('compare',[]),lots=read('lots',{})
let scope=read('scope','All'),guards=read('guards',['trend','quality'])
let scanClose=false,scanPrices=new Map(),closeRows=new Map(),closeRanks=new Map()
let heatN='50',heatSector='All',heatPeriod='r1d',side='Above',movers='Gainers',scanName='',scanSector='All',scanLimit=25,rules=[],scanSort='Size'
const reduced=()=>mode==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches
function toast(s){if(panel.open&&$('#feedback'))return feedback(s);clearTimeout(notice);$('#toast').textContent=s;$('#toast').className='show';notice=setTimeout(()=>$('#toast').className='',3100)}
function save(k,v){try{localStorage.setItem('rd:'+k,JSON.stringify(v));return true}catch{toast('Storage unavailable. Changes last for this tab.');return false}}
const paper='<div class="paperMark">Paper research only. Not advice.</div>'
const policy='<p class="policy">Paper records only. Trade levels are withheld for all market conditions.</p>'
function digest(){
 closeRows=new Map(D.screen.rows.map(x=>[x.sym,x]))
 closeRanks=new Map(combine(D.screen.rows).map(o=>[o.x.sym,o]))
 eng=[...D.daily.engines,...D.weekly.engines];all=matches(eng)
 newsDigest()
 let b=D.bar,h=b.history,f=D.flows
 metrics=[['Nifty 50',h.map(x=>x.nifty),b.nifty_date,'Closing level'],['India VIX',h.map(x=>x.vix),b.vix_date,'Volatility index'],['FII net',f.map(x=>x.fii),f.at(-1).date,'Foreign institutions · ₹ crore'],['DII net',f.map(x=>x.dii),f.at(-1).date,'Domestic institutions · ₹ crore'],['Above 200D',h.map(x=>x.above_200dma_pct),b.nifty_date,'Barometer coverage · %']]
 mergeQuotes();basket=basket.filter(s=>by.has(s));buildResearch()
}
function summary(){
 let {up,flat,down,n}=bre,b=D.bar,market=D.screen.date,strong=up>down,same=market===b.nifty_date
 let moves=metrics[0][1],chg=(moves.at(-1)/moves.at(-2)-1)*100
 let title=!same?'At the close,':Math.abs(chg)<.12?'Nifty holds,':chg>0?'Nifty climbs,':'Nifty slips,'
 let sub=strong?'buyers lead.':down>n/2?'sellers lead.':'breadth is split.'
 if(title==='Nifty slips,'&&!strong)sub='sellers lead.'
 const sentence=`${up} stocks advanced and ${down} fell across ${n} tracked companies.`
 const facts=[`${up} of ${n} stocks advanced, ${down} declined and ${flat} were flat.`]
 if(same)facts.push(`Nifty 50 closed at ${fmt(b.nifty)}, ${pct(chg)} from the preceding available close. The market barometer scored ${b.score} out of 100.`)
 if(D.flows.at(-1).date===market)facts.push(`Provisional foreign institutional flows were ${pnl(D.flows.at(-1).fii)} crore. Domestic institutional flows were ${pnl(D.flows.at(-1).dii)} crore.`)
 if(D.daily.date===market)facts.push(`${D.daily.engines.reduce((s,e)=>s+e.selected,0)} daily observations passed the final selection. The weekly screens have their own run dates.`)
 return {title,sub,sentence,facts}
}
function spark(a,large=false,signed=false,ref=null){
 let v=a.filter(finite).slice(large?-100:-40);if(v.length<2)return ''
 let all=finite(ref)?[...v,ref]:v,min=Math.min(...all),max=Math.max(...all),w=large?340:76,h=large?114:32
 let pts=v.map((n,i)=>[i*w/(v.length-1),h-3-(n-min)/(max-min||1)*(h-6)].join(',')).join(' '),y0=h-3-(ref-min)/(max-min||1)*(h-6),c=finite(ref)?color(v.at(-1)-ref):signed?color(v.at(-1)):color(v.at(-1)-v[0])
 return `<svg class="spark ${c}" aria-hidden="true" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polygon fill="currentColor" opacity=".10" points="0,${finite(ref)?y0:h} ${pts} ${w},${finite(ref)?y0:h}"/><polyline fill="none" points="${pts}" stroke="currentColor" stroke-linejoin="round" stroke-width="${large?2:1.6}" vector-effect="non-scaling-stroke"/>${finite(ref)?`<path class="refLine" d="M0 ${y0}H${w}" vector-effect="non-scaling-stroke"/>`:''}</svg>`
}
function metric(i){
 let [name,a,day]=metrics[i],v=a.at(-1),flow=i===2||i===3,diff=flow?v:i===4?v-a.at(-2):(v/a.at(-2)-1)*100
 return btn('metric:'+i,`<div><small>${name}</small><div class="tickval ${flow?color(diff):''}">${flow?(diff<0?'−':'+')+'₹'+fmt(Math.abs(v),2)+' Cr':fmt(v,i===4?1:2)+(i===4?'%':'')} ${flow?'':`<em class="${color(diff)}">${i===4?sign(diff,1)+'pp':pct(diff)}</em>`}</div></div>${spark(a).replace(/spark (neg|pos)/,'spark '+color(diff))}`,'metric',name+' · '+date(day,true))
}
const navlinks=()=>nav.map(([key,name,icon])=>`<a href="${sections[key]}" data-page="${key}" ${page===key?'aria-current="page"':''}>${ic(icon,18)}${name}</a>`).join('')
function shell(){
 const light=document.documentElement.dataset.theme==='light',title=nav.find(x=>x[0]===page)?.[1]||'Today'
 return `<header data-pro-header><div class="wrap top" data-title="${title}"><a class="brand" href="/" data-page="home" aria-label="Radar home"><span class="pro-mark"><svg viewBox="0 0 64 64" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M54 32a22 22 0 1 1-22-22M45 32a13 13 0 1 1-13-13M32 32 47 17"/><circle cx="32" cy="32" r="3" fill="currentColor"/><circle cx="47" cy="17" r="3" fill="currentColor"/></svg></span><span class="proHead"><span class="pro-eyebrow">Radar · Indian markets</span><span class="pro-title" aria-hidden="true">${title}</span><span class="pro-title brandName">Radar</span></span></a><nav>${navlinks()}</nav><div class="right">${btn('search',ic('Search',18)+'<span>Search</span><kbd aria-hidden="true">⌘ K</kbd>','searchbar pro-icon','Search ⌘ K · Companies')}${btn('flipTheme',ic(light?'Moon':'Sun',18),'pro-icon themeFlip',light?'Switch to dark theme':'Switch to light theme')}${btn('tools',ic('Grid2x2',18),'pro-icon','Everything in Radar')}</div></div></header><nav class="dock" data-pro-tabs aria-label="Radar tabs">${navlinks()}</nav>${newStatus()}`
}
const hd=(title,icon,more='')=>`<div class="hd"><h2>${ic(icon,20)}${title}</h2>${more}</div>`
const tabs=(list,key,s)=>`<div class="tabs">${list.map(v=>btn(key+':'+v,v,s===v?'active':'').replace('<button ','<button aria-pressed="'+(s===v)+'" ')).join('')}</div>`
const initials=s=>`<span aria-hidden="true" class="badge" style="--tone:${(s.charCodeAt(0)*113+s.length*63)%335}">${esc(s.slice(0,2))}</span>`
const star=s=>btn('save:'+s,ic('Star',17),'ib star '+(saved.has(s)?'chosen':''),saved.has(s)?'Remove '+s+' from Watchlist':'Add '+s+' to Watchlist')
const symTitle=s=>`<span class="sym">${initials(s)}<span><b>${esc(s)}</b><small>${esc(by.get(s)?.name||'Company')}</small></span></span>`
function signals(filtered=all,short=false){
 let array=filtered.filter(i=>tab==='All'||tab==='Overlap'&&i.engines.length>1||tab==='Daily'&&i.engines.some(e=>codes.includes(e.id))||tab==='Weekly'&&i.engines.some(e=>!codes.includes(e.id)))
 if(!array.length)return empty('No matching selections','An overlap needs the same name in two or more strategies on the same date.')
 return `<div class="sigtable">${D.daily.date===D.weekly.engines[0]?.date?'':'<p class="meta">Daily '+date(D.daily.date)+' · Weekly '+date(D.weekly.engines[0]?.date)+'</p>'}<div class="row labels"><span>Company</span><span>Strategy</span><span>Price</span><span>1D</span><span></span></div>`+array.slice(0,short?6:100).map(o=>{let x=by.get(o.sym),e=o.engines[0],mix=o.engines.length>1
 return `<div class="sig"><button class="row" data-act="stock:${esc(o.sym)}">${symTitle(o.sym)}<span class="strategy"><span class="tag ${mix?'purple':codes.includes(e.id)?'blue':'green'}">${mix?ic('Layers',13)+' '+o.engines.length+' '+(family(o)==='Both'?'rules':family(o).toLowerCase()):esc(method(e.id)[1])}</span><small>${date(o.date)}</small></span><span class="num">${x?money(x):'—'}${x&&live&&!x.ts?'<small>'+date(D.screen.date)+'</small>':''}</span>${move(x)}</button>${star(o.sym)}</div>`}).join('')+'</div>'
}
const empty=(title,line)=>`<div class="empty">${ic('ScanSearch',28)}<h3>${title}</h3><p>${line}</p></div>`
function art(x){return `<span aria-hidden="true" class="photo img${x.art}"></span>`}
function newsRow(x,featured=false){let i=events.indexOf(x);return `<button class="article ${featured?'featured':''}" data-act="article:${i}">${featured?art(x):''}<span><small>${esc(x.source)} · ${stamp(x.date)}${also(x)?' · +'+also(x)+' more':''}</small><b>${esc(x.title)}</b></span></button>`}
function pageHead(title,desc,right=''){return `<div class="pagehead"><div><h1>${title}</h1><p>${desc}</p></div>${right}</div>`}
function markets(){
 return pageHead('Markets','Prices · '+briefDate()+(period==='r1d'?'':' · Returns through '+date(D.screen.date)),tabs(['1D','1W','1M'],'period',{r1d:'1D',r1w:'1W',r1m:'1M'}[period]))+
 `<div class="marketTabs">${tabs(['Indices','Sectors','Heatmap','Screener','Global'],'marketTab',marketTab)}</div>`+
 (marketTab==='Sectors'?`<section class="slab sectorTab"><div class="lineTop"><h2>Sector moves</h2>${term('median')}</div><small>One day · ${briefDate()}</small>${sectorHeat()}</section>`:
 folio()+`<div class="marketLinks">${btn('metric:1','India VIX','soft')}${btn('pulse','Market pulse','soft')}${btn('blend','Rankings','soft')}${btn('since','Changes','soft')}${btn('compare','Compare','soft')}${btn('widgetToggle',widgetsOn?'Hide widgets':'Show widgets','soft')}</div>`+
 (widgetsOn?`<div class="stackgrid">${stageCard('market')}${stageCard('desk')}</div>`:'')+
 discoverPanel()+moverPanel())+`<section class="card section space" id="universe">${hd(esc(sector==='All'?'All companies':sector),'ChartCandlestick',sector==='All'?'':btn('sector:All','Clear filter','link'))}
 <div class="filters">${querybar('Filter by company or symbol')}${tabs(['Cap','Gainers','Losers'],'sort',sort)}</div><div id="list">${stockRows()}</div></section>`
}
function querybar(label){return `<label class="query">${ic('Search')}<input id="find" autocomplete="off" aria-label="${label}" placeholder="${label}" value="${esc(needle)}"></label>`}
function filtered(xs,q){return xs.filter(x=>(x.sym+' '+x.name+' '+x.sector).toLowerCase().includes(q.trim().toLowerCase()))}
function stockRows(){let a=filtered([...by.values()].filter(x=>(sector==='All'||x.sector===sector)),needle).sort((a,b)=>sort==='Cap'?b.mcap_cr-a.mcap_cr:finite(a[period])&&finite(b[period])?(b[period]-a[period])*(sort==='Losers'?-1:1):Number(finite(b[period]))-Number(finite(a[period])))
 return a.length?`<p class="meta">${a.length} result${a.length===1?'':'s'} · ${period.slice(1).toUpperCase()} change</p>`+a.slice(0,limit).map(s=>stockRow(s)).join('')+(a.length>limit?btn('more','Load more','soft centered'):''):empty('No matches','Try another symbol or clear the filter.')}
function stockRow(s,k=period){return `<div class="stockrow"><button data-act="stock:${esc(s.sym)}">${symTitle(s.sym)}<span class="num">${money(s)}${live&&!s.ts?'<small>'+date(D.screen.date)+' close</small>':''}</span>${k==='r1d'?move(s):price(s[k])}</button>${star(s.sym)}</div>`}



function ruleLab(){
 const rows=blendMatches(all,stocks,scope,guards)
 const linked=all.filter(o=>family(o)==='Both').length
 return `<section class="card section fusion">${hd('Strategy lab','Combine',btn('aboutRules','How it works','link'))}
 <p>Start with the latest recorded selections. Add your own conditions to see which companies still qualify.</p>
 <div class="mixrow">${tabs(['All','Daily','Weekly','Both'],'scope',scope)}<small>${linked} matched daily and weekly on the same date</small></div>
 <div class="chips">${['trend','quality','value','momentum','high','rising'].map(k=>btn('guard:'+k,(guards.includes(k)?ic('Check',14):'')+filters[k][0],guards.includes(k)?'active':'')).join('')}</div>
 <div class="hd"><strong>${rows.length} of ${all.length} listings</strong>${btn('clearLab','Reset','link')}</div>
 <div class="lablist">${rows.map(o=>btn('stock:'+o.sym,`<span><b>${esc(o.sym)}</b><small>${family(o)} · ${date(o.date)}</small></span>${inlinePrice(o.sym)}`,'labstock')).join('')||`<p>${scope==='Both'&&!linked?'No cross-engine overlap. Two weekly rules alone do not count as Both.':'No eligible quotes meet your conditions.'}</p>`}</div>
 <small>1D prices · ${briefDate()} &nbsp; / &nbsp; Fundamentals · ${date(D.screen.date)}. Unpriced companies are excluded. Filters stay on this device.</small></section>`
}


function libraryView(){
 const d=D.daily,w=D.weekly,b=D.book.at(-1),f=w.days.at(-1)
 return pageHead('Paper books','Paper research only. Not advice.',btn('gate','Swing gate · '+(D.gate.on?'open':'paused'),'soft'))+
 `${departments().replace(btn('bookList','All strategies '+arrow(-45,16),'pLink'),'')}
 <div class="labtoggle">${btn('blend',ic('Combine')+'Combined screen','soft')}${btn('lab',ic('SlidersHorizontal')+'Strategy lab','soft')}</div><div class="duo lower"><section class="card tablebox">${hd('Latest selections','Radio',btn('aboutRules',ic('Info'),'ib','How overlaps work'))}${tabs(['All','Daily','Weekly','Overlap'],'tab',tab)}${signals()}</section>
 <section class="card section fit">${hd('Rule library','Layers')}${[d,w].map((x,i)=>`<h3>${['Daily','Weekly'][i]} · ${date(x.engines[0].date)}</h3>${x.engines.map(o=>btn('engine:'+o.id,`<span>${esc(method(o.id)[1])}</span><b>${o.selected} listed</b>`,'keyrow')).join('')}`).join('')}<p>Open any rule to check passes, selections and recorded exclusions.</p></section></div>`
}
function newsPage(){
 return pageHead('News desk','Latest headline · '+stamp(events[0].date),'<div class="actions">'+btn('freshNews',ic('RefreshCw'),'ib','Refresh news')+btn('brief',ic('Sparkles')+'Market brief','primary')+'</div>')+`<div class="pressgrid" ${group!=='All'||needle?'hidden':''}>${covers(events).map(x=>newsRow(x,true)).join('')}</div><section class="section card space">${tabs(['All','Clusters','Markets','Watchlist','Saved','Companies','Currencies','Energy','Policy'],'group',group)}<div class="filters">${querybar('Search headlines and sources')}</div><div class="newslist" id="list">${newsMatches()}</div></section>`
}
function newsMatches(){
 if(group==='Clusters')return '<small>Last 24 hours · Grouped by company or topic · Latest headline and sources</small>'+clusterView()
 const featured=covers(events).slice(0,matchMedia('(max-width:760px)').matches?1:3)
 let a=events.filter((x,i)=>(group!=='All'||needle||!featured.includes(x))&&(!x.archived||group==='Saved')&&(group==='Watchlist'&&x.syms.some(s=>saved.has(s))||group==='All'||group===x.category||group==='Saved'&&bookmarks.has(x.url))&&(x.title+' '+x.source).toLowerCase().includes(needle.toLowerCase()))
 return a.length?a.slice(0,limit).map(x=>newsRow(x)).join('')+(a.length>limit?btn('more','Load more','soft centered'):''):empty('No stories here',group==='Saved'?'Bookmark an article to read it here.':'Change the topic or search phrase.')
}
function watch(){
 const names=[...saved].map(s=>by.get(s)).filter(Boolean)
 let news=events.filter(x=>!x.archived&&x.syms.some(s=>saved.has(s)))
 const wallet=walletNow(),delta=wallet.delta
 return pageHead('Watchlist',saved.size+' starred · Notes and stars stay in this browser.',btn('search',ic('Plus')+'Add company','primary'))+
 `<div class="local-tools">${btn('researchBackup','Backup & restore','soft')}<span>Private · No cloud sync</span></div><div class="books">${btn('portfolio','<small>Paper portfolio · '+Object.keys(lots).length+' holdings</small><h2>'+ru(wallet.value)+'</h2><span>'+(finite(delta)?'Day change '+pnl(delta)+' · ':'')+wallet.caption+'</span>','card')}${btn('alerts','<small>Price alerts</small><h2>'+alerts.filter(a=>!a.hit).length+' active</h2><span>'+alerts.filter(a=>a.hit).length+' reached · Manage</span>','card')}</div><div class="duo"><section class="card section fit">${hd('My companies','Star')} ${names.length?'<small>Drag to reorder. Swipe right for an alert or left to remove.</small>'+names.map(watchItem).join(''):empty('Build your watchlist','Star a company to keep its price and notes here.')+btn('search','Find companies','soft centered')}${[...saved].filter(s=>!by.has(s)).map(s=>btn('save:'+s,'Remove unavailable symbol '+esc(s),'soft')).join('')}</section><section class="card section fit">${hd('Related news','Newspaper')}${news.length?news.slice(0,12).map(x=>newsRow(x)).join(''):empty('No matched headlines','Stories appear here when the feed identifies a watched company.')}</section></div>`
}

import {host,pathFor,parsePath,pastBrief} from './paths.mjs'
import {motionBridge} from './kinetics.mjs'
const motion=motionBridge(panel,()=>reduced()?'off':mode)
const sheetPath=(k,v)=>['settings','search'].includes(k)?'/'+k:k==='term'&&Object.hasOwn(terms,v)?'/learn/'+v:k==='target'&&by?.has(v)&&pathFor('stock',v)?pathFor('stock',v)+'/alert':''
function routeFor(path){
 const opt=path.replace(/\/$/,'')
 if(['/settings','/search'].includes(opt))return {k:opt.slice(1),v:''}
 if(opt.startsWith('/learn/')&&Object.hasOwn(terms,opt.slice(7)))return {k:'term',v:opt.slice(7)}
 if(opt.endsWith('/alert')){
  const company=parsePath(opt.slice(0,-6))
  if(company?.k==='stock')return {k:'target',v:company.v}
 }
 return parsePath(path)
}
const direct=routeFor(location.pathname)
let restoring=false
const record=JSON.parse(document.querySelector('meta[name="radar-record"]')?.content||'null')
function editionLink(k,v){
 if(k==='stock'&&!by.has(v))return ''
 return sheetPath(k,v)||pathFor(k,v)
}
function editionTitle(k,v){
 return ({search:'Search',settings:'Settings',target:'Price alert',term:terms[v]?.[0],quant:models[v]?.name+' · Rule scan',stock:by.get(v)?.name||v,brief:k==='brief'?'Market brief · '+date(v,true):'',book:v==='w'?'Rulebook':'Tripwire'})[k]||'Radar'
}
function setIdentity(){
 const entry=[...focusList].reverse().find(([k,v])=>editionLink(k,v))
 document.title=entry?editionTitle(...entry)+' · Radar':'Radar · '+nav.find(x=>x[0]===page)[1]
 document.querySelector('link[rel=canonical]').href=host+(entry?editionLink(...entry):rootURL())
}
const rootURL=()=>sections[page]||'/'
const here=()=>location.pathname+location.search+location.hash
const stacks=new Map()
let returningToGuide=false,lastGuideBook
let serial=0
function markRoute(replace){
 if(!restoring){
 const row=focusList.at(-1),path=editionLink(...row)
 if(path&&path!==location.pathname){
 const old=history.state
 const entry={radar:true,section:page,depth:(old?.depth||0)+(replace?0:1),id:++serial}
 if(!replace&&old?.radar)stacks.set(old.id,focusList.slice(0,-1))
 history[replace?'replaceState':'pushState'](entry,'',path)
 }
 if(history.state?.radar){
 stacks.set(history.state.id,[...focusList])
 if(stacks.size>40)stacks.delete(stacks.keys().next().value)
 }
 }
 setIdentity()
}
function restoreRoute(){
 if(!D)return
 restoring=true
 try{
 const info=routeFor(location.pathname)
 const state=history.state
 if(returningToGuide&&!info&&panel.open){
 returningToGuide=false
 focusList=[]
 show('guide','',true)
 panel.querySelector('[data-act="book:'+lastGuideBook+'"]')?.focus()
 return
 }
 returningToGuide=false
 if(info){
 const section=nav.some(x=>x[0]===state?.section)?state.section:'home'
 if(page!==section){page=section;render()}
 if(!state?.radar)history.replaceState({radar:true,section,depth:0,id:++serial},'',location.href)
 serial=Math.max(serial,history.state.id)
 const chain=stacks.get(history.state.id)
 focusList=chain?[...chain]:[[info.k,info.v,0]]
 if(!chain&&info.k==='stock'&&by.has(info.v)&&new URLSearchParams(location.search).get('view')==='brief')focusList.push(['report',info.v,0])
 const [k,v]=focusList.at(-1)
 show(k,v,true)
 }else{
 if(panel.open)closePanel()
 if((sectionAt(location.pathname,location.hash))!==page)navigate()
 }
 }finally{restoring=false}
}
function leavePanel(){
 const n=history.state?.radar?history.state.depth:0
 if(n>0){history.go(-n);return}
 closePanel()
}
function popPanel(){
 const [k,v,y,q]=focusList.at(-1)
 if(editionLink(k,v)&&history.state?.depth>0){
 returningToGuide=focusList.at(-2)?.[0]==='guide'
 if(returningToGuide)lastGuideBook=v
 history.back();return
 }
 focusList.pop()
 const prev=focusList.at(-1)
 if(!prev)return closePanel()
 show(prev[0],prev[1],true)
 if(q&&$('#lookup')){$('#lookup').value=q;$('#results').innerHTML=searchhits(q)}
 panel.scrollTop=y
}
async function shareRoute(){
 const [k,v]=focusList.at(-1)
 const path=editionLink(k,v)
 if(!path)return
 const url=host+path,title=editionTitle(k,v)+' · Radar'
 if(navigator.share)try{await navigator.share({title,url});return}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(url);feedback('Link copied')}catch{
 const input=document.createElement('input')
 input.value=url;input.readOnly=true;input.setAttribute('aria-label','Link to copy')
 $('#feedback').replaceChildren(input);input.focus();input.select()
 }
}
function archiveLinks(day){
 const dates=D.bar.history.filter(x=>x.nifty_date!==day&&finite(x.nifty)).slice(-8).reverse()
 return `<details class="past"><summary>More closing briefs</summary>${dates.map(a=>btn('brief:'+a.nifty_date,`<span>${date(a.nifty_date,true)}</span><b>${fmt(a.nifty)} ${arrow(-45,15)}</b>`,'keyrow')).join('')}</details>`
}
function publishedBrief(day){
 if(day===sessionDay())return brief()+archiveLinks(day)
 const a=pastBrief(D.bar,day)||(record?.archive?.day===day?record.archive:null)
 if(!a)return `<h2>Market brief</h2><p>No closing figures available for ${date(day,true)}.</p>`+btn('brief:'+sessionDay(),'Latest brief','primary')
 const history=D.bar.history.filter(r=>r.nifty_date<=day).map(r=>r.nifty)
 return `<div class="eyebrow">Closing archive · ${date(day,true)}</div><h2 class="storytitle">Nifty 50</h2><div class="big">${fmt(a.close)} ${price(a.change)}</div>
 ${history.length>1&&D.bar.history.some(x=>x.nifty_date===day)?spark(history,true):''}
 <p>${finite(a.change)?'The index '+(a.change>0?'rose':a.change<0?'fell':'moved')+' '+fmt(Math.abs(a.change))+'% from the preceding available close. ':''}${finite(a.above)?fmt(a.above)+'% of shares were above their 200-day average.':''}</p>
 ${val('India VIX',fmt(a.vix))}${val('Market barometer',finite(a.score)?a.score+' / 100':'—')}
 <p>Archived closing figures from Alpha. Company quotes and news appear in the latest edition.</p>
 ${btn('brief:'+sessionDay(),'Latest brief '+arrow(-45,16),'primary')}${archiveLinks(day)}`
}
async function initialFeeds(){
 if(!direct||!production)return {}
 const keys=direct.k==='book'?[direct.v==='w'?'weekly':'book']:direct.k==='brief'?['screen','bar']:['screen']
 const next={}
 await Promise.all(keys.map(async key=>{
 try{
 const r=await fetch('/api/feed/'+key+'?schema=paper2',{signal:AbortSignal.timeout(4200)})
 if(!r.ok)return
 const fresh=await r.json()
 if(key==='screen'&&!screenReady(fresh)||key==='weekly'&&!fresh.paperOnly)return
 if(newest(key,fresh))next[key]=fresh
 }catch{}
 }))
 return next
}

let learn=read('learn',false)
const guideToggle=()=>`<button class="explainSwitch" role="switch" aria-checked="${learn}" data-act="learn"><span>Explain like I’m new</span><i aria-hidden="true"></i></button>`
const guides={
 coil:'Coil looks for a long rising trend that has gone quiet. A narrow range alone tells you little about the next move.',
 turn:'Rebound looks for a stronger day after a weak month. A rising RSI means recent gains have strengthened relative to losses.',
 drive:'Impulse looks for a price move that is large for this stock, with more shares changing hands than usual.',
 gate:'The market gate controls new Swing setups. Every check has to pass. Tripwire’s daily picks follow their own rules.',
 stock:'Drag across the chart to inspect prices. The figure over the chart compares the first and last points in the selected period.',
 engine:'Evaluated counts every eligible company. Passed counts the first checks. Selected is the smaller group after the remaining rules and any limits.',
 rulebook:'Realised results come from closed positions. Unrealised results depend on the latest prices of positions still open.',
 tripwire:'One R is the original amount at risk in a simulated position. The total combines open and closed positions before costs.',
 scans:'A match means every condition for that scan was met at the close. Tap a company to see the evidence and the weak point.',
 brief:'Breadth counts how many shares rose or fell. The index can rise even when most shares fall because larger companies carry more weight.'
}
const explain=key=>learn&&guides[key]?`<p class="guideLine">${guides[key]}</p>`:''
// Keep the first Today paint independent of the sheets and secondary tabs.
function extraStyles(){
 for(const link of document.querySelectorAll('link[data-extra]')){
  link.href=link.dataset.extra
  link.removeAttribute('data-extra')
 }
}
for(const event of ['pointerdown','focusin'])document.addEventListener(event,extraStyles,{once:true,passive:true})
if(page!=='home')extraStyles()
let pnlHTML='',nseHTML='',nseAt=0
function mountNse(){const e=$('[data-nse]');if(!e||nseHTML&&Date.now()-nseAt<12e4)return;nseAt=Date.now();(render.nse??=import('./nse.mjs')).then(m=>m.mount(e,h=>nseHTML=h)).then(h=>{if(h)nseHTML=h}).catch(()=>{})}
function mountPnl(){const pe=$('[data-pnl]');if(pe&&!pnlHTML)(render.pnl??=import('./pnl.mjs')).then(m=>m.mount(pe,h=>pnlHTML=h)).then(h=>{if(h){pnlHTML=h;const e=$('[data-pnl]');if(e&&!e.innerHTML.includes('pnlBook'))e.innerHTML=h}}).catch(()=>{})}
function render(){
 if(page!=='home')extraStyles()
 applyTheme();document.body.dataset.page=page;document.body.classList.toggle('still',reduced());document.body.classList.toggle('calm',mode==='calm')
 let pages={home:nextHome,markets,strategies,news:newsPage,watch}
 if(!Object.hasOwn(pages,page))page='home'
 document.title='Radar · '+nav.find(x=>x[0]===page)[1]
 app.innerHTML=shell()+`<main class="wrap">${bodyContent()}</main><footer class="wrap"><span>Paper research only. Not advice. · Alpha close ${date(D.screen.date,true)}</span>${btn('settings',ic('Clock3',15)+'Data & sources','link')}</footer>`

 motion.mount();setIdentity()
 mountPnl();mountNse();placeScope()
 if(!render.pro)render.pro=import('./pro-shell.mjs').then(m=>m.proShell({tabs:'.dock',active:'[aria-current]',main:'#app > main',cards:'main :is(.slab,.card,.section,.pagehead+*,.marketTabs+section):not(.scopeCard,.scopeRead *)',figures:'.never',watch:app,page:()=>page})).catch(()=>{})
 const stage=$('main'),changedPage=render.previous!==page;render.previous=page
 if(!reduced()&&changedPage){
 stage.classList.add('enter');setTimeout(()=>stage.classList.remove('enter'),900)
 }
 voiceIcon()
}
function newsDetail(x){
 return `<div class="poster">${art(x)}</div><small>${esc(x.source)} · ${stamp(x.date)}</small><h2>${esc(x.title)}</h2><p>${esc(x.category)}${x.topic?' · '+esc(x.topic):''}</p><div class="line"><a class="primary" target="_blank" rel="noopener noreferrer" href="${esc(x.url)}">${ic('BookOpen')} Read original</a>${btn('bookmark:'+events.indexOf(x),ic(bookmarks.has(x.url)?'BookmarkCheck':'Bookmark')+(bookmarks.has(x.url)?'Saved':'Save'),'soft')}</div><p>Illustrative cover image. Read the publisher’s article for the full report.</p>${x.syms.filter(s=>by.has(s)).map(s=>stockRow(by.get(s),'r1d')).join('')}<h3>More headlines</h3>`+events.filter(v=>v.category===x.category&&v!==x).slice(0,3).map(v=>newsRow(v)).join('')
}
function storedCompany(){
 const {company:x,day}=record
 return paper+`<h2>${esc(x.sym)}</h2><p>${esc(x.name)}</p><div class="big">${ru(x.price)} ${price(x.r1d)}</div><p>Published close · ${date(day,true)}. This company is unavailable in the current screen.</p>${btn('refresh','Check feeds','soft')}`
}
function company(s){
 let x=by.get(s),data=all.filter(z=>z.sym===s),news=events.filter(v=>!v.archived&&v.syms.includes(s)&&new Date(v.date).getTime()>=Date.now()-86400000)
 let range=x&&[x.price,x.low52,x.high52].every(finite)&&x.low52<x.high52&&x.price<=x.high52&&x.price>=x.low52
 return `${paper}<div class="hd">${symTitle(s)}${star(s)}</div>${x?`<div id="companyQuote" data-sym="${esc(s)}">${quoteDOM(x)}</div><div class="scanbuttons">${btn('report:'+s,snapIcon+'One-pager','primary')}${btn('research:'+s,ic('Sparkles',16)+'Research desk','soft')}</div>${toolsFor(s)}
 ${explain('stock')}<div id="history"><small>Loading price history…</small></div><section class="pp" id="paper" aria-label="Paper position"></section>
 <small>Reference data · ${date(D.screen.date,true)}</small>
 <h3>${term('range')}</h3>${range?`<div class="range"><i style="left:${(x.price-x.low52)/(x.high52-x.low52)*100}%"></i></div>`:''}<div class="hd">${ru(x.low52)}<span>${ru(x.high52)}</span></div>
 ${val(term('average'),ru(x.sma200))}${val('One month',price(x.r1m))}${val('One year',price(x.r1y))}${val(term('cap'),finite(x.mcap_cr)?ru(x.mcap_cr)+' Cr':'—')}${val(term('pe'),fmt(x.pe))}${val(term('volume'),finite(x.vol_spike)?fmt(x.vol_spike)+'×':'—')}${val(term('roce'),finite(x.roce)?fmt(x.roce,1)+'%':'—')}${val(term('rsi'),fmt(x.rsi,1))}`:'<p>Price unavailable in this screen.</p>'}
 <h3>What might explain the move?</h3>${news.length?'<p>Matched coverage from the last 24 hours. Headlines alone cannot establish the cause.</p>'+news.slice(0,5).map(v=>newsRow(v)).join(''):'<p>No matching headlines in the last 24 hours.</p>'}
 <h3>Quality × Momentum</h3><div id="mixdetail">${mixDetail(s)}</div><h3>Strategy matches</h3>${data.flatMap(z=>z.engines.map(y=>btn('engine:'+y.id,`<span>${esc(method(y.id)[1])}<small>${date(z.date)} · ${esc(y.state)}${finite(y.score)?' · '+y.score+'/100':''}</small></span>${ic('Layers')}`,'keyrow')+(y.checks||[]).map(c=>`<p>${esc(c)}</p>`).join('')||'')).join('')||'<p>No current paper records.</p>'}
 ${eng.flatMap(e=>e.skips.filter(z=>z[0]===s).map(z=>'<h3>'+esc(method(e.id)[1])+' · skipped</h3><p>'+esc(z[1])+'</p>')).join('')}<h3>My research note</h3><small>Saved in this browser. Export a copy from Watchlist.</small><textarea maxlength="1500" placeholder="What would change my mind?" aria-label="Research note">${esc(notes[s])}</textarea>${btn('note:'+s,'Save to Watchlist','soft')}
 `
}
function engine(k){
 let e=eng.find(o=>o.id===k)
 return `${paper}<h2>${esc(method(k)[1])}</h2><p>${esc(method(k)[2])}</p>${explain('engine')}${btn('lab','Explore in the strategy lab','legacyRef')}<small>${codes.includes(k)?'Daily · Tripwire':'Weekly · Rulebook'} · ${date(e.date,true)}</small>${val('Evaluated',fmt(e.eligible,0))}${val('Passed',fmt(e.passed,0))}${val('Selected',fmt(e.selected,0))}
 <h3>Listed companies</h3>${e.names.length?scanBasis():''}${e.names.map(s=>btn('stock:'+s.sym,`<span><b>${esc(s.sym)}</b><small>${finite(s.score)?s.score+'/100':esc(s.state)}</small></span>`+inlinePrice(s.sym,true),'keyrow')).join('')||`<p>${e.passed?e.passed+' passed the initial screen. No names cleared the remaining selection and portfolio rules.':'No companies passed this run.'}</p>`}
 ${e.skips.length?`<details><summary>Why were ${e.skips.length} others skipped?</summary>${e.skips.map(([s,why])=>`<p><b>${esc(s)}</b> · ${esc(why)}</p>`).join('')}</details>`:''}`
}
function book(k){
 let a=D.weekly.days,f=a.at(-1),o=f.restated?.was,b=D.book.at(-1)
 return k==='w'?`<small>Rulebook · ${date(f.date,true)} · Paper ledger</small><div class="big">${pnl(f.equity)}</div><p>Rulebook paper ledger · Realised exits plus open marks after recorded charges. Open marks include allocated buy costs. Future exit costs are unknown.</p>${explain('rulebook')}${spark(a.map(x=>x.equity),true,true)}${val('Open entries',f.open_n)}${val('Realised · exits after charges',pnl(f.realised))}${val('Open · after entry charges',pnl(f.unrealised))}${a.length>1?val('Since '+date(a.at(-2).date),pnl(f.equity-a.at(-2).equity)):''}${o?`<h3>Revised ${date(f.restated.on,true)}</h3><p>${esc(f.restated.reason)}</p>${val('First filed · '+o.open_n+' open',pnl(o.equity))}${val('Correction to '+date(f.date),pnl(f.equity-o.equity))}`:''}<h3>Open entries</h3>${D.weekly.open.map(x=>btn('stock:'+x.sym,`<span>${esc(x.sym)}<small>${date(x.entryDay)} · ${esc(method(x.engine)[1])}</small></span>${inlinePrice(x.sym)}`,'keyrow')).join('')}`:
 (tbook?`<small>Tripwire · ${date(tbook.asOf,true)} · Closed paper book</small><div class="big">${sign(tbook.closedR)} R</div><p>${tbook.closes} closes, in R after modelled costs. ${tbook.open} open, not counted. <a href="https://tripwire.askakshay.com/record/">Every close</a></p><h3>All research observations</h3>`:`<small>Tripwire · ${date(b.day,true)} · Research observations</small><div class="big">${sign(b.closedR+b.openR)} R</div>`)+`<p>Every pick the rules observed, taken or not, open and closed, before costs. Not the book’s result.</p>${explain('tripwire')}${spark(D.book.map(x=>x.openR+x.closedR),true,true)}${val(b.open+' open',sign(b.openR)+' R')}${val(b.closed+' closed',sign(b.closedR)+' R')}${val('Missing marks',b.unmarked)}<h3>By strategy</h3><small>Tripwire paper · Open + closed · Before costs · ${date(b.day,true)}</small>${Object.entries(b.engines).map(([k,z])=>val(esc(method(k)[1]),sign(z.openR+z.closedR)+' R')).join('')}<p>Raw results cover different numbers of entries and holding periods. They do not establish a winning strategy.</p>`
}
function newStatus(){
 const c=clock(),latest=live?view.newest:0
 const lag=latest&&c.active?Date.now()/1000-latest>90:!c.active&&freshness('screen','ok',sessionDay())==='Stale'
 const stopped=!navigator.onLine||quoteError||lag
 const status=!navigator.onLine?'Offline':closeOnly?'Close view':quoteError?'Retrying':lag?'Lagging':c.phase==='Auction'?'Auction':c.active?(latest?ticks?.healthy()?'Live':'Delayed':'Waiting'):c.phase
 const today=istClock(Date.now()),opens=c.active?'':holidayName(today.day)||'',next=c.active?'':isTradingDay(today.day)&&today.mins<OPEN_MIN?today.day:nextSession(today.day)
 const info=latest?(c.active?'':date(sessionDay())+' · ')+timeOf(latest,true)+' IST':date(D.screen.date)+' close'
 const pushed=c.active&&ticks?.healthy()
 const note=c.active?pushed?'Trades arrive as they print · unofficial feed':lastPoll?'Checked '+lastPoll+(live?' · '+view.trades.length+'/'+D.screen.rows.length+' prices':''):production?'Checking prices…':'':(opens?'Shut for '+opens+'. ':'')+'Opens '+new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(Date.parse(next))+', 9:15 am'
 return `<div class="sessionbar"><div class="wrap nightStatus"><button data-act="clock" class="marketTime pro-status ${stopped?'late':''}"><i class="pin pro-dot ${c.active&&!stopped&&latest?'active live':''} ${stopped?'late':''}"></i><span><strong>NSE · ${status}</strong> · ${info}</span></button>
 <small class="checkedQuote">${note}</small>
 ${page==='home'?btn('shareToday',ic('SquareArrowOutUpRight',18)+'<span>Share today</span>','miniControl pro-icon','Share today as an image'):''}${btn('check',ic('RefreshCw',17),'miniControl pro-icon','Refresh prices and headlines')}</div></div>`
}
function applyTheme(){
 const light=themeChoice==='Light'||themeChoice==='Auto'&&matchMedia('(prefers-color-scheme: light)').matches
 document.documentElement.dataset.theme=light?'light':'dark'
 document.querySelector('meta[name="theme-color"]').content=light?'#E8F0F0':'#06151A'
}
function searchhits(q=''){
 const results=search(by.values(),q,saved,recent)
 let label=''
 return results.map(x=>{
  const group=q.trim()?'Results':saved.has(x.sym)?'Starred':recent.includes(x.sym)?'Recent':'Popular'
  const heading=label!==group?'<h3>'+group+'</h3>':''
  label=group
  return heading+stockRow(x,'r1d')
 }).join('')||empty('No company found','Check the name or symbol.')
}
function clusterView(){
 const data=clusters(events.filter(x=>(x.title+' '+x.source+' '+x.syms.join(' ')).toLowerCase().includes(needle.toLowerCase())))
 return data.map(([label,stories])=>`<article class="cluster"><div class="lineTop"><h3>${esc(label)}</h3><small>${stories.length} · ${stamp(stories[0].date)}</small></div><p>${esc(stories[0].title)}</p><div class="outlets">${stories.map((s,i)=>btn('article:'+events.indexOf(s),'['+(i+1)+'] '+esc(s.source),'nightLink')).join('')}</div></article>`).join('')||empty('No recent coverage','No matched stories in the last 24 hours.')
}
function watchItem(x,i,list){
 const move=(id,l,title)=>btn(id+':'+x.sym,arrow(id==='raise'?-90:90,16),'miniControl',title+' '+x.sym)
 return `<div class="watchItem" draggable="true" data-symbol="${esc(x.sym)}">${stockRow(x,'r1d')}
 ${notes[x.sym]?`<p class="memo">${esc(notes[x.sym])}</p>`:''}
 <div class="watchTools">${btn('target:'+x.sym,ic('Bell',15)+' Alert','nightLink')}${i?move('raise','ArrowUp','Move up'):''}${i<list.length-1?move('lower','ArrowDown','Move down'):''}</div></div>`
}
function moveWatch(s,to){
 if(!to||s===to)return
 saved=new Set(reorder(saved,s,to))
 save('saved',[...saved]);render()
 const row=[...document.querySelectorAll('.watchItem')].find(el=>el.dataset.symbol===s)
 row?.querySelector('button')?.focus({preventScroll:true})
 toast(s+' moved to position '+([...saved].indexOf(s)+1))
}
function bindControls(){
 matchMedia('(prefers-color-scheme: light)').addEventListener('change',applyTheme)
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>document.body.classList.toggle('still',reduced()))
 addEventListener('offline',()=>syncWidget('.sessionbar',newStatus()))
 document.addEventListener('keydown',e=>{
  const input=$('#lookup')
  if(!input||!panel.open||e.altKey||e.ctrlKey||e.metaKey)return
  const results=[...panel.querySelectorAll('#results button[data-act^="stock:"]')]
  if(e.key==='Enter'&&e.target===input){e.preventDefault();results[0]?.click();return}
  const i=results.indexOf(e.target)
  if(!['ArrowUp','ArrowDown'].includes(e.key)||(e.target!==input&&i<0))return
  e.preventDefault()
  if(e.key==='ArrowDown')(results[i+1]||input).focus()
  else (i<0?results.at(-1):results[i-1]||input)?.focus()
 })
 let moving,start
 document.addEventListener('dragstart',e=>{
  moving=e.target.closest('.watchItem')?.dataset.symbol
  if(moving)e.dataTransfer.setData('text/plain',moving)
 })
 document.addEventListener('dragover',e=>{if(moving&&e.target.closest('.watchItem'))e.preventDefault()})
 document.addEventListener('drop',e=>{
  const row=e.target.closest('.watchItem')
  if(row&&moving){e.preventDefault();moveWatch(moving,row.dataset.symbol)}
  moving=null
 })
 document.addEventListener('dragend',()=>moving=null)
 document.addEventListener('touchstart',e=>{
  const el=e.target.closest('.watchItem,.hitsTile')
  start=el&&e.touches.length===1?{el,x:e.touches[0].clientX,y:e.touches[0].clientY}:null
 },{passive:true})
 document.addEventListener('touchend',e=>{
  const a=start;start=null
  if(!a||panel.open||!a.el.isConnected||!e.changedTouches.length)return
  const d=e.changedTouches[0],dx=d.clientX-a.x
  if(Math.abs(dx)<88||Math.abs(dx)<Math.abs(d.clientY-a.y)*2.5)return
  if(a.el.matches('.hitsTile'))a.el.querySelector('[data-act="clearHits"]')?.click()
  else if(dx>0)show('target',a.el.dataset.symbol)
  else a.el.querySelector('.star')?.click()
 },{passive:true})
}

function detail(type,arg){
 let b=D.bar,m=metrics[arg],s=D.screen
 switch(type){
 case 'term':{
 const item=Object.hasOwn(terms,arg)&&terms[arg]
 return item?`<h2>${item[0]}</h2><p>${item[1]}</p><h3>Example</h3><p>${item[2]}</p>${arg==='gate'?btn('gate','See the latest checks','soft'):''}`:'<p>Term unavailable.</p>'
 }
 case 'article':return newsDetail(events[arg])
 case 'report':return reportView(arg)
 case 'research':return researchView(...arg.split(','))
 case 'stock':return !by.has(arg)&&record?.company?.sym===arg?storedCompany():company(arg)
 case 'quant':return quantPage(arg)
 case 'candidate':return candidate(arg)
 case 'explainQ':return explainQ()
 case 'journalQ':return trackedPage()
 case 'tools':return toolsPage()
 case 'contents':return contents()
 case 'quotes':return marketQuotes()
 case 'leaderList':return `<h2>${movers}</h2><p>Top 30 · ${briefDate()}</p>`+moversList(30)
 case 'since':return since()
 case 'book':return paper+book(arg)+`<a class="legacyRef" href="https://${arg==='w'?'lockedfree':'tripwire'}.askakshay.com/?classic=1">Open original ${arg==='w'?'Rulebook':'Tripwire'} ${arrow(-45,16)}</a>`
 case 'engine':return engine(arg)
 case 'stackEdit':return stackEditor()
 case 'brief':return publishedBrief(arg)
 case 'bin':return binView(+arg)
 case 'blend':return blending()
 case 'lab':return paper+ruleLab()
 case 'method':return methodology()
 case 'heat':return mapView()
 case 'scan':return scanView()
 case 'compare':return compare()
 case 'alerts':return alertView()
 case 'portfolio':return paper+portfolio()
 case 'clock':return quoteDetails()
 case 'guide':return quickGuide()
 case 'health':return healthPage()
 case 'researchBackup':return backupView()
 case 'target':return by.has(arg)?target(arg):'<p>Company unavailable.</p>'
 case 'lot':return lot(arg)
 case 'instrument':return instrument(arg)
 case 'metric':{let [name,a,day,sub]=m,flows=arg==2||arg==3
 return `<small>${date(day,true)} · ${sub}</small><h2>${name}</h2><div class="big">${flows?pnl(a.at(-1))+' Cr':fmt(a.at(-1))+(arg==4?'%':'')}</div>${arg<2?chartSlot(arg==1?'INDIAVIX':'NIFTY'):flows?chartSlot('flow:'+arg):spark(a,true,flow)}<p>Last ${a.length} available observations${flows?' · Provisional NSE reports':''}</p>${a.map((v,i)=>val(date(flows?D.flows[i].date:b.history[i].nifty_date),fmt(v))).reverse().join('')}`}
 case 'pulse':if(live)return '<h2>Participation</h2><p>Percentage of priced stocks above +0.05% today, rounded to a whole number.</p>'+val('Advancing',bre.up+' / '+bre.n)+val('Quote time',briefDate())+btn('breadth','Breadth details','link')+'<h3>Published market pulse</h3>'+val(date(b.nifty_date),b.score+' / 100')+btn('barometer','View the close report','link')
 case 'barometer':return `<h2>Market pulse</h2><p>${esc(b.band.t)} · ${b.score} / 100 · ${date(b.nifty_date,true)}</p>${b.parts.map(x=>val(esc(x.label),fmt(x.score,1))+`<p>${esc(x.detail)} · ${x.weight}% weight</p>`).join('')}<p>The published barometer uses its own snapshot. Its participation count may differ from Radar’s screen.</p>`
 case 'breadth':return `<h2>Market breadth</h2><p>${briefDate()} · ${bre.n} daily changes. The screen counts moves above +0.05% as up and below −0.05% as down. Both endpoints count as flat.</p>${btn('barometer','Dated barometer','link')}${distributionView()}${val('Up',bre.up)}${val('Flat',bre.flat)}${val('Down',bre.down)}<p>Alpha and Radar use the same dated screen and ±0.05% threshold. ${live?'The session view counts only available quotes. Select Close in the session monitor to compare published figures.':'Counts use only companies priced on the published date.'}</p>${btn('clock','Session monitor','link')}<a href="#markets" class="soft">Explore the screen</a>`
 case 'gate':return `${paper}<h2>Swing market gate</h2><p>${guides.gate}</p>${term('gate')}${policy}<p>${date(D.gate.date,true)} · Swing setups · ${D.gate.on?'Open':'Paused'}</p>`+D.gate.checks.map(x=>`<h3>${x.ok?'Pass':'Fail'} · ${esc(x.rule)}</h3><p>${esc(x.value)}</p>`).join('')+btn('aboutRules','How selections work','legacyRef')
 case 'aboutRules':return `<h2>How selections work</h2><p>Tripwire runs three daily engines. Rulebook runs four weekly screens. Radar groups identical symbols for the same run date. The lab starts with two optional filters, a price above the 200-day average and return on capital of at least 20%. All selected filters must pass. Both requires one listing from each family on that date. An overlap means at least two rules listed a name.</p><p>A listing is a research observation. The paper book records entries separately. Radar excludes the experimental trailing variant and voided observations. More matches do not establish higher returns.</p>`
 case 'search':return `<label class="query">${ic('Search')}<input id="lookup" autocomplete="off" placeholder="Company or symbol" aria-label="Search companies"></label><div id="results">${searchhits()}</div>`
 case 'settings':return `<h2>Display & data</h2><h3>Theme</h3>${tabs(['Auto','Dark','Light'],'theme',themeChoice)}<h3>Alerts</h3>${btn('alerts','Manage price alerts','soft')}<p>Checks run while Radar is visible. Delayed quotes can miss moves.</p><div class="guideTools">${btn('guide','Glossary','soft')}${btn('health','Feed status','soft')}${btn('researchBackup','Backup & restore','soft')}</div>${guideToggle()}${btn('clock',ic('Clock3')+'Session monitor','soft')}<h3>Motion</h3>${tabs(['Lively','Calm','Off'],'motion',mode==='off'?'Off':mode==='calm'?'Calm':'Lively')}<h3>${esc(feedStatus)}</h3><p>${lastFetch?'Last check '+lastFetch:'Using the published edition.'}</p>${btn('refresh',ic('RefreshCw')+'Refresh data','soft')}${val('Market screen',date(s.date,true))}${val('Market pulse',date(b.nifty_date,true))}${val('Latest headline',stamp(events[0].date))}${val('Tripwire selections',date(D.daily.date,true))}${val('Rulebook ledger',date(D.weekly.date,true))}<p>These are published snapshots. Quotes can lag. Research and simulation only. All times are in India.</p><details><summary>Source files</summary>${Object.entries(sources).filter(([k])=>!['daily','weekly','gate'].includes(k)).map(([k,path])=>`<a target="_blank" rel="noopener" class="keyrow" href="https://raw.githubusercontent.com/caakshayk1-boop/${path}">${k} ${ic('ExternalLink',16)}</a>`).join('')}</details><h3>Install Radar</h3><p>On iPhone, use Safari’s Share menu and Add to Home Screen. On Android, open Chrome’s menu and select Install app or Add to Home screen.</p><p>Your notes, saved companies and articles stay in this browser. Clearing site data removes them.</p><a target="_blank" href="/assets/credits.txt" class="link">Asset credits</a>`
 }
}


function show(k,v,replace=false){
 extraStyles()
 if(k==='brief'&&!v)v=sessionDay()
 const fresh=!panel.open
 if(fresh&&['scan','quant','engine','candidate'].includes(k))scanClose=false
 motion.clear()
 const entering=panel.open&&!replace
 if(!replace||!focusList.length)focusList.push([k,v,panel.scrollTop,$('#lookup')?.value])
 else {focusList.at(-1)[0]=k;focusList.at(-1)[1]=v}
 markRoute(replace)
 panel.setAttribute('aria-label',editionLink(k,v)?editionTitle(k,v):'Radar details')
 const share=editionLink(k,v)?btn('shareLink',snapIcon+'Share link','shareLink','Share link'):''
 panel.innerHTML=`<div class="modalhead">${focusList.length>1?btn('back','Back','link'):'<b>Radar</b>'}${share}${btn('close',ic('X'),'ib','Close')}</div><div class="inside" tabindex="-1" autofocus>${detail(k,v)}</div><div id="feedback" role="status"></div>`
 if(!panel.open)panel.showModal()
 else $('#panel .inside').focus({preventScroll:true})
 panel.scrollTop=0
 if(fresh||entering||restoring)motion.panelIn(k,v,fresh,entering)
 if($('#lookup'))$('#lookup').focus()
 if(k==='stock'&&by.has(v))loadChart(v)
 if(k==='report')makeReport(v)
 if(k==='candidate')loadCandidate(v)
 if(k==='research')answer(...v.split(','))
 if(k==='brief'&&production&&v===sessionDay()){
 const session=live,day=live?view.c.session:D.screen.date,slot=$('#ai')
 fetch('/api/synopsis?focus=prices&day='+encodeURIComponent(day)+(session?'&mode=session':''),{cache:'no-store',signal:AbortSignal.timeout(18000)}).then(r=>r.json()).then(v=>{
 if(v?.date===day&&v.text&&session===!!v.asOf&&(!session||Math.abs(view.newest-v.asOf)<600)){ai=v;if(slot?.isConnected)slot.innerHTML=aiCopy(v)}
 }).catch(()=>{})
 }
}
function closePanel(){
 motion.clear()
 panel.close();focusList=[];resume()
 if(!restoring&&routeFor(location.pathname))history.replaceState(null,'',rootURL())
 setIdentity()
}
function voiceIcon(){document.querySelectorAll('.voice').forEach(el=>el.innerHTML=activeVoice?ic('CircleStop')+'Stop':ic('Headphones')+'Listen')}
function audio(){
 if(activeVoice){speechSynthesis.cancel();activeVoice=false;voiceIcon();return}
 const u=new SpeechSynthesisUtterance([current.title+' '+current.sub,ai?.date===(live?view.c.session:D.screen.date)&&live===!!ai.asOf&&(!live||Math.abs(view.newest-ai.asOf)<600)?ai.text:'',...current.facts].join(' ').replaceAll('₹',' rupees ').replaceAll('−','minus '))
 u.lang='en-IN';activeVoice=true;voiceIcon()
 u.onend=()=>{activeVoice=false;voiceIcon()};u.onerror=e=>{u.onend();if(!['interrupted','canceled'].includes(e.error)){toast('Audio unavailable. Opening the brief.');if(!panel.open)show('brief')}}
 speechSynthesis.speak(u)
}
function go(k){
 if(!Object.hasOwn(sections,k))return
 if(panel.open)closePanel()
 if(page===k){render();window.scrollTo(0,0);return}
 history.pushState(null,'',sections[k]);navigate()
}
function reloadList(){if($('#list'))$('#list').innerHTML=page==='news'?newsMatches():stockRows()}
document.addEventListener('input',e=>{
 if(e.target.id==='find'){needle=e.target.value;limit=30;if($('.pressgrid'))$('.pressgrid').hidden=!!needle||group!=='All';reloadList()}
 if(e.target.id==='lookup')$('#results').innerHTML=searchhits(e.target.value)
})
document.addEventListener('click',e=>{
 if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left){leavePanel();return}
 const anchor=e.target.closest('a[data-page],a[href^="#"]')
 const dest=anchor?.dataset.page||anchor?.hash.slice(1)
 if(dest&&Object.hasOwn(sections,dest)&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();go(dest);return}
 let el=e.target.closest('[data-act]');if(!el)return
 const [k,v]=el.dataset.act.split(/:(.*)/)
 if(k==='quant')scanOrder='Best fit'
 if(k==='stock'&&panel.open&&$('#lookup')){recent=[v,...recent.filter(s=>s!==v)].slice(0,8);save('recent',recent)}
 if(editDesk(k,v))return
 switch(k){
 case 'why':whyOpen=!whyOpen;updateBody();break
 case 'shareToday':shareToday();break
 case 'clearHits':dismissed=new Set(alerts.filter(a=>a.hit).map(a=>a.id));save('seen-alerts',[...dismissed]);updateBody();break
 case 'moreCompanies':go(v);if(v==='markets')$('#universe')?.scrollIntoView();break
 case 'theme':themeChoice=v;save('theme',v);applyTheme();show('settings','',true);break
 case 'flipTheme':themeChoice=document.documentElement.dataset.theme==='light'?'Dark':'Light';save('theme',themeChoice);applyTheme();render();break
 case 'raise':case 'lower':{
 const visible=[...saved].filter(s=>by.has(s))
 moveWatch(v,visible[visible.indexOf(v)+(k==='raise'?-1:1)]);break}
 case 'marketTab':{
 const sheet={Heatmap:'heat',Screener:'scan',Global:'quotes'}[v]
 if(sheet)show(sheet)
 else{marketTab=v;sector='All';render();document.querySelector('.marketTabs .active')?.focus({preventScroll:true})}
 break}
 case 'dismissIntro':guided=true;save('introduced',true);render();$('button[data-act="guide"]')?.focus();break
 case 'downloadResearch':exportResearch();break
 case 'restoreResearch':restoreResearch();break
 case 'cancelRestore':pendingRestore=null;show('researchBackup','',true);break
 case 'close':leavePanel();break
 case 'learn':{
 learn=!learn;save('learn',learn)
 el.setAttribute('aria-checked',String(learn));delayedDraw=true
 feedback(learn?'Plain-language notes enabled':'Extra notes hidden')
 break}
 case 'shareLink':shareRoute();break
 case 'back':popPanel();break
 case 'sector':marketTab='Sectors';sector=v;needle='';limit=30;go('markets');if(page==='markets')$('#universe')?.scrollIntoView({block:'start'});break
 case 'period':period={ '1D':'r1d','1W':'r1w','1M':'r1m'}[v];render();break
 case 'tab':tab=v;render();break
 case 'group':group=v;limit=30;render();break
 case 'sort':sort=v;limit=30;render();break
 case 'more':limit+=30;reloadList();break
 case 'voice':if('SpeechSynthesisUtterance'in window)audio();else show('brief');break
 case 'save':case 'note':{
 let retained=true
 if(k==='note'){notes[v]=$('textarea').value.trim();retained=save('notes',notes);saved.add(v)}
 else if(saved.has(v))saved.delete(v);else saved.add(v)
 if(!reduced()&&k==='save')navigator.vibrate?.(8)
 if(save('saved',[...saved])&&retained)toast(saved.has(v)?'Saved to Watchlist':'Removed from Watchlist')
 document.querySelectorAll('.star').forEach(z=>{if(z.dataset.act==='save:'+v)z.outerHTML=star(v)})
 if(live)current=sessionBrief()
 if(page==='watch'||!panel.open)render();else delayedDraw=true
 if($('#screened'))$('#screened').innerHTML=scanResults()
 if($('#lookup'))$('#results').innerHTML=searchhits($('#lookup').value)
 const scopeEl=panel.open?panel:app
 const chosen=[...scopeEl.querySelectorAll('.star')].find(el=>el.dataset.act==='save:'+v)
 if(k==='save'&&chosen){
 chosen.focus({preventScroll:true})
 if(!reduced()&&saved.has(v))chosen.animate?.([{transform:'scale(1)'},{transform:'scale(1.2)'},{transform:'scale(1)'}],{duration:240})
 }
 break}
 case 'bookmark':{
 let u=events[v].url
 if(bookmarks.has(u))bookmarks.delete(u);else bookmarks.add(u)
 if(bookmarks.has(u))archive[u]=events[v];else delete archive[u];save('archive',archive);save('stories',[...bookmarks]);show('article',v,true);if(page==='news')reloadList();break}
 case 'motion':mode=v.toLowerCase();save('motion',mode);render();show('settings','',true);break
 case 'refresh':closePanel();poll(true);freshNews();sync(true);break
 default:show(k,v)
 }
})
panel.addEventListener('cancel',e=>{e.preventDefault();leavePanel()})
document.addEventListener('keydown',e=>{if(D&&((e.key.toLowerCase()==='k'&&(e.metaKey||e.ctrlKey))||(e.key==='/'&&!/INPUT|TEXTAREA/.test(e.target.tagName)))){e.preventDefault();show('search')}})
addEventListener('popstate',restoreRoute)
addEventListener('hashchange',()=>{if(D&&!routeFor(location.pathname)&&page!==(sectionAt(location.pathname,location.hash)))navigate()})
function newest(k,v){return ({screen:()=>v.date,bar:()=>v.nifty_date,news:()=>v[0].date,wire:()=>v[0].date,book:()=>v.at(-1).day,flows:()=>v.at(-1).date})[k]?.()||v.date}
async function sync(manual){
 if(syncing)return toast('Refresh in progress')
 syncing=true
 for(const key in sources)feedState[key]='loading'
 refreshHealth()
 if(manual)toast('Checking published feeds…')
 const data={...D},before=JSON.stringify(D);let ok=0
 await Promise.all(Object.keys(sources).map(async k=>{
 try{
 let obj
 if(production){
 const r=await fetch('/api/feed/'+k+('?schema=paper2'),{cache:'no-cache',signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error(k);obj=await r.json()
 }else obj=await loadRaw(k)
 if(['weekly','daily'].includes(k)&&!obj.paperOnly)throw Error('Outdated publication')
 if(k==='screen'&&!screenReady(obj))throw Error('Incomplete closing feed')
 if((k!=='screen'||obj.date!==D.screen.date||!D.screen.generated||obj.generated>=D.screen.generated)&&Date.parse(newest(k,obj))>=Date.parse(newest(k,D[k]))&&(!['bar','screen'].includes(k)||(k==='bar'?obj.history.length>1:sectors(obj.rows).length>0))){data[k]=obj;ok++;feedState[k]='ok'}
 else feedState[k]='error'
 }catch{feedState[k]='error'}
 }))
 lastFetch=stamp(new Date());syncing=false
 feedStatus=ok===Object.keys(sources).length?'9 published files loaded':ok?`${ok} of ${Object.keys(sources).length} feeds checked`:'Using saved edition'
 if(JSON.stringify(data)!==before&&!gesture&&!panel.open&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)){
 const prior=D
 try{D=data;digest();render();try{localStorage.setItem('rd:paperFeed',JSON.stringify(D))}catch{}}catch{D=prior;digest();render()}
 }
 for(const key in sources)if(data[key]!==D[key]&&newest(key,data[key])!==newest(key,D[key]))feedState[key]='saved'
 refreshHealth()
 if(manual)toast(feedStatus)
}
async function start(){
 try{
 try{localStorage.removeItem('rd:feed')}catch{}
 // Warm the first quote read alongside the edition. Reuse it for alert checks.
 let ready
 if(production&&!document.hidden)startupQuote=priceRequest('session').then(q=>ready=q,()=>null)
 const initial=initialFeeds(),bookLoad=loadBook()
 let past=read('paperFeed',null),r
 try{r=await (await fetch('/edition.json')).json()}catch{if(!past)throw Error();r=past}
 D=r
 if(past)for(let k in sources){try{if((k!=='screen'||screenReady(past[k]))&&Date.parse(newest(k,past[k]))>Date.parse(newest(k,D[k])))D[k]=past[k]}catch{}}
 const next=await initial
 await Promise.race([page==='strategies'?bookLoad:startupQuote,new Promise(r=>setTimeout(r,1200))])
 bookLoad.then(()=>{if(tbook&&!drawnBook&&page==='strategies'&&!panel.open)render()})
 for(const [k,fresh] of Object.entries(next))if(newest(k,fresh)>=newest(k,D[k]))D[k]=fresh
 if(ready)pack=reconcile(null,ready,true)
 digest();selected=stackDefaults();startCheckpoints();render();enableGestures();bindControls()
 if(direct){
 if(direct.k==='brief'&&direct.v>D.screen.date||direct.k==='stock'&&clock().active&&new URLSearchParams(location.search).get('view')==='brief')await poll()
 if(!panel.open)restoreRoute()
 }
 if(production){
 if(!lastFull)poll()
 freshNews();sync(false)
 setInterval(rapid,5000);startTicks()
 let returned=0
 function catchUp(force=false){
  if(document.hidden||!navigator.onLine||(!force&&Date.now()-returned<1500))return
  returned=Date.now();fxCold=true;poll();freshNews()
 }
 document.addEventListener('visibilitychange',()=>{fxCold=true;if(!document.hidden)catchUp()})
 window.addEventListener('focus',()=>catchUp())
 window.addEventListener('pageshow',e=>{if(e.persisted)catchUp()})
 window.addEventListener('online',()=>{catchUp(true);sync(false)})
 window.addEventListener('offline',()=>{quoteError=true;fxCold=true;refreshSurface()})
 setInterval(()=>freshNews(),60000)
 }
 setInterval(()=>{if(production&&!document.hidden&&!panel.open)sync(false)},180000)
 if(location.hostname==='radar.askakshay.com')try{navigator.serviceWorker?.register('/sw.js')?.catch(()=>{})}catch{}
 }catch(err){console.error(err);app.innerHTML='<div class="loading">Edition unavailable. <a href="/">Retry</a></div>'}
}

function mergeQuotes(){
 view=overlay(D.screen,pack)
 scanPrices=new Map(view.all.map(x=>[x.sym,x]))
 live=!closeOnly&&view.trades.length>0
 by=live?scanPrices:closeRows
 stocks=live?view.trades:D.screen.rows
 bre=breadth(stocks);sect=sectors(stocks)
 mix=combine(stocks);mixLookup=new Map(mix.map(o=>[o.x.sym,o]))
 current=live?sessionBrief():summary()

}
function sessionBrief(){
 const q=pack.tape?.NIFTY,ok=usable(q,Date.now(),view.c),d=ok?(q[0]/q[1]-1)*100:0
 const title=ok?Math.abs(d)<.1?'Nifty steadies,':d>0?'Nifty rises,':'Nifty slips,':'Across the NSE,'
 const sub=bre.up>bre.n/2?'buyers lead.':bre.down>bre.n/2?'sellers lead.':'breadth is split.'
 const sentence=`${bre.up} up, ${bre.down} down, ${bre.flat} flat across ${bre.n} shares.`
 const facts=[`${bre.up} gained, ${bre.down} declined and ${bre.flat} were flat among ${bre.n} shares with eligible quotes. Latest trade ${stamp(view.newest*1000)}.`]
 if(ok)facts.push(`Nifty 50 at ${fmt(q[0])}, ${pct(d)} from the previous close, as of ${stamp(q[2]*1000)}.`)
 const watched=stocks.filter(x=>saved.has(x.sym)).sort((a,b)=>Math.abs(b.r1d)-Math.abs(a.r1d))
 if(watched.length)facts.push(`Of ${watched.length} priced watchlist names, ${breadth(watched).up} advanced. The biggest absolute move was ${watched[0].sym} at ${pct(watched[0].r1d)}.`)
 return {title,sub,sentence,facts}
}
function newsDigest(){
 const fresh=uniqueWire(newsList({...D,news:[...moreNews,...D.news]}))
 events=linkNames(D.screen.rows,fresh)
 stories=rankNews(events)
 for(const x of events)if(bookmarks.has(x.url))archive[x.url]=x
 for(const x of Object.values(archive))if(bookmarks.has(x.url)&&/^https:\/\//.test(x.url)&&!events.some(e=>e.url===x.url))events.push({...x,archived:true})
 if(bookmarks.size)save('archive',archive)
}
const timeFormats=[false,true].map(seconds=>new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{}),timeZone:'Asia/Kolkata'}))
function timeOf(ts,seconds=false){
 return finite(ts)?timeFormats[seconds?1:0].format(ts*1000):'—'
}
const age=ts=>{let a=Math.max(0,Math.floor(Date.now()/1e3-ts));return a<60?a+'s':a<3600?Math.floor(a/60)+'m':a<86400?Math.floor(a/3600)+'h':Math.floor(a/86400)+'d'}
function asOf(x){
 return x?.ts?`${stamp(x.ts*1000)} · ${age(x.ts)} ago`:`${date(D.screen.date,true)} close`
}
function briefDate(){return live?`${date(view.c.session)} · ${timeOf(view.newest,true)} IST`:date(D.screen.date,true)+" close"}
function quoteDetails(){
 const {c,trades,newest,oldest}=view
 return `<h2>Session monitor</h2><p>India · ${c.phase} · ${date(c.day,true)}</p>
 ${tabs(['Latest','Close'],'basis',closeOnly?'Close':'Latest')}
 <p>${quoteError?'The quote service did not respond. ':''}${live?'Breadth and daily movers use the priced subset below.':`Showing the published screen for ${date(D.screen.date)}.`}</p>
 ${live?val('Eligible quotes',trades.length+' / '+D.screen.rows.length):val('Published companies',D.screen.rows.length)}
 ${live?val('Newest trade',timeOf(newest,true)+' IST · '+age(newest)+' ago')+val('Oldest included',timeOf(oldest,true)+' IST · '+age(oldest)+' ago'):val('Prices as of',date(D.screen.date,true)+' close')}
 ${val('Quotes checked',fastFail?'Interrupted':lastMarket?lastMarket+' IST':'—')}${val('Market check',lastPoll||'—')}${val('Screen & fundamentals',date(D.screen.date,true))}${val('Top headline',stamp(events[0].date))}
 <p>Yahoo Finance via Alpha and Tripwire. Delayed, unofficial prices. During trading, new trades for the companies on screen are pushed about once a second, and Radar re-reads every price every 15 seconds. If the push feed is down it checks every 5 seconds. After hours it checks global quotes every 10 seconds and shares every minute. A check may return the same prices. Providers can lag, and sites share recent responses. A quote marked older has gone over 90 seconds without a new trade time. Each symbol has its own trade time. Quotes older than 30 minutes are excluded during trading. After hours, only late-session trades can extend an older close.</p>
 <p>Multi-day returns and technical indicators use the dated screen. Open a company to see its timestamp. Global quotes update independently of the closing screen.</p>
 ${btn('refresh',ic('RefreshCw')+'Refresh all','primary')} ${btn('settings','Sources','soft')}`
}
function instrument(k){
 if(!pack?.tape?.[k]){
 const fx=pack?.reference?.[k]
 return !fx?'<p>Quote unavailable.</p>':`<small>ECB daily reference · ${date(fx.day,true)}</small><h2>${instruments[k]}</h2><div class="big">${fmt(fx.value,4)}</div><p>Intraday quote unavailable. This daily cross rate comes from Alpha’s ECB reference data.</p>`
 }
 const [v,p,t]=pack.tape[k]
 return `<small>Delayed · ${stamp(t*1000)}</small><h2>${instruments[k]}</h2><div class="big">${quote('I'+k,v,fmt(v,currencyDigits(k)),'tape-'+date(t*1000,true),t)} ${price(100*(v/p-1))}</div>${chartSlot(k)}
 ${val('Previous close',fmt(p,currencyDigits(k)))}${val('Change',sign(v-p,currencyDigits(k)))}${val('Last quote',age(t)+' ago')}
 <p>Source · Yahoo Finance via Alpha and Tripwire. Commodity quotes are futures. Feed times may vary.</p>
 ${['NIFTY','INDIAVIX'].includes(k)?btn('metric:'+(k==='NIFTY'?0:1),'Daily history','link'):''}`
}
function brief(){
 const d=live?view.c.session:D.screen.date,showAI=ai?.date===d&&!!ai?.asOf===live&&(!live||Math.abs(view.newest-ai.asOf)<600)
 return `<div class="eyebrow">${ic('Sparkles')} MARKET BRIEF · ${briefDate()}</div><h2 class="storytitle">${esc(current.title)} ${esc(current.sub)}</h2>${explain('brief')}<div id="ai">${showAI?aiCopy(ai):'<small>Based on the figures below</small>'}</div>${current.facts.map(t=>`<p>${esc(t)}</p>`).join('')}${btn('breadth','Check the figures','link')}<h3>Biggest moves</h3>${[dailyMovers(1)[0],dailyMovers(-1)[0]].filter(Boolean).map(x=>stockRow(x,'r1d')).join('')}<h3>In the news</h3>${stories.map(x=>newsRow(x)).join('')}<p>News is ranked by topic and recency. ${live?'Prices are delayed.':'Prices use the dated screen.'} Paper research only.</p>`
}
function aiCopy(v){return '<p class="lead">'+esc(v.text)+'</p><small>'+(v.kind==='written'?'Written by AI from these figures, every number checked':'Selected by Workers AI')+' · '+(v.asOf?stamp(v.asOf*1000):date(v.date))+'</small>'}


const capOrder=(a,b)=>(b.mcap_cr||0)-(a.mcap_cr||0)
function heatRows(n,key,mini){
 // Keep the same names in the same places when one price batch is missing.
 const source=key==='r1d'&&live?view.all:D.screen.rows
 return source.filter(x=>mini||heatSector==='All'||heatSector===x.sector).sort(capOrder).slice(0,n)
}
function tileColor(v){
 if(!finite(v)||!v)return '#2b4a54'
 const shades=v>0?['#204652','#185656','#09655e','#007769']:['#55354c','#72344d','#92334b','#b9254b']
 const m=Math.abs(v)
 return shades[m>=3?3:m>=1.5?2:m>=.5?1:0]
}
const missingPrice=(x,key)=>key==='r1d'&&live&&!x.ts
function heatCell(x,key,mini){
 const missing=missingPrice(x,key),daily=key==='r1d',v=missing?null:x[key]
 const lag=!missing&&daily&&x.ts&&view.c.active&&Date.now()/1000-x.ts>90
 const ts=daily&&x.ts?timeOf(x.ts,true)+' IST':date(D.screen.date)+' close'
 const price=missing?'—':daily?money(x):ru(x.price)
 const change=missing?'—':daily?move(x):pct(v)
 const title=x.name+' · '+(missing?'Awaiting a session quote':ru(x.price)+' · '+pct(v)+' · '+ts)
 const html=`<b>${esc(x.sym)}</b>${mini?'':`<span class="tilePrice">${price}</span>`}<span class="tileMove">${change}</span>${mini?'':`<span class="tileStamp">${missing?'Waiting':lag?'Older · '+timeOf(x.ts):daily&&x.ts?timeOf(x.ts,true):date(D.screen.date)+' close'}</span>`}`
 return {title,html,tile:tileColor(daily&&Math.abs(v)<=.05?0:v)}
}
function heatTiles(n,mini=false){
 const key=mini?'r'+wallPeriod.toLowerCase():heatPeriod
 const items=heatRows(n,key,mini).map((x,i)=>{
  const cell=heatCell(x,key,mini)
  return `<button data-act="stock:${esc(x.sym)}" class="${mini&&i<2?'anchor':''}" style="--tile:${cell.tile}" title="${esc(cell.title)}">${cell.html}</button>`
 })
 return `<div class="mosaic ${mini?'mini':''}">${items.join('')}</div>`
}
const heatLimit=()=>heatN==='All'?Infinity:+heatN
function heatSummary(rows){
 const key=heatPeriod,day=key==='r1d',values=rows.filter(x=>!missingPrice(x,key)&&finite(x[key]))
 // Daily totals use the same neutral band as the market and sector summaries.
 const {n,up,down}=day?breadth(values):{n:values.length,up:values.filter(x=>x[key]>0).length,down:values.filter(x=>x[key]<0).length}
 const newest=day&&live?Math.max(0,...values.map(x=>x.ts)):0
 const status=!navigator.onLine?'Offline':quoteError?'Retrying':closeOnly?'Close view':view.c.phase==='Auction'?'Auction':newest&&view.c.active&&Date.now()/1000-newest>90?'Lagging':live?(view.c.active?'Delayed':'Last trade'):'Published'
 const when=day&&live?newest?date(view.c.session)+' · '+timeOf(newest,true)+' IST':'Waiting for prices':date(D.screen.date)+' close'
 return `<div class="mapStats"><small>${day?status+' · ':''}${when}${day&&lastPoll?' · Checked '+lastPoll:''}</small>
 <div class="mapCounts"><b class="pos">↑ ${up} up</b><b class="neg">↓ ${down} down</b><span>${n-up-down} flat${day?' (±0.05%)':''}</span>${n<rows.length?`<span>${rows.length-n} missing</span>`:''}</div>
 <div class="mapBar" aria-hidden="true"><i style="width:${100*up/(n||1)}%"></i><i style="width:${100*down/(n||1)}%"></i></div></div>`
}
// Keep tile nodes and sector controls mounted. Paint visible quotes first.
let heatFrame
function refreshHeat(){
 cancelAnimationFrame(heatFrame)
 if(heatPeriod!=='r1d')return
 const map=$('.inside .mosaic'),n=heatLimit()
 if(!map)return
 const rows=heatRows(n,'r1d',false),buttons=[...map.children]
 syncWidget('.inside .mapStats',heatSummary(rows))
 if(buttons.length!==rows.length||buttons.some((b,i)=>b.dataset.act!=='stock:'+rows[i].sym)){
  map.outerHTML=heatTiles(n)
  return
 }
 function paint(i){
  const x=rows[i],button=buttons[i],cell=heatCell(x,'r1d',false)
  // A one-paise move can leave the rounded percentage unchanged.
  if(button.title===cell.title&&button.querySelector('.tileStamp')?.textContent.startsWith('Older')===!!(x.ts&&view.c.active&&Date.now()/1000-x.ts>90))return
  button.title=cell.title
  button.style.setProperty('--tile',cell.tile)
  button.innerHTML=cell.html
 }
 if(buttons.length<=150){buttons.forEach((_,i)=>paint(i));return}
 const visible=[],waiting=[]
 buttons.forEach((button,i)=>{
  const box=button.getBoundingClientRect()
  if(box.bottom>=-160&&box.top<=innerHeight+160)visible.push(i)
  else waiting.push(i)
 })
 visible.forEach(paint)
 let start=0
 function batch(){
  if(!map.isConnected||!panel.open)return
  const end=Math.min(waiting.length,start+64)
  while(start<end)paint(waiting[start++])
  if(start<waiting.length)heatFrame=requestAnimationFrame(batch)
 }
 heatFrame=requestAnimationFrame(batch)
}
function mapView(){
 const n=heatLimit()
 return `<div class="lineTop mapTop"><h2>Market heatmap</h2>${heatPeriod==='r1d'?btn('checkPrices',ic('RefreshCw',18)+' Refresh','nightLink','Refresh heatmap prices'):''}</div>
 <div class="heatcontrols">${tabs(['50','150','All'],'heatN',heatN)}${tabs(['1D','1W','1M'],'heatTime',heatPeriod.slice(1).toUpperCase())}</div>
 ${sectorSelect('heatSelect',heatSector)}${heatSummary(heatRows(n,heatPeriod,false))}
 <div class="mapKey"><span>By market cap · ${heatPeriod==='r1d'?'Yahoo Finance / Alpha':'Published returns'}</span><span>−3% <i></i> +3%</span></div>
 ${heatTiles(n)}<p>Stronger colour means a larger move. Times are in IST. Tap a company to see its chart and research.</p>`
}
function sectorSelect(id,s){
 return `<select class="sel" id="${id}" aria-label="Filter sector">${['All',...new Set(D.screen.rows.map(x=>x.sector).filter(Boolean).sort())].map(x=>`<option ${s===x?'selected':''} value="${esc(x)}">${x==='All'?'All sectors':esc(x)}</option>`).join('')}</select>`
}
function scanTime(){
 if(scanClose)return 'Last close · '+date(D.screen.date,true)
 const n=view?.trades.length||0
 if(!n)return (quoteError?'Feed interrupted · ':view.c.active?'Waiting for quotes · ':'')+'Published close · '+date(D.screen.date,true)
 return (quoteError?'Retrying · ':'')+(view.c.active?'Delayed':'Last trades')+' · '+n+'/'+D.screen.rows.length+' · newest '+stamp(view.newest*1000)
}
function scanBasis(){
 return `<div class="scanBasis"><div class="hd">${tabs(['Current','Last close'],'scanBasis',scanClose?'Last close':'Current')}${btn('checkPrices','Refresh','link')}</div><small id="scanStamp">${scanTime()}</small></div>`
}
function scanStock(s){return (scanClose?closeRows:scanPrices).get(s)}
function lineMarkup(x){
 if(!x)return '<small>Price unavailable</small>'
 return money(x)+' '+move(x)+'<small>'+(x.ts?(view.c.active?'Delayed · ':'Last trade · ')+timeOf(x.ts,true)+' IST':date(D.screen.date)+' close')+'</small>'
}
function inlinePrice(s,scan=false){
 return `<span class="inlinePrice" data-price-name="${esc(s)}" data-price-mode="${scan?'scan':'market'}">${lineMarkup(scan?scanStock(s):by.get(s))}</span>`
}
function refreshInlinePrices(){
 for(const el of panel.querySelectorAll('[data-price-name]')){
  const sym=el.dataset.priceName
  const html=lineMarkup(el.dataset.priceMode==='scan'?scanStock(sym):by.get(sym))
  if(el.innerHTML!==html)el.innerHTML=html
 }
 if($('#scanStamp'))$('#scanStamp').textContent=scanTime()
}
function scanView(){
 return `<div class="hd"><h2>Screener</h2>${btn('report:@',snapIcon+'Share list','primary')}</div>${scanBasis()}<small>Fundamentals · ${date(D.screen.date)} close</small>
 ${scanSet?'<div class="subset">'+esc(scanSet.label)+' · '+scanSet.syms.length+' captured '+btn('universeAll','Clear group ×','link')+'</div>':''}
 <div class="chips presets">${Object.keys(presets).map(k=>btn('preset:'+k,k,JSON.stringify(presets[k])===JSON.stringify(rules)?'active':'')).join('')}</div>
 ${sectorSelect('scanSelect',scanSector)}
 <div class="chips">${Object.entries(filters).map(([k,[name]])=>btn('rule:'+k,(rules.includes(k)?ic('Check',14):'')+name,rules.includes(k)?'active':'')).join('')}</div>
 <div class="hd">${btn('saveScan',ic('Bookmark',16)+'Save screen','link')}${btn('loadScan','Load saved','link')}${btn('resetScan','Reset','link')}</div>
 <div class="query">${ic('Search')}<input id="scanName" aria-label="Search results" placeholder="Filter these results" value="${esc(scanName)}"></div>
 <div id="screened">${scanResults()}</div>`
}
function scanResults(){
 const rows=screened()
  return `<div class="hd scanhead"><b>${rows.length} ${rows.length===1?'match':'matches'}</b>${tabs(['Size','Rise','Fall'],'scanSort',scanSort)}</div>`+(rows.length?rows.slice(0,scanLimit).map(scanRow).join('')+(rows.length>scanLimit?btn('scanMore','Load more','soft centered'):''):empty('No matches','Remove one condition or try a wider sector.'))
}
function picker(id,placeholder){
 return `<label class="query">${ic('Search')}<input autocomplete="off" id="${id}" placeholder="${placeholder}" aria-label="${placeholder}"></label><div id="options"></div>`
}
function options(q,id){
 const list=filtered([...by.values()],q).filter(x=>id!=='pickCompare'||!basket.includes(x.sym)).sort((a,b)=>Number(b.sym===q.toUpperCase())-Number(a.sym===q.toUpperCase())||capOrder(a,b)).slice(0,6)
 return list.map(x=>btn((id==='pickCompare'?'addCompare':id==='pickAlert'?'target':'lot')+':'+x.sym,symTitle(x.sym)+ic('Plus'),'keyrow')).join('')||'<p>No matching companies.</p>'
}
function compare(){
 const a=basket.map(s=>by.get(s)).filter(Boolean)
 const metrics=[['Price',x=>money(x)],['Time · IST',x=>x.ts?timeOf(x.ts):date(D.screen.date)],['1 day',x=>move(x)],['1 month',x=>price(x.r1m)],['1 year',x=>price(x.r1y)],['P/E',x=>fmt(x.pe,1)],['ROCE',x=>finite(x.roce)?fmt(x.roce,1)+'%':'—'],['RSI',x=>fmt(x.rsi,1)],['vs 200D',x=>x.sma200>0?price((x.price/x.sma200-1)*100):'—'],['vs 52W high',x=>x.high52>0?price((x.price/x.high52-1)*100):'—'],['Rules',x=>all.filter(o=>o.sym===x.sym).reduce((n,z)=>n+z.engines.length,0)]]
 return `<h2>Compare companies</h2><small>Choose up to three. Tap a symbol to open it.</small>${a.length<3?picker('pickCompare','Add a company'):''}
 ${a.length?`<div class="matrix"><table><thead><tr><th>Metric</th>${a.map(x=>`<th>${btn('drop:'+x.sym,ic('X',15),'ib','Remove '+x.sym)}${btn('stock:'+x.sym,esc(x.sym),'link')}</th>`).join('')}</tr></thead><tbody>${metrics.map(([k,fn])=>`<tr><td>${k}</td>${a.map(x=>`<td>${fn(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:''}
 ${a.length<3?`<h3>${saved.size?'Watchlist & large caps':'Largest companies'}</h3>`+[...new Set([...saved,...D.screen.rows.slice().sort(capOrder).map(x=>x.sym)])].filter(s=>by.has(s)&&!basket.includes(s)).slice(0,5).map(s=>btn('addCompare:'+s,symTitle(s)+ic('Plus'),'keyrow')).join(''):''}
 <p>Daily change uses each displayed price. Multi-day returns and reference levels are from ${date(D.screen.date)}. Rules count latest daily and weekly listings.</p>`
}
function conditions(items=alerts){
 return items.map(a=>`<div class="condition">${btn('stock:'+a.sym,`<span>${esc(a.sym)} · ${a.side==='Above'?'≥':'≤'} ${ru(a.target)}<small>${a.hit?'Reached '+ru(a.px)+' · '+stamp(a.hit*1000):'Watching · '+ru(by.get(a.sym)?.price)}</small></span>`,a.hit?'pos':'')}${btn('removeAlert:'+a.id,ic('Trash2',17),'ib','Delete alert for '+a.sym)}</div>`).join('')
}
function alertView(){
 return `<h2>Price alerts</h2><p>One-time checks while Radar is open and visible. Only new session trades up to 20 minutes old can trigger. No background notifications.</p>
 ${picker('pickAlert','Search for a company')}${conditions()||'<p>Set a level to watch from any company.</p>'}`
}
function target(s){
 let x=by.get(s)
 return `${symTitle(s)}<h2>Price alert</h2><p>${inlinePrice(s)}</p>${tabs(['Above','Below'],'direction',side)}
 <label class="field">Price level in ₹<input type="number" min="0.01" step="0.01" id="target" inputmode="decimal" placeholder="${fmt(x.price).replaceAll(',','')}"></label>
 ${btn('arm:'+s,'Set alert','primary')}<p>Checks the next reported trades at or ${side.toLowerCase()} your level while Radar is open. Delayed prices can miss moves. No background notifications.</p>`
}
function walletNow(){
 const a=walletValue(lots,by,live)
 if(a.full&&!live)a.delta=dayChange(a.list)
 a.caption=!a.list.length?'Add your first holding':!a.full?(live?a.current:a.n)+'/'+a.list.length+' priced · total withheld':
  live?(quoteError?'Retrying · ':'')+(view.c.active?'Delayed':'Last trades')+' · oldest '+stamp(a.oldest*1000):'Close · '+date(D.screen.date,true)
 return a
}
function walletBody(){
 const a=walletNow()
 if(!a.list.length)return '<p>Track your own positions with quantity and average cost. No broker connection.</p>'
 return `<small>${a.caption}</small>
 ${a.full?`<div class="big">${quote('portfolio-total',a.value,ru(a.value),live?view.c.session:'close',a.oldest||0)} ${price(a.percent)}</div>
 ${val('Day change',pnl(a.delta))}${val('Cost',ru(a.cost))}${val('Unrealised P&L',pnl(a.profit))}`:'<p>Waiting for comparable prices for every holding. Individual marks are shown below.</p>'}
 ${a.list.map(p=>`<div class="position">${btn('lot:'+p.sym,`<span><b>${esc(p.sym)}</b><small>${p.qty} × ${ru(p.avg)} cost</small>${p.x?lineMarkup(p.x):'<small>Quote unavailable</small>'}</span><span>${ru(p.mark)}<small class="${color(p.change)}">${pnl(p.change)}</small></span>`,'keyrow')}${a.full?`<i style="width:${a.value?100*p.mark/a.value:0}%"></i>`:''}</div>`).join('')}`
}
function portfolio(){
 return `<small>Paper · Open holdings · Before costs</small><h2>My portfolio</h2>
 <div id="walletNow">${walletBody()}</div>
 ${picker('pickLot','Add or edit a holding')}<p>Tap a position to edit it. Totals exclude dividends, taxes and fees. Blue bars show portfolio weight.</p>`
}
function lot(s){
 const x=by.get(s),p=lots[s]
 return `${symTitle(s)}<h2>${p?'Edit':'Add'} holding</h2><p>Paper portfolio · ${inlinePrice(s)}</p>
 <label class="field">Quantity<input id="quantity" inputmode="numeric" type="number" min="1" value="${p?.qty||''}"></label>
 <label class="field">Average cost in ₹<input id="cost" type="number" min=".01" step=".01" inputmode="decimal" value="${p?.avg||x?.price||''}"></label>
 <div class="line">${btn('storeLot:'+s,'Save holding','primary')}${p?btn('deleteLot:'+s,'Remove','soft'):''}</div>`
}


function why(x){const m=x.r1d,a=x.atr_pct,s=sect?.find(o=>o.name===x.sector),p=[]
if(finite(m)&&a>0)p.push(Math.abs(m)>=1.5*a?(Math.abs(m)/a).toFixed(1)+'× its usual daily range':Math.abs(m)<.5*a?'a quiet move':'a usual-sized move')
if(finite(m)&&s)p.push(Math.abs(m-s.median)<=Math.max(.5,a*.4||0)?'in line with '+esc(s.name)+' ('+pct(s.median)+')':pct(m-s.median)+' against '+esc(s.name)+' ('+pct(s.median)+')')
return p.length?'<p class="why">'+p.join(' · ')+'</p>':''}
function quoteDOM(x){return `<div class="big">${money(x)} ${move(x)}</div>${why(x)}<small>${esc(x.sector)} · ${asOf(x)}</small>`}
function toolsFor(s){
 return `<div class="stockactions">${btn('target:'+s,ic('Bell',16)+'Alert','soft')}${btn('addCompare:'+s,ic('Scale',16)+'Compare','soft')}${btn('lot:'+s,ic('Wallet',16)+'Holding','soft')}</div>`
}
// The family's one chart (power-chart.mjs, built from sites/packages/ui): fetched the first time a chart is on screen.
let kit=null,stockChart=null,indexChart=null
const chartKit=()=>{extraStyles();return kit??=import('./power-chart.mjs').catch(e=>{kit=null;throw e})}
const chartKeys={layersKey:'rd:chart-layers-v1',styleKey:'rd:chart-style-v1'}
const chartGone=act=>`<p class="nochart">The chart could not load. ${btn(act,'Retry','link')}</p>`
async function loadChart(s){
 const box=$('#history')
 if(!box)return
 stockChart?.chart.destroy();stockChart=null
 try{
 const k=await chartKit()
 if(!box.isConnected)return
 const host=document.createElement('div'),x=by.get(s)
 box.replaceChildren(host)
 stockChart={s,chart:k.mountChart(host,{name:s,size:'sheet',range:'1D',load:k.priceLoader(s),live:x?.ts?{px:x.price,t:x.ts}:null,defaultLayers:['levels','markers'],...chartKeys})}
 }catch{box.innerHTML=chartGone('retryChart:'+s)}
 loadPaper(s)
}
// What the two paper books did with this share, under its chart, with every fill marked on it.
let paperView=null
async function loadPaper(s){
 const box=$('#paper')
 if(!box)return
 try{
 const k=await chartKit(),got=await k.fetchPositions(s,AbortSignal.timeout(12000))
 if(!box.isConnected)return
 paperView={s,k,...got};drawPaper()
 if(stockChart?.s===s)stockChart.chart.update({...k.positionLayers(got.list),levelsLabel:'Entry and exit',markersLabel:'Paper buys and sells'})
 }catch{if(box.isConnected)box.innerHTML='<h3 class="pp-h">Paper position</h3><p class="pp-none">The paper books did not answer. '+btn('retryPaper:'+s,'Retry','link')+'</p>'}
}
function drawPaper(){
 const box=$('#paper'),p=paperView,x=by.get(p?.s)
 if(!box?.isConnected||!p)return
 p.k.paintPosition(box,p.k.positionHtml(p.list,{live:x?.ts?{px:x.price,t:x.ts}:null},p.missing))
}
function followChart(s){
 const x=by.get(s)
 if(stockChart?.s===s&&x?.ts&&stockChart.last!==x.ts){stockChart.last=x.ts;stockChart.chart.update({live:{px:x.price,t:x.ts}});if(paperView?.s===s)drawPaper()}
}
// Leave the active input, chart scrubber or drag target in place while prints change.
function refreshReadings(){
 if(page==='home'){
  syncWidget('main .scopeRead',scopeRead())
 }
 if(page==='markets'){
  syncWidget('main .folio',folio())
  const label=$('main .pagehead p')
  if(label&&period==='r1d')label.textContent='Prices · '+briefDate()
 }
 for(const el of document.querySelectorAll('main .figure[data-quote^="₹"],main .figure[data-quote^="%"]')){
  const id=el.dataset.quote,x=by.get(id.slice(1))
  if(!x||el.closest('.mosaic')||!el.isConnected)continue
  if(el.dataset.v===String(id[0]==='₹'?x.price:x.r1d)){el.dataset.ts=x.ts||0;continue}
  if(id.startsWith('₹'))el.outerHTML=money(x)
  else if(el.parentElement.matches('.num'))el.parentElement.outerHTML=move(x)
 }
}
function updateBody(){
 if(panel.open){
 const [k,v]=focusList.at(-1)||[]
 if(k==='report')noticeQuote()
 refreshInlinePrices()
 // Keep the editor, picker, keyboard and current draft intact during a refresh.
 if(k==='portfolio'&&$('#walletNow')){
  const active=document.activeElement?.dataset.act
  $('#walletNow').innerHTML=walletBody()
  if(active?.startsWith('lot:'))[...panel.querySelectorAll('#walletNow button')].find(b=>b.dataset.act===active)?.focus({preventScroll:true})
 }
 if(k==='compare'&&$('.inside .matrix')&&!$('.inside .matrix').contains(document.activeElement)){
  const buf=document.createElement('div')
  buf.innerHTML=compare()
  const matrix=$('.inside .matrix'),next=buf.querySelector('.matrix')
  if(next){const left=matrix.scrollLeft;matrix.innerHTML=next.innerHTML;matrix.scrollLeft=left}
 }
 const sym=$('#companyQuote')?.dataset.sym
 if(sym&&by.has(sym)){$('#companyQuote').innerHTML=quoteDOM(by.get(sym));if($('#mixdetail'))$('#mixdetail').innerHTML=mixDetail(sym);followChart(sym)}
 const partial=['scan','search','heat'].includes(k)
 const refresh=['journalQ','leaderList','clock','alerts','bin','blend','instrument','quotes','breadth','pulse','since'].includes(k)||k==='brief'&&v===sessionDay()&&!panel.querySelector('details[open]')
 if(partial||refresh&&!panel.querySelector('input:focus,textarea:focus,select:focus')&&!panel.querySelector('#options:not(:empty)')&&!$('#feedback')?.textContent){
 const scroll=panel.scrollTop,offset=panel.querySelector('.matrix')?.scrollLeft||0
 const active=document.activeElement.dataset.act
 if(k==='heat'&&$('.inside .mosaic'))refreshHeat()
 else if(k==='instrument')patchSheet(detail(k,v))
 else if(k==='scan'&&$('#screened')){
  $('#screened').innerHTML=scanResults()
  $('#scanStamp').textContent=scanTime()
 }else if(k==='search'&&$('#lookup'))$('#results').innerHTML=searchhits($('#lookup').value)
 else $('.inside').innerHTML=detail(k,v)
 panel.scrollTop=scroll
 if($('.matrix'))$('.matrix').scrollLeft=offset
 if(active)[...panel.querySelectorAll('button')].find(b=>b.dataset.act===active)?.focus({preventScroll:true})
 }
 // Keep the page underneath the sheet current. Never move focus into inert content.
 }
 if(gesture||dragCard||chartBusy()||!panel.open&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){
 refreshReadings()
 if(page==='markets'&&document.activeElement.id==='find')reloadList()
 delayedDraw=true;return
 }
 delayedDraw=false
 const at=window.scrollY
 const root=$('main'),wrap=document.createElement('div')
 if(!panel.open&&indexChart?.host.isConnected){if(indexChart.host.contains(document.activeElement))indexChart.back=document.activeElement;indexChart.host.remove()}
 const focused=root.contains(document.activeElement)&&document.activeElement.dataset.act
 scopeView?.host.remove()
 wrap.innerHTML=bodyContent()
 setTimeout(mountPnl)
 const parts=[...root.children]
 if(parts.length!==wrap.children.length)root.replaceChildren(...wrap.childNodes)
 else [...wrap.children].forEach((node,i)=>{
 if(node.innerHTML!==parts[i].innerHTML){
 if(node.matches('.todayGrid')&&parts[i].matches('.todayGrid')&&node.children.length===parts[i].children.length){
 const old=[...parts[i].children]
 ;[...node.children].forEach((child,j)=>{if(child.outerHTML!==old[j].outerHTML)old[j].replaceWith(child)})
 }else if(node.matches('.termgrid')&&parts[i].matches('.termgrid')){
 const old=parts[i]
 const wall=old.querySelector('.wall'),incoming=node.querySelector('.wall')
 if(!wall||!incoming){old.replaceWith(node);return}
 if(patchMap(wall.querySelector('.mosaic'),incoming.querySelector('.mosaic')))wall.querySelector('.tlabel').innerHTML=incoming.querySelector('.tlabel').innerHTML
 else wall.replaceWith(incoming)
 const journal=old.querySelector('.activity'),fresh=node.querySelector('.activity')
 if(!journal||!fresh){old.replaceWith(node);return}
 if(journal.innerHTML!==fresh.innerHTML)journal.replaceWith(fresh)
 }else if(node.matches('.stackgrid')&&parts[i].matches('.stackgrid')){
 const prev=parts[i]
 if(node.children.length!==prev.children.length){prev.replaceWith(node);return}
 ;[...node.children].forEach((n,j)=>{if(!prev.children[j].querySelector('.leaving')&&n.innerHTML!==prev.children[j].innerHTML)prev.children[j].replaceWith(n)})
 }else parts[i].replaceWith(node)
 }
 })
 if(focused)[...root.querySelectorAll('button')].find(o=>o.dataset.act===focused)?.focus({preventScroll:true})
 placeIndex();placeScope();indexChart?.back?.focus({preventScroll:true});if(indexChart)indexChart.back=null
 window.scrollTo(0,at)
 motion.mount();voiceIcon()
}
function bodyContent(){
 const pages={home:nextHome,markets,strategies,news:newsPage,watch}
 return pages[page]()
}
// A slow breadth request must not hold up index, FX and large-cap changes.
async function priceRequest(channel){
 const read=()=>fetch('/api/'+channel,{cache:'no-store',signal:AbortSignal.timeout(12000)})
 let r=await read()
 if([502,503,504].includes(r.status)&&!document.hidden){
 await new Promise(done=>setTimeout(done,450))
 if(!document.hidden)r=await read()
 }
 if(!r.ok)throw Error('Quote service unavailable')
 const q=await r.json()
 if(!q.quotes||!q.tape)throw Error('Incomplete price packet')
 return q
}
function acceptPrices(q,full,manual=false){
 const oldStatus=quoteError,previous=by,prior=pack
 if(q){
 pack=reconcile(pack,q,full)
 const time=Date.now()
 lastMarket=timeOf(time/1000,true)
 fastFail=!Object.keys(q.tape).length
 if(full){
 lastFull=lastTapeCheck=time;lastPoll=lastMarket+' IST'
 quoteError=!navigator.onLine||!(q.count>0)
 }
 if(!full&&!clock().active){refreshSurface(false);fxCold=fastFail;return}
 const next=checkTargets(alerts,pack.quotes)
 const hits=next.filter((a,i)=>!alerts[i].hit&&a.hit)
 if(hits.length){if(!reduced())navigator.vibrate?.([22,40,22]);alerts=next;save('alerts',alerts);toast(hits.map(z=>z.sym+' reached '+ru(z.px)).join(' · '))}
 }else quoteError=true
 if(!manual&&prior&&oldStatus===quoteError&&!view.c.active&&!clock().active&&view.c.session===D.screen.date){refreshSurface(false);return}
 mergeQuotes()
 if(!manual&&!oldStatus&&!quoteError&&!alerts.some(a=>a.hit&&Date.now()/1000-a.hit<12))notifyMoves(previous)
 fxCold=fxCold||oldStatus||quoteError
 refreshSurface()
 fxCold=quoteError
 if(manual)toast(quoteError?'Quote feed unavailable':live?`${bre.n} quotes · latest ${timeOf(view.newest,true)} IST`:`Showing ${date(D.screen.date)} close`)
}
async function poll(manual=false){
 if(!production||document.hidden||!navigator.onLine)return
 if(pendingQuotes){if(manual)toast('Already checking prices…');return}
 pendingQuotes=true
 if(manual)toast('Checking prices…')
 const fallback=clock().active?setTimeout(pollTape,2000):null
 let q
 try{q=await (startupQuote||priceRequest('session'))}catch{}
 finally{startupQuote=null;clearTimeout(fallback);pendingQuotes=false}
 acceptPrices(q,true,manual)
 if(!q||fastFail)pollTape()
}
async function freshNews(manual=false){
 if(!production||checkingNews||document.hidden)return
 checkingNews=true;newsStatus='loading';refreshHealth()
 try{
 const r=await fetch('/api/headlines',{cache:'no-store',signal:AbortSignal.timeout(17000)})
 const items=await r.json()
 if(!r.ok||!items.length)throw Error()
 newsStatus='ok'
 if(!manual&&JSON.stringify(items)===JSON.stringify(moreNews))return
 moreNews=items
 if(panel.open)pendingNews=true
 else{newsDigest();updateBody()}
 save('newsCache',items)
 if(manual)toast('Latest headline · '+stamp(items[0].date))
 }catch{newsStatus='error';if(manual)toast('Using saved headlines')}finally{checkingNews=false;refreshHealth()}
}
function resume(){
 if(panel.open)return
 if(pendingNews){newsDigest();pendingNews=false;delayedDraw=true}
 if(delayedDraw)updateBody()
}
function feedback(message){
 const f=$('#feedback')
 if(f){f.textContent=message;setTimeout(()=>{if(f.textContent===message)f.textContent=''},3200)}
 else toast(message)
}
function changeSelection(s){
 if(!by.has(s))return
 if(!basket.includes(s)){
 if(basket.length===3){show('compare');feedback('Remove a company to free a slot.');return}
 basket.push(s);save('compare',basket)
 }
 if(focusList.at(-1)?.[0]==='compare')show('compare','',true)
 else show('compare')
}
function editDesk(k,v){
 if(terminalAction(k,v))return true
 if(stackAction(k,v))return true
 const redraw=(page,arg)=>{let y=panel.scrollTop;show(page,arg,true);panel.scrollTop=y}
 const rescan=()=>{scanLimit=25;redraw('scan')}
 switch(k){
 case 'guard':case 'scope':case 'clearLab':
 if(k==='clearLab'){guards=[];scope='All'}
 else if(k==='guard')guards=guards.includes(v)?guards.filter(g=>g!==v):[...guards,v]
 else scope=v
 save('guards',guards);save('scope',scope);$('.fusion').outerHTML=ruleLab();break
 case 'focus':if(panel.open)closePanel();widgetsOn=true;marketTab='Indices';selected.market='chart';focusKey=v;go('markets');$('.pack')?.scrollIntoView({block:'center'});break
 case 'checkPrices':poll(true);break
 case 'check':poll(true);freshNews();sync(true);break
 case 'freshNews':if(production)freshNews(true);else sync(true);break
 case 'basis':closeOnly=v==='Close';mergeQuotes();render();show('clock','',true);break
 case 'heatN':heatN=v;redraw('heat');break
 case 'heatTime':heatPeriod='r'+v.toLowerCase();redraw('heat');break
 case 'movers':movers=v;$('.leaderboard').outerHTML=moverPanel();$('.leaderboard .active').focus({preventScroll:true});break
 case 'rule':rules=rules.includes(v)?rules.filter(k=>k!==v):[...rules,v];rescan();break
 case 'preset':rules=[...presets[v]];scanName='';scanSector='All';rescan();break
 case 'scanBasis':{
  scanClose=v==='Last close'
  const [key,arg]=focusList.at(-1)
  if(key==='candidate'){
   refreshInlinePrices()
   for(const b of panel.querySelectorAll('[data-act^="scanBasis:"]')){
    const on=b.dataset.act==='scanBasis:'+v
    b.setAttribute('aria-pressed',String(on));b.classList.toggle('active',on)
   }
   if($('#scanStamp'))$('#scanStamp').textContent=scanTime()
  }else redraw(key,arg)
  panel.querySelector('.scanBasis button.active')?.focus({preventScroll:true})
  break
 }
 case 'scanMore':scanLimit+=25;$('#screened').innerHTML=scanResults();break
 case 'scanSort':scanSort=v;$('#screened').innerHTML=scanResults();break
 case 'resetScan':scanSet=null;rules=[];scanName='';scanSector='All';scanSort='Size';rescan();break
 case 'saveScan':if(save('screen',{rules,scanSector,scanSort,scanName,scanSet}))feedback('Screen saved on this device');break
 case 'loadScan':{
 const z=read('screen',null)
 if(!z){feedback('Save a screen first');break}
 ;({rules,scanSector,scanSort,scanName,scanSet=null}=z);rescan();break}
 case 'drop':basket=basket.filter(x=>x!==v);save('compare',basket);redraw('compare');break
 case 'addCompare':changeSelection(v);break
 case 'direction':{side=v;const value=$('#target').value;redraw('target',focusList.at(-1)[1]);$('#target').value=value;break}
 case 'arm':{
 const target=Number($('#target').value)
 if(!finite(target)||target<.01||target>1e10){feedback('Enter a valid price in rupees');break}
 if(alerts.some(a=>!a.hit&&a.sym===v&&a.side===side&&a.target===target)){feedback('This level is already set');break}
 if(alerts.filter(a=>!a.hit).length>=20){feedback('Remove an active alert before adding another. The limit is 20.');break}
 alerts.unshift({id:Date.now(),sym:v,target,side,since:Date.now()})
 saved.add(v);save('saved',[...saved]);save('alerts',alerts);render();show('alerts','',true);break}
 case 'removeAlert':alerts=alerts.filter(a=>a.id!==+v);save('alerts',alerts);redraw('alerts');render();break
 case 'storeLot':case 'deleteLot':{
 if(k==='storeLot'){
 let qty=Number($('#quantity').value),avg=Number($('#cost').value)
 if(!Number.isSafeInteger(qty)||qty<1||!finite(avg)||avg<.01||avg>1e10){feedback('Use a whole quantity and a positive cost');break}
 lots[v]={qty,avg}
 }else delete lots[v]
 save('lots',lots);render();show('portfolio','',true);break}
 case 'retryIndex':indexChart=null;placeIndex();break
 case 'retryChart':loadChart(v);break
 case 'retryPaper':loadPaper(v);break
 default:return false
 }
 return true
}
document.addEventListener('change',e=>{
 if(e.target.id==='heatSelect'){heatSector=e.target.value;show('heat','',true)}
 if(e.target.id==='scanSelect'){scanSector=e.target.value;show('scan','',true)}
})
document.addEventListener('input',e=>{
 const {id,value}=e.target
 if(['pickCompare','pickLot','pickAlert'].includes(id))$('#options').innerHTML=options(value,id)
 if(id==='scanName'){scanName=value;scanLimit=25;$('#screened').innerHTML=scanResults()}
})
panel.addEventListener('close',()=>{if(!panel.open){focusList=[];resume()}})



let focusKey='NIFTY',mix=[],fxCold=false,lastMarket='',lastTapeCheck=0,fastBusy=false,fastFail=false,dragging=false,lastFull=0
const scaleKeys=['NIFTY','INDIAVIX']
function quote(key,v,text,basis,ts=0){
 if(!finite(v))return '—'
 return `<span class="figure" data-quote="${esc(key)}" data-v="${v}" data-basis="${esc(basis)}" data-ts="${ts}" data-visible="${esc(text)}">${esc(text)}</span>`
}
function money(x){return quote('₹'+x.sym,x.price,ru(x.price),x.ts?'session-'+view.c.session:'recorded',x.ts)}
function move(x){
 if(!x)return '—'
 return `<span class="num ${color(x.r1d)}">${quote('%'+x.sym,x.r1d,pct(x.r1d),x.ts?'session-'+view.c.session:'recorded',x.ts)}</span>`
}
function collect(root=document){
 const previous=new Map()
 for(const el of root.querySelectorAll('[data-quote]')){
 const {quote,v,visible,basis,ts}=el.dataset
 previous.set(quote,{v,visible,basis,ts})
 }
 return previous
}
function light(previous,root=document){
 if(reduced()||fxCold||document.hidden||!previous)return
 // Read layout once before starting any digit rolls or tile glows.
 const visible=[]
 for(const el of root.querySelectorAll('[data-quote]')){
 const d=el.dataset,p=previous.get(d.quote)
 if(!p||p.visible===d.visible||+p.ts>+d.ts||d.basis==='recorded')continue
 const cue=nextCue({v:+p.v,basis:p.basis,text:p.visible},{v:+d.v,basis:d.basis,text:d.visible})
 if(!['up','down'].includes(cue))continue
 const rect=el.getBoundingClientRect()
 if(!rect.width||rect.top>innerHeight+40||rect.bottom<0)continue
 visible.push({el,d,p,cue})
 }
 for(const {el,d,p,cue} of visible){
 const step=new Map(rollDiff(p.visible,d.visible).map(x=>[x.fromEnd,x]))
 const chars=[...d.visible]
 if((mode!=='calm'||el.closest('.indexTile,.folio,#companyQuote'))&&step.size){
 el.innerHTML=chars.map((c,i)=>{
 const n=step.get(chars.length-i-1)
 return n?`<span aria-hidden="true" class="digit"><span>${n.from}</span><span>${n.to}</span></span>`:esc(c)
 }).join('')
 }
 el.setAttribute('role','img');el.setAttribute('aria-label',d.visible+', '+cue)
 const value=d.visible
 el.classList.remove('up','down')
 el.classList.add('glint',cue)
 const tile=el.closest('.mosaic button')
 if(tile&&mode!=='calm'&&(!tile.querySelector('.tilePrice')||d.quote.startsWith('₹')))tile.animate([{boxShadow:'inset 0 0 0 2px '+(cue==='up'?'#94ffdf':'#ffabb6')+',inset 0 0 25px #ffffff40'},{boxShadow:'inset 0 0 0 0 transparent'}],{duration:770,easing:'ease-out'})
 setTimeout(()=>{if(el.isConnected&&el.dataset.visible===value&&el.classList.contains(cue)){
 el.textContent=d.visible;el.classList.remove('glint',cue);el.removeAttribute('role');el.removeAttribute('aria-label')
 }},CUE_MS+90)
 }
}
function currencyDigits(k){return ['USDINR','MYRINR','USDMYR'].includes(k)&&pack?.tape?.[k]?.[0]!==+pack?.tape?.[k]?.[0]?.toFixed(2)?4:2}

const chartSlot=k=>`<div class="chartSlot" data-key="${k}"></div>`
// The sheet's chart when a sheet is open, else the Markets card's.
const openSlot=()=>panel.open?$('#panel .chartSlot'):$('.vista .chartSlot')
function chartMain(){
 if(!pack?.tape?.[focusKey]&&!scaleKeys.includes(focusKey))focusKey='NIFTY'
 const k=focusKey,q=pack?.tape?.[k]
 const options=Object.keys(instruments).filter(x=>pack?.tape?.[x]||scaleKeys.includes(x))
 const selector=`<label class="selector">${esc(instruments[k])}${ic('ChevronDown',16)}<select aria-label="Chart instrument" id="symbolChoice">${options.map(o=>`<option value="${o}" ${k===o?'selected':''}>${instruments[o]}</option>`).join('')}</select></label>`
 return `<section class="card vista"><div class="chartbar">${selector}${btn(q?'instrument:'+k:'metric:'+(k==='NIFTY'?0:1),'Details '+ic('SquareArrowOutUpRight',13),'link')}</div>${chartSlot(k)}</section>`
}
// One session of an index or instrument, from the tape Radar already holds.
function indexDay(k){
 const q=pack?.tape?.[k],line=sessionLine(pack?.lines?.[k],q)
 return line.length>1?{t:line.map(p=>p[0]),c:line.map(p=>p[1]),prev:q?.[1]??null}:null
}
async function indexPrices(kit,k,set,signal){
 if(set==='day'){for(let n=0;n<20&&!indexDay(k)&&!signal.aborted;n++)await new Promise(r=>setTimeout(r,300));return indexDay(k)}
 const s=await kit.fetchHistory('^'+k,set,signal).catch(()=>null)
 if(s||!scaleKeys.includes(k))return s
 // Offline, the closes Radar carries still draw a line.
 const own=dailyLine(D.bar.history,k==='NIFTY'?'nifty':'vix',pack?.tape?.[k])
 return own.length>1?{t:own.map(p=>p[0]),c:own.map(p=>p[1])}:null
}
// The page is written again on every refresh; the chart is not. Its element is kept and set back into the new slot.
async function placeIndex(){
 const slot=openSlot()
 if(!slot)return
 const k=slot.dataset.key
 if(indexChart?.key===k){if(indexChart.host.parentElement!==slot)slot.replaceChildren(indexChart.host);return}
 indexChart?.chart?.destroy()
 const mine=indexChart={key:k,host:document.createElement('div')}
 slot.replaceChildren(mine.host)
 try{
 const kit=await chartKit()
 if(indexChart!==mine)return
 const flow=k.startsWith('flow:')?metrics[+k.slice(5)][1]:null
 if(flow){mine.chart=kit.mountChart(mine.host,{name:metrics[+k.slice(5)][0],size:'sheet',unit:'value',data:{full:{t:flow.map((v,i)=>Date.parse(D.flows[i].date)/1000+36000),c:flow}},format:v=>pnl(v)+' Cr',axis:v=>fmt(v,0),seriesLabel:'Net, that day'});return}
 const day=indexDay(k)
 mine.chart=kit.mountChart(mine.host,{name:instruments[k],size:'sheet',range:'1D',basis:'',format:v=>fmt(v,currencyDigits(k)),data:day?{day}:{},load:(set,signal)=>indexPrices(kit,k,set,signal),live:indexLive(k),...chartKeys})
 }catch{if(indexChart===mine)mine.host.innerHTML=chartGone('retryIndex')}
}
const indexLive=k=>{const q=pack?.tape?.[k];return q?{px:q[0],t:q[2]}:null}
// A sheet with a live chart: only the lines that changed are written again.
function patchSheet(html){
 const box=$('.inside'),buf=document.createElement('div');buf.innerHTML=html
 const old=[...box.children],next=[...buf.children]
 if(old.length!==next.length){box.innerHTML=html;return}
 next.forEach((n,i)=>{if(!n.matches('.chartSlot')&&n.outerHTML!==old[i].outerHTML)old[i].replaceWith(n)})
}
function followIndex(){
 const c=indexChart,q=pack?.tape?.[c?.key]
 if(!c?.chart||!q||c.last===q[2]+':'+q[0]||!c.host.isConnected)return
 c.last=q[2]+':'+q[0]
 const day=indexDay(c.key)
 c.chart.update({live:indexLive(c.key),...day?{data:{day}}:{}})
}
const chartBusy=()=>dragging||!!indexChart?.host.querySelector('dialog[open]')
new MutationObserver(()=>{const slot=openSlot();if(slot&&!slot.firstChild)placeIndex()}).observe(document.body,{childList:true,subtree:true})
panel.addEventListener('close',()=>placeIndex())

function distributionView(){
 const groups=distribution(stocks),peak=Math.max(...groups,1)
 return `<div class="histogram">${groups.map((count,i)=>{
 const label=rangeLabel(i)
 return `<button data-act="bin:${i}" aria-label="${esc(label)} · ${count} companies" title="${esc(label)} · ${count}" ${count?'':'disabled'}><i style="--bar:${Math.max(count?5:1,count/peak*100)}%;--str:${Math.min(1,.55+count/peak*.45)}"></i></button>`
 }).join('')}</div>`
}
function rangeLabel(i){
 const dir=i<8?'Down':'Up',j=Math.abs(i-8)
 return j===0?'Flat ±0.05%':dir+' '+(j===8?'over 3.5%':(j===1?'0.05':(j-1)*.5)+' to '+j*.5+'%')
}
function binView(i){
 const rows=stocks.filter(x=>finite(x.r1d)&&bin(x.r1d)===i).sort(capOrder)
 return `<small>${briefDate()} · ${rows.length} stocks</small><h2>${rangeLabel(i)}</h2>`+rows.map(x=>stockRow(x,'r1d')).join('')
}


function mixRow(o){
 const x=o.x
 return `<div class="mixrowitem">${btn('stock:'+x.sym,symTitle(x.sym)+`<span class="blendrank"><b>${fmt(o.rank,1)}</b><i style="--score:${o.rank}%"></i></span>`+`<span class="num">${money(x)}</span>`+move(x))}${star(x.sym)}</div>`
}
function blending(){
 return `${paper}<h2>Quality × Momentum</h2><p>Research screen · No tested return.</p><small>${briefDate()} · ${mix.length} ranked</small><p>Companies passing both sets of conditions, ordered by momentum rank. Tap one to inspect its checks.</p>${btn('method','Calculation and limits','link')}<div class="blendrows">${mix.filter(o=>o.pass).map(mixRow).join('')||'<p>No companies passed.</p>'}</div>`
}
function methodology(){
 return `${paper}<h2>How the screen works</h2><p>Radar combines selected checks from Rulebook and Tripwire. It is a research screen with no paper trades or tested return.</p>
 <h3>01 · Weekly quality filters</h3><p>Non-financial companies with published market cap of at least ₹2,000 crore, return on capital of at least 20% and a price above the 200-day average.</p>
 <h3>02 · Daily momentum</h3><p>We rank the full eligible universe by one-year return excluding the most recent month. Only positive momentum in the top 10% passes. Missing inputs are excluded.</p>
 <h3>03 · Order of results</h3><p>70% of momentum percentile plus 30% of the percentile for proximity to the 52-week high. A higher rank shows relative strength within this sample. It is not a probability of profit.</p>
 <p>Prices and ranks can change during the day. Market cap, returns, highs, averages and accounting data come from ${date(D.screen.date)}. The original screens have additional checks and independent run dates.</p>
 ${btn('gate','Swing market gate','soft')}`
}
function mixDetail(s){
 const o=mix.find(y=>y.x.sym===s)
 if(!o)return '<p>Outside the eligible universe or missing an input.</p>'
 return `${val('Combined rank',fmt(o.rank,1)+' / 100')}${val('ROCE ≥ 20%',fmt(o.x.roce,1)+'%')}${val('Above 200-day average',o.x.price>o.x.sma200?'Yes':'No')}${val('12–1 momentum',pct(o.mom))}${val('Momentum percentile',fmt(o.momentum,1))}${val('Distance from 52W high',pct(o.near))}${btn('method','How the rank works','link')}`
}
function nextHome(){return deskHome()}
function syncWidget(selector,html){
 const out=$(selector)
 if(!out||!html||out.contains(document.activeElement)&&document.activeElement.matches('input, select, textarea'))return
 const buf=document.createElement('div')
 buf.innerHTML=html
 const fresh=buf.firstElementChild
 // The launcher stays put, so a quote does not shut its open menu.
 const dock=out.querySelector('gitx-dock')
 if(dock){
 const row=dock.parentElement,next=[...fresh.firstElementChild.children],old=[...row.children].filter(x=>x!==dock)
 if(old.length===next.length&&old.every((x,i)=>x.outerHTML===next[i].outerHTML))return
 old.forEach(x=>x.remove());dock.before(...next);return
 }
 if(out.innerHTML!==fresh.innerHTML)out.replaceWith(fresh)
}
function refreshSurface(full=true){
 refreshHealth();followIndex()
 const surface=panel.open?panel:document
 const before=reduced()||fxCold?null:collect(surface)
 syncWidget('.sessionbar',newStatus())
 if(!full&&page==='home')syncWidget('main .scopeRead',scopeRead())
 if(!full&&page==='markets')syncWidget('main .folio',folio())
 if(full)updateBody()
 else if(panel.open){
 const [k,v]=focusList.at(-1)||[]
 if(k==='instrument'&&pack?.tape?.[v])patchSheet(instrument(v))
 if(k==='quotes'&&$('.inside'))$('.inside').innerHTML=marketQuotes()
 if(k==='clock'&&$('.inside')){$('.inside').innerHTML=quoteDetails()}
 if(k==='heat'&&heatPeriod==='r1d'&&$('.inside .mapStats'))syncWidget('.inside .mapStats',heatSummary(heatRows(heatLimit(),heatPeriod,false)))
 if(['home','markets'].includes(page))delayedDraw=true
 }
 light(before,surface)
}
async function rapid(){
 if(!production||document.hidden||!navigator.onLine)return
 const c=clock()
 if(pendingQuotes)return c.active?pollTape():undefined
 if(c.active&&pack&&!quoteError&&ticks?.healthy()&&Date.now()-lastFull<15000)return
 if(!pack||c.active||quoteError||Date.now()-lastFull>=60000||c.active!==view.c.active)return poll()
 if(fastFail||Date.now()-lastTapeCheck>=9000)return pollTape()
}
// Trades pushed by /api/stream (worker/ticks.mjs) for what is on screen. The same checks as a polled price: a trade must be newer
// than the one shown, the previous close always comes from the polled packet, and the session rules in session.mjs still decide.
let ticks=null,scopeView=null
async function startTicks(){
 const {tickStream,visibleSymbols}=await import('./tick-stream.mjs')
 const shown=()=>{
  if(!pack)return []
  const out=new Set(Object.keys(instruments).filter(k=>pack.tape?.[k]).map(k=>'^'+k)),edge=innerHeight+200
  for(const el of (panel.open?panel:document).querySelectorAll('[data-quote^="₹"],[data-price-name]')){
   const y=el.getBoundingClientRect().top
   if(y>-200&&y<edge)out.add(el.dataset.priceName||el.dataset.quote.slice(1))
   if(out.size>=90)break
  }
  if($('.scope'))for(const x of [...stocks].sort(capOrder).slice(0,120))out.add(x.sym)
  return out
 }
 ticks=tickStream()
 ticks.watch(rows=>{if(pack&&!closeOnly)takeTrades(rows)},shown)
}
function takeTrades(rows){
 const quotes={},tape={}
 let any=false
 for(const [sym,px,,ts] of rows){
  const index=sym[0]==='^',key=index?sym.slice(1):sym,box=index?pack.tape:pack.quotes,was=box?.[key]
  if(!was||ts<was[2]||px===was[0]&&ts===was[2]||!validTick([px,was[1],ts],Date.now()))continue
  ;(index?tape:quotes)[key]=[px,was[1],ts];any=true
 }
 if(!any)return
 pack={...pack,quotes:{...pack.quotes,...quotes},tape:{...pack.tape,...tape}}
 const next=checkTargets(alerts,pack.quotes),hits=next.filter((a,i)=>!alerts[i].hit&&a.hit)
 if(hits.length){alerts=next;save('alerts',alerts);toast(hits.map(z=>z.sym+' reached '+ru(z.px)).join(' · '))}
 mergeQuotes()
 const surface=panel.open?panel:document,before=reduced()?null:collect(surface)
 syncWidget('.sessionbar',newStatus());refreshReadings();followIndex()
 if(panel.open){
  refreshInlinePrices()
  const sym=$('#companyQuote')?.dataset.sym,[k,v]=focusList.at(-1)||[]
  if(sym&&by.has(sym)){$('#companyQuote').innerHTML=quoteDOM(by.get(sym));followChart(sym)}
  if(k==='instrument'&&tape[v])patchSheet(instrument(v))
 }
 light(before,surface);feedScope()
}
// One scope for the life of the page: the tile around it is written again, the canvas is kept and set back in.
function feedScope(){scopeView?.update(live?[...by.values()].filter(x=>x.ts):D.screen.rows,{live:!!view.c.active&&live,still:reduced(),stars:saved})}
async function placeScope(){
 const slot=$('.scopeSlot')
 if(!slot)return
 if(scopeView){if(scopeView.host.parentElement!==slot)slot.replaceChildren(scopeView.host);return feedScope()}
 if(placeScope.busy)return
 placeScope.busy=true
 try{
  const {mountScope}=await import('./scope.mjs'),host=document.createElement('div')
  scopeView=mountScope(host,{open:s=>show('stock',s),sector:name=>{sector=name;go('markets')},price:ru,paused:read('beam-paused',false),onPause:v=>save('beam-paused',v)})
  placeScope()
 }catch{slot.innerHTML='<p>The scope could not load. The lists below show the same prices.</p>'}
 finally{placeScope.busy=false}
}
async function pollTape(){
 if(fastBusy||document.hidden)return
 fastBusy=true;lastTapeCheck=Date.now()
 let q
 try{
 q=await priceRequest('tape')
 if(!Object.keys(q.tape).length)throw Error()
 }catch{fastFail=true;fxCold=true;refreshHealth();return}
 finally{fastBusy=false}
 // The primary request may already have finished while this one was in flight.
 if(pack?.checked>=q.checked&&clock().active&&!fastFail)return
 acceptPrices(q,false)
}
function switchFocus(k){
 focusKey=k
 if(page!=='markets'||marketTab!=='Indices'){selected.market='chart';marketTab='Indices';go('markets');return}
 if(selected.market!=='chart'){stackSet('market','chart');return}
 const box=$('.vista')
 if(!box)return
 box.outerHTML=chartMain();placeIndex()
}
function navigate(){
 motion.beforeNav()
 const was=nav.findIndex(o=>o[0]===page)
 const newPage=sectionAt(location.pathname,location.hash),newIndex=nav.findIndex(o=>o[0]===newPage)
 const fwd=newIndex>was
 const change=()=>{
 if(panel.open)closePanel()
 page=newPage;tab='All';group='All';limit=30;needle='';sort='Cap'
 if(page!=='strategies')showArchive=false
 if(page!=='markets'){sector='All';period='r1d'}
 render()
 if(sector!=='All'&&$('#universe'))$('#universe').scrollIntoView()
 else if(revealChart&&page==='home'){revealChart=false;$('.pack')?.scrollIntoView({block:'center'})}else window.scrollTo(0,0)
 }
 change()
 if(newIndex!==was)motion.slide(fwd)
}
function enableGestures(){
 matchMedia('(max-width:760px)').addEventListener('change',()=>{if(page==='news')reloadList()})
 let start=null
 document.addEventListener('touchstart',e=>{
 const a=e.touches[0]
 start=!panel.open&&e.touches.length===1&&!e.target.closest('input,textarea,select,.strip,.tabs,.pc,.launch,.matrix,.pack,.sectorSwipe,.watchItem,.hitsTile,.marketTabs')&&a.clientX>28&&a.clientX<innerWidth-28?[a.clientX,a.clientY]:null
 },{passive:true})
 document.addEventListener('touchend',e=>{
 if(!start||!e.changedTouches[0]||panel.open)return
 let p=e.changedTouches[0],dx=p.clientX-start[0],dy=p.clientY-start[1];start=null
 if(Math.abs(dx)<82||Math.abs(dx)<Math.abs(dy)*2.3)return
 const to=nav[nav.findIndex(v=>v[0]===page)+(dx<0?1:-1)]
 if(to)go(to[0])
 },{passive:true})
 document.addEventListener('change',e=>{if(e.target.id==='symbolChoice')switchFocus(e.target.value)})
 document.addEventListener('pointerdown',e=>{if(e.target.closest('.pc-plot,.pc-lifebox'))dragging=true})
 for(const k of ['pointerup','pointercancel'])document.addEventListener(k,()=>{if(dragging){dragging=false;if(!panel.open&&delayedDraw)setTimeout(resume,180)}})
 document.addEventListener('focusout',e=>{
 if(!panel.open&&delayedDraw&&e.target.matches('input,select'))setTimeout(resume,180)
 })
}



const preferences=read('stack-pins',{})
let selected={},gesture,ignoreClickUntil=0,dragCard=false
const stackLabels={market:'Market',desk:'My radar'}
const tones={story:'#88c7ff',chart:'#a5a2ff',cash:'#ffc792',sectors:'#75dfc5',rank:'#b8afff',watching:'#8ce6cc',moving:'#ff9c79',booklet:'#94b7f5'}
const arrow=(dir,n=18)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="transform:rotate(${dir}deg)"><path d="M4 12h16M13 5l7 7-7 7"/></svg>`
function insight(){
 const inList=stocks.filter(x=>saved.has(x.sym)&&finite(x.r1d))
 return movement(bre,sect,medianOf(stocks),{n:inList.length,median:medianOf(inList)})
}
function stackDefaults(){
 return firstCards(preferences,{active:clock().active,triggered:alerts.some(a=>a.hit),watched:saved.size>0,positions:Object.keys(lots).length>0})
}
function stageCard(k){
 const id=selected[k],next=ring(k,id,1),third=ring(k,id,2)
 return `<div class="pack" data-pack="${k}" role="region" aria-label="${stackLabels[k]} widget stack" style="--accent:${tones[id]}">
 <div class="rail"><strong>${stackLabels[k]}</strong><div class="pillTabs">${decks[k].map(item=>`<button data-act="flip:${item}" aria-pressed="${id===item}">${names[item]}</button>`).join('')}</div></div>
 <div class="stackstage"><div class="mat layerB" style="background:${tones[third]}"></div><div class="mat layerA" style="background:${tones[next]}"></div>
 <article class="leaf face-${id}" data-face="${id}" tabindex="0" aria-label="${names[id]} · use left and right arrows">${contentFor(id)}</article>
 </div>
 <div class="fliprail">${btn('flip:'+ring(k,id,-1),arrow(180,16),'turn','Previous '+stackLabels[k]+' widget')}
 <span class="piprow" aria-hidden="true">${decks[k].map(x=>`<i class="${x===id?'here':''}"></i>`).join('')}</span>
 ${btn('flip:'+next,names[next]+arrow(0,16),'turn next','Next '+stackLabels[k]+' widget · '+names[next])}</div>
 </div>`
}
function badge(icon,t){return `<div class="kicker">${ic(icon,16)} ${esc(t)}</div>`}
function contentFor(id){
 if(id==='chart')return chartMain()
 if(id==='story'){
 const word=insight()
 return `<div class="storycopy">${badge('Sparkles',live?'Session brief':'Closing brief')}<h1>${esc(word.title)}</h1><p>${esc(word.copy)}</p></div>
 <div class="footrow">${btn('flip:sectors','Sectors '+arrow(0,16),'ink')}${'speechSynthesis'in window?btn('voice',ic('Headphones')+'Listen','ghost voice'):''}</div>`
 }
 if(id==='sectors'){
 const best=sect.length>6?[...sect.slice(0,3),...sect.slice(-3)]:sect
 const m=Math.max(.01,...best.map(s=>Math.abs(s.median)))
 return `${badge('Layers','Sector medians')}<h2>Where stocks moved</h2><div class="sectorbars">${best.map(s=>btn('sector:'+s.name,`<span>${esc(s.name)}</span><i><em style="width:${Math.abs(s.median)/m*50}%;${s.median<0?'right':'left'}:50%"></em></i><b>${pct(s.median)}</b>`,'hbar '+color(s.median))).join('')}</div><a href="#markets" class="txt">All stocks ${arrow(-45)}</a>`
 }
 if(id==='cash'){
 const f=D.flows.at(-1)
 return `${badge('Landmark','Institutional flows · '+date(f.date))}<h2>Who moved money?</h2><div class="twin">${['fii','dii'].map((key,i)=>btn('metric:'+(2+i),`<span>${i?'Domestic':'Foreign'} · ${key.toUpperCase()}</span><b class="${color(f[key])}">${sign(f[key],0)} Cr</b>${spark(D.flows.map(r=>r[key]),true,true)}`)).join('')}</div><small>Net flows in ₹ crore · Provisional · ${D.flows.length} reports</small>`
 }
 if(id==='moving'){
 const swings=stocks.filter(x=>finite(x.r1d)).sort((a,b)=>Math.abs(b.r1d)-Math.abs(a.r1d))
 return `${badge('Zap','Biggest moves · 1D')}<h2>Outliers</h2><div class="shortlist">${swings.slice(0,3).map(x=>stockRow(x,'r1d')).join('')}</div><a href="#markets" class="txt">Explore markets ${arrow(-45)}</a>`
 }
 if(id==='rank'){
 const best=mix.filter(o=>o.pass)
 return `<div class="spacebar">${badge('Combine','Quality × Momentum')}${btn('method',ic('Info',18),'round','How ranking works')}</div>
 <h2>${best.length} ${best.length===1?'match':'matches'}</h2>
 <div class="ranks">${best.slice(0,3).map((o,i)=>{
 const x=o.x
 const bars=Array.from({length:22},(_,p)=>`<i class="${p<Math.round(o.rank*.22)?'fill':''}"></i>`).join('')
 return btn('stock:'+x.sym,`<span class="ordinal">0${i+1}</span><b>${esc(x.sym)}</b><span class="cells" aria-hidden="true">${bars}</span><span class="rankval" aria-label="Rank ${fmt(o.rank,1)}">${fmt(o.rank,1)}</span> `,'ribbon')
 }).join('')||'<p>No company passed all conditions in this screen.</p>'}</div><div class="spacebar">${btn('blend','See rankings '+arrow(-45),'txt')}${btn('lab','Strategy lab','link')}</div>`
 }
 if(id==='watching'){
 const list=[...saved].map(s=>by.get(s)).filter(Boolean).sort((a,b)=>Math.abs(b.r1d)-Math.abs(a.r1d)),hits=alerts.filter(z=>z.hit)
 return `<div class="spacebar">${badge('Star','Watchlist')}${btn('search',ic('Plus'),'round','Add company')}</div>
 <h2>${hits.length?hits.length+' reached':list.length?'My movers':'Your first watch'}</h2>
 <div class="shortlist">${hits.length?conditions(hits.slice(0,3)):list.length?list.slice(0,3).map(x=>stockRow(x,'r1d')).join(''):`<p>Star a company to track its moves and news here.</p>${btn('search','Find companies '+ic('Search'),'ink')}`}</div>
 <div class="spacebar"><a href="#watch" class="txt">Watchlist ${arrow(-45)}</a>${btn('alerts','Alerts','link')}</div>`
 }
 const a=walletNow()
 return `${badge('Wallet','Paper portfolio')}<small>Before costs · ${a.caption}</small><h2>${a.list.length?ru(a.value):'Track a position'}</h2><div class="shortlist">${a.list.length?val('Day change',pnl(a.delta))+val('Invested',ru(a.cost))+val('Open P&L',pnl(a.profit))+val('Return',price(a.percent)):`<p>Track what you paid, what changed and how much each position contributes.</p>`}</div>${btn('portfolio',(a.list.length?'Manage holdings':'Add a holding')+arrow(-45),'txt')}`
}
function stackEditor(){
 return `<h2>Edit stacks</h2><p>Choose what each widget shows first. Turn widgets on or off in Tools. Swipe a card or use its tabs to see the other widgets.</p>
 ${Object.entries(decks).map(([k,items])=>`<h3>${stackLabels[k]}</h3><small>${k==='market'?'Smart opens the chart during trading and the brief after hours.':'Smart prioritises reached alerts, watchlist moves, holdings, then signals.'}</small>
 <div class="choose">${['auto',...items].map(id=>`<button data-act="pin:${k},${id}" aria-pressed="${(preferences[k]||'auto')===id}">${names[id]||'Smart'}</button>`).join('')}</div>`).join('')}
 <h3>Session pop-ups</h3>${btn('flash',flashes?'On · Moves of 0.5% or more':'Off · Enable move alerts','soft')}<div class="line">${btn('doneStacks','Done','primary')}${btn('settings','Motion & data','soft')}</div>`
}
function stackSet(k,id,animation=true,step=0){
 if(!decks[k]?.includes(id)||selected[k]===id)return
 const before=selected[k],packEl=$('[data-pack="'+k+'"]'),was=packEl?.querySelector('.leaf'),prior=was?.contains(document.activeElement)||packEl?.contains(document.activeElement)
 selected[k]=id
 if(!packEl)return
 const forward=step||((ring(k,before,-1)===id)?-1:1),dir=forward<0?-1:1
 const temp=document.createElement('div')
 temp.innerHTML=stageCard(k)
 const newEl=temp.firstElementChild
 packEl.replaceWith(newEl)
 const leaf=newEl.querySelector('.leaf')
 if(prior)leaf.focus({preventScroll:true})
 if(animation&&!reduced()&&was){
 const timing={duration:mode==='calm'?200:460,easing:'cubic-bezier(.18,.84,.21,1)',fill:'both'}
 const slot=newEl.querySelector('.stackstage')
 const from=was.style.transform||'translateX(0) rotate(0deg)'
 was.classList.add('leaving');was.inert=true;was.removeAttribute('data-face');was.setAttribute('aria-hidden','true')
 slot.appendChild(was)
 was.animate([{transform:from,opacity:1},{transform:`translate3d(${dir*(mode==='calm'?-7:-54)}%,-5%,0) rotate(${dir*-8}deg) scale(.92)`,opacity:0}],{...timing,duration:mode==='calm'?170:310}).finished.then(()=>was.remove(),()=>was.remove())
 leaf.animate([{opacity:.35,transform:`translate3d(${dir*6}%,8%,0) scale(.9)`},{opacity:1,transform:'translateY(-1%) scale(1.012)',offset:.78},{opacity:1,transform:'none'}],{...timing,fill:'backwards'})
 newEl.querySelectorAll('.mat').forEach((x,i)=>x.animate([{translate:'0 -16px'},{translate:'0 0'}],{...timing,delay:45*i}))
 }
 voiceIcon()

}
function stackAction(k,v){
 switch(k){
 case 'flip':stackSet(decks.market.includes(v)?'market':'desk',v);break
 case 'pin':{
 const [which,id]=v.split(',')
 if(id==='auto')delete preferences[which];else preferences[which]=id
 save('stack-pins',preferences)
 stackSet(which,stackDefaults()[which],false)
 const top=panel.scrollTop;show('stackEdit','',true);panel.scrollTop=top;break}
 case 'doneStacks':closePanel();break
 default:return false
 }
 return true
}


document.addEventListener('pointerdown',e=>{
 const el=e.target.closest('[data-face]')
 if(!el||e.button!==0||!e.isPrimary||e.target.closest('input,select,textarea,.pc,.tabs'))return
 gesture={el,k:el.closest('.pack').dataset.pack,x:e.clientX,y:e.clientY,id:e.pointerId,t:performance.now()}
})
document.addEventListener('pointermove',e=>{

 const g=gesture
 if(!g||g.id!==e.pointerId)return
 const d=e.clientX-g.x,v=Math.abs(e.clientY-g.y)
 if(!dragCard&&v>8&&v>Math.abs(d)){gesture=null;return}
 if(!dragCard&&Math.abs(d)>Math.max(8,v*1.3)){
 dragCard=true;g.el.setPointerCapture(e.pointerId)
 }
 if(dragCard&&!reduced()&&mode!=='calm')g.el.style.transform=`translateX(${d*.69}px) rotate(${d*.021}deg)`
})
function releaseCard(e){
 const g=gesture
 if(!g||e.pointerId!==g.id)return
 gesture=null
 if(!dragCard)return
 dragCard=false;ignoreClickUntil=performance.now()+230
 const d=e.clientX-g.x,dir=d<0?1:-1
 if(e.type==='pointerup'&&Math.abs(d)>((performance.now()-g.t)<240?26:52)){
 stackSet(g.k,ring(g.k,selected[g.k],dir),true,dir)
 }else{
 if(!reduced()&&g.el.style.transform)g.el.animate([{transform:g.el.style.transform},{transform:'none'}],{duration:200})
 g.el.style.transform=''
 }
}
document.addEventListener('pointerup',releaseCard)
document.addEventListener('pointercancel',releaseCard)
document.addEventListener('click',e=>{
 if(e.detail&&performance.now()<ignoreClickUntil){e.stopImmediatePropagation();e.preventDefault()}
},true)
document.addEventListener('keydown',e=>{
 const k=e.target.closest('.pack')?.dataset.pack
 if(!k||!['ArrowLeft','ArrowRight'].includes(e.key)||e.target.closest('select,input,textarea,.pc')||e.altKey||e.metaKey)return
 e.preventDefault()
 const dir=e.key==='ArrowLeft'?-1:1
 stackSet(k,ring(k,selected[k],dir),true,dir)
})


let revealChart=false

import {sessionLog,jumps} from './journal.mjs'
import {questions,evidence} from './research.mjs'
let briefing
let reportFile,reportUrl,reportId=0,logFilter='Plans',logDay='',showArchive=false,wallPeriod='1D',flashes=read('flashes',true),lastFlash=0
const snapIcon='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 16V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2"/></svg>'
const rel=(a,b)=>finite(a)&&b>0?(a/b-1)*100:null
function screened(){
 const subset=scanSet?new Set(scanSet.syms):null
 const needsPrice=rules.some(k=>['trend','high','rising','falling'].includes(k))
 const base=scanClose?D.screen.rows:view.all
 const eligible=base.filter(x=>(!subset||subset.has(x.sym))&&(scanClose||!needsPrice||!view.trades.length||x.ts))
 return screenRows(filtered(eligible,scanName),rules,all,saved).filter(x=>scanSector==='All'||scanSector===x.sector).sort((a,b)=>scanSort==='Size'?capOrder(a,b):
   Number(!!b.ts)-Number(!!a.ts)||Number(finite(b.r1d))-Number(finite(a.r1d))||(scanSort==='Rise'?b.r1d-a.r1d:a.r1d-b.r1d)||capOrder(a,b))
}
function scanRow(x){
 const r=(scanClose?closeRanks:mixLookup).get(x.sym)
 return `<div class="scanrow">${btn('stock:'+x.sym,`<strong>${esc(x.sym)}</strong><span>${money(x)}</span>${move(x)}`,'scanquote')}
 <small>${x.ts?(view.c.active?'Delayed · ':'Last trade · ')+timeOf(x.ts,true)+' IST':date(D.screen.date)+' close'} · ${esc(x.sector)} · ₹${fmt(x.mcap_cr,0)} Cr</small>
 <div class="rmetrics">${[['1W',pct(x.r1w)],['1M',pct(x.r1m)],['1Y',pct(x.r1y)],['RSI',fmt(x.rsi,1)],['P/E',fmt(x.pe,1)],['ROCE',finite(x.roce)?fmt(x.roce,1)+'%':'—'],['vs 200D',pct(rel(x.price,x.sma200))],['Rank',fmt(r?.rank,1)]].map(([k,v])=>`<span>${k}<b>${v}</b></span>`).join('')}</div>
 <div class="scanbuttons">${btn('report:'+x.sym,snapIcon+'One-pager','soft')}${btn('research:'+x.sym,ic('Sparkles',15)+'Research desk','link')}${star(x.sym)}</div></div>`
}
function reportModel(s){
 if(s.includes(','))return scanReport(s)
 if(s==='@'){
 const a=screened()
 return {tag:'SCREENER  /  NSE',title:scanSector==='All'?'Market screen':scanSector,subtitle:[scanSet?.label,...rules.map(k=>filters[k][0]),scanName].filter(Boolean).join('  ·  ')||'All companies',count:`First ${Math.min(8,a.length)} of ${a.length} matches  /  Sorted by ${scanSort}`,rows:a.slice(0,8).map(x=>[[x.sym],[fmt(x.price)],[pct(x.r1d),x.r1d],[pct(x.r1m),x.r1m]]),time:`Prices ${scanTime()}  ·  Fundamentals & returns ${date(D.screen.date,true)}`}
 }
 const x=by.get(s),r=mixLookup.get(s),gap=rel(x.price,x.sma200)
 return {tag:'EQUITY  /  NSE',title:s,subtitle:x.name+'  ·  '+x.sector,price:ru(x.price),move:pct(x.r1d),change:x.r1d,caption:`Price ${asOf(x)}  /  52-week range`,high:x.high52,low:x.low52,px:x.price,bounds:`Low ${ru(x.low52)}     /     High ${ru(x.high52)}     /     From high ${pct(rel(x.price,x.high52))}`,
 fields:[['1 week',pct(x.r1w),x.r1w],['1 month',pct(x.r1m),x.r1m],['1 year',pct(x.r1y),x.r1y],['200D average',ru(x.sma200)],['vs 200D',pct(gap),gap],['RSI',fmt(x.rsi,1)],['P/E',fmt(x.pe)],['ROCE',finite(x.roce)?fmt(x.roce,1)+'%':'—'],['Cap (₹ Cr)',fmt(x.mcap_cr,0)],['12–1 return',pct(r?.mom),r?.mom],['Momentum %ile',fmt(r?.momentum,1)],['Radar rank',fmt(r?.rank,1)]],match:'Quality × Momentum   /   '+(!r?'Outside eligible universe':r.pass?'Passed both filters':'Did not pass both filters'),time:`Reference data ${date(D.screen.date,true)}  ·  Rank is relative, not a forecast`}
}

let frozenReport,reportTab,reportBusy=false
const reportSymbol=s=>s.includes(',')?s.split(',')[1]:s
const reportLink=s=>host+pathFor('stock',s)+'?view=brief'
const sheetKey=rows=>rows.map(x=>x.sym+'|'+x.price+'|'+x.r1d).join(';')
async function freezeReport(key){
 const {stockBrief,listBrief}=await(briefing??=import('./briefing.mjs')),sym=reportSymbol(key),metrics=reportModel(key)
 if(sym==='@'){
  const rows=screened(),brief=listBrief({rows,screen:D.screen,title:metrics.title,sort:scanSort,
   filters:[scanSet?.label,...rules.map(k=>filters[k][0]),scanName?'Search applied':''].filter(Boolean).join('  ·  ')||'All companies',
   asOf:scanTime()})
  metrics.subtitle=brief.filters
  return {key,sym,brief,metrics,prices:sheetKey(rows),day:sessionDay()}
 }
 const kind=key.includes(',')?key.split(',')[0]:null,x=kind?scanStock(sym):by.get(sym)
 const brief=stockBrief({x,screen:D.screen,gate:D.gate,engines:eng,kind})
 brief.books=brief.books.map(([id,at])=>[method(id)[1],at])
 return {key,sym,brief,metrics,ts:x.ts||0,day:brief.captureDay}
}
function plainReport(capture){
 const {brief:m,metrics:v,sym}=capture
 if(reportTab==='Metrics'||reportTab==='Returns'){
  const lines=v.rows?[v.count,'Symbol · ₹ · Day · Month',...v.rows.map(r=>r.map(z=>z[0]).join(' · '))]:
  [v.price+' · '+v.move,v.caption,v.bounds,...v.fields.map(r=>r.slice(0,2).join('  ')),v.match]
  return ['Radar  /  '+v.title,v.subtitle,...lines,v.time,'Paper research only.'].join('\n')
 }
 if(m.type==='list')return ['Radar  /  '+m.title,m.asOf,m.filters,'Sorted by '+m.sort,m.stats.map(r=>r.join(' ')).join(' · '),
  m.labels.join(' / '),...m.list.map(r=>r.map(a=>a[0]).join(' / ')),'Vs sector is the 1M difference in percentage points. Above counts the 20D, 50D and 200D averages below price.',
  'Closing data '+m.reference+' · Paper research only.'].join('\n')
 return ['Radar  /  '+m.title+' · '+m.name,m.price+'  '+m.move+' day · '+m.asOf,m.heading,
  ...m.lines.map(r=>r.join('  ·  ')),'Closing data · '+m.reference,
  ...m.levels.map(([k,p,v])=>k+' average  '+p+'  ('+v+')'),
  ...(m.range?['52W  '+m.range.low+' – '+m.range.high+'  ·  '+m.range.label]:[]),
  m.readings.map(r=>r.join(' ')).join('  /  '),...m.facts.map(r=>r.join('  ·  ')),...m.books.map(r=>'Paper screen  ·  '+r.join('  ·  ')),
  'Paper research only.',reportLink(sym)].join('\n')
}
function reportView(s){
 const list=s==='@',sym=reportSymbol(s)
 if(!list&&!by.has(sym))return '<p>This company is unavailable in the current edition.</p>'
 const names=list?['Compare','Returns']:['Brief','Metrics']
 reportTab=names[0]
 return `<div class="reportSheet">
 <div class="memoTop"><h2>${list?'Shortlist':'One-pager'}</h2>${tabs(names,'memoTab',reportTab)}</div>
 <div class="memoActions"><button class="primary" data-act="sendReport" disabled>${snapIcon} Share</button><a class="soft" id="getReport" hidden>Save PNG</a>${btn('copyMemo','Copy text','soft')}</div>
 <div class="memoStamp"><span id="memoFresh" aria-live="polite">Snapshot · fixed at capture</span>${btn('recapture',ic('RefreshCw',15)+' Update','link')}</div>
 <div class="memoCanvas"><button data-act="zoomMemo" aria-pressed="false" aria-label="Enlarge one-pager"><canvas id="snap" width="1080" height="1440"></canvas></button></div>
 ${list?'':`<div class="memoTools">${btn('target:'+sym,ic('Bell',17)+' Set alert','soft')}${btn('addCompare:'+sym,ic('Scale',17)+' Compare','soft')}${btn('research:'+sym,ic('Sparkles',17)+' Research','soft')}</div>`}
 <details class="memoRead"><summary>Read as text</summary><div id="memoText"></div></details>
 <details class="memoRead"><summary>How to read the numbers</summary>
 <p>Day and distance to the moving averages use the displayed price. A delayed quote may be older than the latest trade. The other readings use the dated closing screen. Volume is compared with its 20-day average.</p>
 <p>1M vs sector is the monthly return minus the sector median in percentage points (pp). The median excludes this stock and requires at least three other companies with data. Peer P/E uses positive multiples only.</p>
 <p>ATR measures typical price movement. RSI measures momentum. The MACD histogram compares a trend indicator with its signal line. The 52-week range uses the published extremes, even when the quote moves outside them.</p>
 <p>Scan matches and the Tripwire gate are separate, dated rule checks. Fit measures how closely the stock met the criteria. It is not a probability of profit.</p></details>
 <small>Tap the image to zoom. Holdings, alerts and notes stay private.</small></div>`
}
function noticeQuote(){
 const r=frozenReport,node=$('#memoFresh')
 if(!node||!r||reportBusy)return
 const x=r.key?.includes(',')?scanStock(r.sym):by.get(r.sym)
 const changed=r.sym==='@'?sheetKey(screened())!==r.prices:!!x?.ts!==!!r.ts||x?.price!==r.brief.px||x?.r1d!==r.brief.change
 node.textContent=quoteError?'Feed paused · snapshot held':changed?'Quote changed · snapshot held':'Snapshot · fixed at capture'
 node.classList.toggle('changed',changed||quoteError)
}
async function makeReport(s){
 if(!$('#snap'))return
 frozenReport=await freezeReport(s)
 drawReport()
}
async function drawReport(){
 const id=++reportId,canvas=$('#snap'),a=$('#getReport'),b=$('[data-act="sendReport"]'),capture=frozenReport
 const main=reportTab==='Brief'||reportTab==='Compare',model=main?capture.brief:capture.metrics
 const fileDay=!main&&capture.key.includes(',')?D.screen.date:capture.day
 const fileName=['Radar',capture.sym==='@'?'Screen':capture.sym,reportTab,fileDay].join('-')+'.png'
 b.disabled=true;b.hidden=false;a.hidden=true;reportFile=null
 const copy=plainReport(capture)
 $('#memoText').textContent=copy
 canvas.setAttribute('aria-label',copy)
 noticeQuote()
 try{
 await Promise.allSettled(['600 52px "Bricolage Grotesque"','550 33px "Inter Tight"','500 28px Jet'].map(f=>document.fonts.load(f)))
 if(!canvas.isConnected||id!==reportId)return
 const {paintReport}=await import('./snapshot.mjs')
 if(!canvas.isConnected||id!==reportId)return
 paintReport(canvas,model)
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!canvas.isConnected||id!==reportId)return
 if(!blob)throw Error()
 if(reportUrl)URL.revokeObjectURL(reportUrl)
 reportFile=new File([blob],fileName,{type:'image/png'})
 reportUrl=URL.createObjectURL(blob)
 a.href=reportUrl;a.download=fileName;a.hidden=false
 let share=false
 try{share=!!(navigator.share&&navigator.canShare?.({files:[reportFile]}))}catch{}
 b.disabled=!share;b.hidden=!share
 a.className=share?'soft':'primary';a.textContent=share?'Save PNG':'Download PNG'
 }catch{if(canvas.isConnected&&id===reportId){b.hidden=true;feedback('Image unavailable. Use Copy text or Update to retry.')}}
}
function selectReportTab(v){
 if(!frozenReport||!$('#snap'))return
 reportTab=v
 for(const b of document.querySelectorAll('.memoTop .tabs button')){
 const active=b.dataset.act==='memoTab:'+v
 b.setAttribute('aria-pressed',String(active));b.classList.toggle('active',active)
 }
 drawReport()
}
async function recapture(){
 const node=$('#memoFresh'),r=frozenReport
 if(reportBusy||!r||!node)return
 reportBusy=true;node.textContent='Checking prices…'
 try{
 if(!pendingQuotes)await poll()
 else for(let i=0;i<50&&pendingQuotes&&node.isConnected;i++)await new Promise(done=>setTimeout(done,100))
 if(!node.isConnected)return
 if(quoteError||pendingQuotes){feedback('No new check available. Keeping this snapshot.');return}
 frozenReport=await freezeReport(r.key);await drawReport()
 }finally{reportBusy=false;noticeQuote()}
}
async function copyMemo(){
 const text=$('#memoText')?.textContent
 if(!text)return
 try{await navigator.clipboard.writeText(text);feedback('Research copied')}
 catch{
 const el=$('#memoText');if(!el)return
 el.parentElement.open=true
 const r=document.createRange();r.selectNodeContents(el)
 const sel=getSelection();sel.removeAllRanges();sel.addRange(r)
 el.scrollIntoView({block:'center'});feedback('Select Copy to save the text.')
 }
}
function zoomMemo(){
 const box=$('.memoCanvas'),b=box.querySelector('button'),large=box.classList.toggle('expanded')
 b.setAttribute('aria-pressed',String(large));b.setAttribute('aria-label',large?'Fit one-pager':'Enlarge one-pager')
 box.scrollLeft=0
}
async function sendReport(){
 if(!reportFile)return
 try{await navigator.share({files:[reportFile],title:'Radar research'})}
 catch(e){if(e.name!=='AbortError')feedback('Use Save PNG to share this snapshot.')}
}
function researchView(s,topic='peers'){
 return `<small>RADAR AI · ${esc(s)}</small><h2>Research desk</h2>${inlinePrice(s)}<div class="chips">${['Peers','Trend','Risk'].map(a=>btn('ask:'+s+','+a.toLowerCase(),a,a.toLowerCase()===topic?'active':'')).join('')}</div><h3>${questions[topic]}</h3><div id="answer"><p>Comparing published figures…</p></div>${btn('report:'+s,snapIcon+'One-pager','soft')}`
}
async function answer(s,q='peers'){
 const el=$('#answer')
 if(!el)return
 const ref=D.screen.rows.find(x=>x.sym===s)
 let r
 try{
 if(!production)throw Error()
 r=await (await fetch('/api/research?s='+encodeURIComponent(s)+'&q='+q,{signal:AbortSignal.timeout(12500)})).json()
 if(!r.lines?.length||r.date!==D.screen.date)throw Error()
 }catch{r={date:D.screen.date,lines:ref?evidence(ref,D.screen.rows):[]}}
 if(el.isConnected)el.innerHTML=`<small>${r.source==='workers-ai'?'Workers AI · Ranked evidence':'AI unavailable · Raw comparisons'} · ${date(r.date,true)} close</small>`+r.lines.map(v=>`<p>${esc(v)}</p>`).join('')+(r.lines.length?'':'<p>No comparable data available.</p>')+'<small>Based on the closing screen. Sector medians exclude this company. No causal inference.</small>'
}

let mixLookup=new Map()
function ledgerDay(){return logDay||ledgerDate(D.daily,D.weekly)}
function logRows(day){return sessionLog(D.daily,D.weekly,day)}
function eventCard(o,small=false){
 const label=({Plans:'Recorded',Entries:'Entry',Targets:'Milestone',Exits:'Exit'})[o.kind]
 return `<section class="eventitem">${btn('stock:'+o.sym,`<span><strong>${esc(o.sym)}</strong><small>${esc(o.origin)} · ${esc(method(o.engine)[1])}</small></span><b>${label}</b>${arrow(-45,16)}`,'eventtop')}${small?'':`<small>Observed ${date(o.signal)} · Logged ${date(o.day)}</small>`}</section>`
}
function logDays(){
 return [...new Set([D.daily.date,D.weekly.date,...D.daily.history.map(v=>v.date),...D.weekly.days.map(v=>v.date)])].sort().reverse().slice(0,10)
}
const logLabel=k=>k==='Targets'?'Milestones':k
function logSummary(groups){
 return Object.entries(groups).map(([k,a])=>btn('log:'+k,`<b>${a.length}</b><span>${logLabel(k)}</span>`,logFilter===k?'picked':'')).join('')
}
function journal(){
 const day=ledgerDay(),groups=logRows(day),rows=groups[logFilter]
 const late=[D.daily.date<day?'Tripwire':'',D.weekly.date<day?'Rulebook':''].filter(Boolean)
 return `${paper}<div class="hd loghead"><h1>Session log</h1><select class="sel" id="logDate" aria-label="Session date">${logDays().map(d=>`<option value="${d}" ${day===d?'selected':''}>${date(d,true)}</option>`).join('')}</select></div>
 <small>Paper ledger · Tripwire through ${date(D.daily.date)} · Rulebook through ${date(D.weekly.date)}</small>
 ${late.length?`<p>Awaiting ${late.join(' and ')} for ${date(day)}. Earlier sessions are in the date menu.</p>`:''}
 <div class="counts">${logSummary(groups)}</div>
 <div class="logbody"><section><div class="hd"><h2>${logFilter==='Plans'?'Plan records':logLabel(logFilter)}</h2><small>${date(day,true)}</small></div>
 <p>${({Plans:'Trade levels are withheld in these simulations.',Entries:'Recorded paper fills. A position can also exit during the same session.',Exits:'Closed paper positions.',Targets:'First milestones recorded by Tripwire.'})[logFilter]}</p>
 <div class="eventlist">${rows.map(x=>eventCard(x)).join('')||empty('No '+logLabel(logFilter).toLowerCase()+' recorded','Choose another session or category.')}</div></section>
 <aside><h2>Session recap</h2><small>${date(day,true)} · Both books</small>
 ${Object.entries(recap(groups)).map(([k,count])=>val(logLabel(k),count)).join('')}
 ${['Tripwire','Rulebook'].map(t=>{const a=Object.entries(recap(groups,t)).filter(([,n])=>n>0)
 return '<h3>'+t+'</h3>'+(late.includes(t)?'<p>Awaiting publication.</p>':a.length?a.map(([k,n])=>val(k,n)).join(''):'<p>No events for this session.</p>')}).join('')}
 <p>Rulebook records confirmed weekly fills. The same company may appear under independent rules.</p>${btn('archive','All strategies & results '+arrow(0),'soft')}</aside></div>`
}
function strategies(){return showArchive?btn('archive','← Session log','link')+libraryView():
 '<h1 class="srOnly">Paper books</h1>'+departments()+journal()}
function marketPanel(){
 const k='r'+wallPeriod.toLowerCase()
 return `<section class="terminalBox wall"><div class="hd"><h2>Heatmap</h2>${tabs(['1D','1W','1M'],'wall',wallPeriod)}${btn('fullMap','Expand '+arrow(-45,15),'link')}</div>
 <div class="tlabel">Largest by market cap <span>${k==='r1d'?briefDate():date(D.screen.date)+' close'}</span></div>
 ${heatTiles(26,true)}
 <div class="heatfoot"><span>−4%</span><i></i><span>+4%</span>${btn('breadth','Breadth '+arrow(-45,15),'link')}</div></section>`
}
function terminalAction(k,v){
 if(prismAction(k,v)||checkpointAction(k,v))return true
 switch(k){
 case 'log':logFilter=v;showArchive=false;if(page!=='strategies'){logDay='';go('strategies')}else render();break
 case 'archive':showArchive=!showArchive;render();window.scrollTo(0,0);break
 case 'ask':{const [s,q]=v.split(',');show('research',v,true);break}
 case 'sendReport':sendReport();break
 case 'copyMemo':copyMemo();break
 case 'memoTab':selectReportTab(v);break
 case 'recapture':recapture();break
 case 'zoomMemo':zoomMemo();break
 case 'fullMap':heatPeriod='r'+wallPeriod.toLowerCase();heatSector='All';show('heat');break
 case 'wall':wallPeriod=v;$('.wall').outerHTML=marketPanel();break
 case 'flash':flashes=!flashes;save('flashes',flashes);show('stackEdit','',true);break
 default:return false
 }
 return true
}
document.addEventListener('change',e=>{if(e.target.id==='logDate'){logDay=e.target.value===logDays()[0]?'':e.target.value;render()}})
function notifyMoves(previous){
 if(!live||!view.c.active||!flashes||fxCold||panel.open||!previous||Date.now()-lastFlash<25000)return
 const strong=jumps(previous,stocks).filter(x=>Date.now()/1000-x.ts<120)
 const alert=strong.find(x=>saved.has(x.sym))
 if(alert){lastFlash=Date.now();toast(`${alert.sym}  ${pct(alert.delta)} since previous tick · ${timeOf(alert.ts,true)} IST`)}
}
function patchMap(oldMap,newMap){
 if(!oldMap||!newMap||oldMap.children.length!==newMap.children.length)return false
 const a=[...oldMap.children],b=[...newMap.children]
 if(a.some((el,i)=>el.dataset.act!==b[i].dataset.act))return false
 for(let i=0;i<a.length;i++){
 const el=a[i],next=b[i]
 if(el.innerHTML!==next.innerHTML||el.title!==next.title){
 el.title=next.title;el.style.cssText=next.style.cssText
 el.replaceChildren(...next.childNodes)
 }
 }
 return true
}

import {snapshot,differences} from './atlas.mjs'
let scanSet=null
let base=read('checkpoint',null),fixedBase=read('fixed-checkpoint',false),firstLook=!base
const sessionDay=()=>live?view.c.session:D.screen.date
const activeRows=()=>live?stocks:D.screen.rows
function remember(force=false){
 if(!D||!stocks?.length||fixedBase&&!force||quoteError&&live)return false
 const day=sessionDay()
 if(!force&&base?.day>day)return
 const m=snapshot(activeRows(),day,Date.now())
 if(!save('checkpoint',m))return false
 if(!base||force)base=m
 return true
}
function since(){
 const rows=differences(activeRows(),base,sessionDay())
 const watched=rows.filter(o=>saved.has(o.r.sym))
 function diffRow({r,px,delta}){
 return btn('stock:'+r.sym,`<span><b>${esc(r.sym)}</b><small>${ru(px)} → ${ru(r.price)}</small></span>${price(delta)}`,'keyrow')
 }
 return `<small>RADAR / CHANGE LOG</small><h2>Since ${fixedBase?'your mark':firstLook?'you opened Radar':'your last visit'}</h2>
 <p>${base?stamp(base.at):'No saved prices'} · ${date(base?.day,true)} prices compared with ${briefDate()}. Raw price changes may include splits and other adjustments.</p>
 <div class="scanbuttons">${btn('mark','Mark current prices','primary')}${fixedBase?btn('unmark','Use last visit','soft'):''}</div>
 ${watched.length?`<h3>Watchlist · ${watched.length}</h3>${watched.slice(0,10).map(diffRow).join('')}`:''}
 <h3>Changed prices · ${rows.length}</h3>${rows.length?btn('changesScan','Screen all changed stocks '+arrow(-45),'link')+rows.filter(o=>!saved.has(o.r.sym)).slice(0,24).map(diffRow).join(''):'<p>No changes in matching prices yet. This list updates as quotes arrive. Your reference stays on this device.</p>'}`
}
function startCheckpoints(){
 if(!base){fixedBase=false;remember()}
 window.addEventListener('pagehide',()=>remember())
 document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()})
}
function pushScan(rows,label){
 if(!rows.length){toast('No stocks to screen');return}
 scanSet={syms:rows.map(r=>r.sym),label}
 rules=[];scanSector='All';scanName='';scanSort='Size';scanLimit=25
 show('scan')
}
function checkpointAction(k,v){
 switch(k){
 case 'universeAll':scanSet=null;show('scan','',true);break
 case 'changesScan':pushScan(differences(activeRows(),base,sessionDay()).map(o=>o.r),'Changed prices');break
 case 'mark':if(!remember(true)){feedback('Unable to mark prices. Check the feed and device storage.');break}fixedBase=true;firstLook=false;save('fixed-checkpoint',true);show('since','',true);break
 case 'unmark':fixedBase=false;firstLook=true;save('fixed-checkpoint',false);remember(true);show('since','',true);break
 default:return false
 }
 return true
}

import {models,discover,pathStats,measures} from './quant.mjs'

let pool=null,workerRef,latestScreen,scanOrder='Best fit',tracks=read('tracked',[]),widgetsOn=read('widgets-on',false)
function screenReady(screen){return Array.isArray(screen?.rows)&&screen.rows.some(row=>measures(row))}
function buildResearch(){
 if(latestScreen===D.screen)return
 const screen=D.screen
 if(latestScreen?.date===screen.date&&JSON.stringify(latestScreen.rows)===JSON.stringify(screen.rows))return
 latestScreen=screen
 pool=null
 workerRef?.terminate()
 let finished=false
 const finish=result=>{
 if(finished||screen!==latestScreen)return
 finished=true
 workerRef?.terminate()
 pool=result
 syncResearch()
 const [k,v]=focusList.at(-1)||[]
 if(panel.open&&['quant','journalQ'].includes(k))show(k,v,true)
 }
 try{
 const w=workerRef=new Worker('/quant-worker.mjs',{type:'module'})
 w.onmessage=e=>finish(e.data)
 w.onerror=()=>{if(screen===latestScreen&&!finished)finish(discover(screen.rows))}
 w.postMessage(screen.rows)
 }catch{finish(discover(screen.rows))}
}
function syncResearch(){
 const el=$('.discover')
 if(el)el.outerHTML=discoverPanel()
}

function contents(){
 const info=[['brief','Brief',live?'Session update':'Closing edition'],['scans','Scans','Three rules'],['heat','Heatmap','Large caps'],['books','Books','Daily & weekly'],['scan','Screener',fmt(D.screen.rows.length,0)+' stocks'],['news','News',events.length?date(events[0].date):'News desk'],['watch','Watchlist',saved.size+' saved']]
 return `<section class="contents"><div class="contentsTitle"><h2>Contents</h2>${ic('List',21)}</div>${info.map(([k,name,detail],i)=>btn('section:'+k,`<span>0${i+1}</span><b>${name}</b><small>${esc(detail)}</small>${arrow(-45,15)}`)).join('')}</section>`
}
function folio(){
 const g=D.gate,f=D.flows.at(-1),b=D.bar,q=pack?.tape?.NIFTY
 const session=!closeOnly&&(live||view.c.active||view.c.session>b.nifty_date)&&usable(q,Date.now(),view.c)&&view.c.session>=b.nifty_date,v=session?q[0]:b.nifty,prev=session?q[1]:b.history.at(-2)?.nifty,day=session?view.c.session:b.nifty_date
 const diff=prev>0?(v/prev-1)*100:null
 const tick=(k,n,t,stamp,ts=0)=>quote('folio-'+k,n,t,'folio-'+stamp,ts)
 const row=(action,name,number,when,cls='')=>btn(action,`<small>${name} <span>${when}</span></small><strong>${number}</strong>`,cls)
 return `<section class="folio" aria-label="Market figures">
 ${row(session?'instrument:NIFTY':'metric:0','Nifty 50',tick('nifty',v,fmt(v),day,session?q[2]:0)+` <em class="${color(diff)}">${pct(diff)}</em>`,session?(view.c.active?'Last trade · ':'Delayed · ')+timeOf(q[2],true)+' IST':'Close · '+date(day))}
 ${row('breadth','Breadth',`<span class="pos">↑ ${tick('up',bre.up,fmt(bre.up,0),sessionDay())}</span> <span class="neg">↓ ${tick('down',bre.down,fmt(bre.down,0),sessionDay())}</span>`,date(sessionDay()))}
 ${['fii','dii'].map((key,i)=>row('metric:'+(2+i),key.toUpperCase()+' net',`<span class="${color(f[key])}">${tick(key,f[key],pnl(f[key]),f.date)}</span> <em>Cr</em>`,(f.date<sessionDay()?'Last published · ':'Flows · ')+date(f.date))).join('')}
 ${row('gate','Swing setups',`<span class="${g.on?'pos':'warn'}">${g.on?'Open':'Paused'}</span> <em>${g.on?g.passed+'/'+g.checks.length+' checks':['Trend','50-day','Breadth','VIX'][g.checks.findIndex(x=>!x.ok)]+' fails'}</em>`,'Gate · '+date(g.date),'gateCell')}
 </section>`
}
function marketQuotes(){
 return `<h2>Global quotes</h2><p>Delayed prices · Individual trade times in IST</p>${Object.entries(instruments).filter(([k])=>pack?.tape?.[k]||pack?.reference?.[k]).map(([k,name])=>{
 const fx=pack?.reference?.[k]
 if(!pack?.tape?.[k]&&fx)return btn('instrument:'+k,`<span><b>${esc(name)}</b><small>ECB reference · ${date(fx.day,true)}</small></span><span>${fmt(fx.value,4)}</span>`,'keyrow')
 const [v,b,t]=pack.tape[k]
 return btn('instrument:'+k,`<span><b>${esc(name)}</b><small>${stamp(t*1000)}</small></span><span>${quote('I'+k,v,fmt(v,currencyDigits(k)),'tape-'+date(t*1000,true),t)} ${price((v/b-1)*100)}</span>`,'keyrow')
 }).join('')||'<p>Waiting for quotes.</p>'}${btn('check','Refresh prices','soft')}`
}
function departments(){
 const b=D.book.at(-1),w=D.weekly.days.at(-1)
 drawnBook=!!tbook
 const card=(key,label,when,total,summary)=>{
 const weekly=key==='w',stats=recap(logRows(when),label)
 return btn('book:'+key,`<span><b>${label}</b><small>${weekly?'Weekly quality':'Daily rules'} · ${date(when,true)} · ${summary} · ${stats.Entries} entries, ${stats.Exits} exits</small></span><span><strong class="${color(total)}">${weekly?pnl(total):sign(total)+' R'}</strong><small>${weekly?'Realised and open, after charges':tbook?'Closed trades, after modelled costs':'All observations, before costs'}</small></span>${arrow(0,18)}`,'bookRow')
 }
 return `<section class="department"><div class="prHead"><h2>Paper results</h2>${term('risk')} ${term('pnl')} ${btn('bookList','All strategies '+arrow(-45,16),'pLink')}</div>${paper}<div data-pnl class="pnlSum">${pnlHTML}</div>
 <h3 class="pnlH">Open a book's own record</h3><div class="bookRows">${tbook?card('d','Tripwire',tbook.asOf,tbook.closedR,tbook.closes+' closes · '+tbook.open+' open'):card('d','Tripwire',b.day,b.closedR+b.openR,b.open+' observations open · '+b.closed+' closed')}${card('w','Rulebook',w.date,w.equity,w.open_n+' open')}</div>
 <div class="departmentGate">${btn('gate','Swing gate <b class="'+(D.gate.on?'pos':'warn')+'">'+(D.gate.on?'open':'paused')+'</b> · '+date(D.gate.date)+arrow(-45,15))} <span>Tripwire and Rulebook picks follow their own rules.</span></div>
 ${btn('blend',`<div><h3>Quality × Momentum</h3><small>Combined screen · No tested return</small></div><div class="weightBar"><i></i><span>70% Momentum</span><span>30% Near 52W high</span></div>${arrow(-45,22)}`,'combineLink')}</section>`
}
let whyOpen=false,marketTab='Indices',dismissed=new Set(read('seen-alerts',[]))
let recent=read('recent',[]),themeChoice=read('theme','Dark')
const pendingLines=new Map()
const direction=n=>n>0?'↗ ':n<0?'↘ ':''
const term=id=>btn('term:'+id,terms[id][0],'learnTerm')
// 21 Dec 2026: after the close, the barometer (built near midnight) still names the last session. A delayed Nifty print from
// today's closing half hour is newer, so it is shown, labelled Delayed with its time, until the barometer catches up.
function indexData(){
 const b=D.bar,q=pack?.tape?.NIFTY
 const session=!closeOnly&&(live||view.c.active||view.c.session>b.nifty_date)&&usable(q,Date.now(),view.c)&&view.c.session>=b.nifty_date
 const level=session?q[0]:b.nifty,prev=session?q[1]:b.history.at(-2)?.nifty,day=session?view.c.session:b.nifty_date
 const diff=prev>0&&finite(level)?(level/prev-1)*100:null
 const intraday=session?sessionLine(pack?.lines?.NIFTY,q).map(p=>p[1]):[]
 const line=intraday.length>1?intraday:b.history.map(x=>x.nifty).filter(finite).slice(-20)
 const caption=intraday.length>1?'Intraday':line.length>1?line.length+' closes · '+date(b.nifty_date):'History unavailable'
 const when=session?(view.c.active?'Last trade · ':'Delayed · ')+date(day)+' · '+timeOf(q[2],true)+' IST':'Close · '+date(day,true)
 return {level,diff,prev,day,session,ts:session?q[2]:0,line,caption,when}
}
function indexTile(){
 const {level,diff,prev,day,session,ts,line,caption,when}=indexData()
 return btn(session?'instrument:NIFTY':'metric:0',`<span class="lineTop">Nifty 50 ${arrow(-45,17)}</span>
 <span class="indexNumber">${quote('NIFTY50',level,fmt(level),day,ts)}</span>
 <span class="nightMove ${color(diff)}">${pct(diff)} <small>${finite(prev)&&finite(level)?sign(level-prev)+' points':'1 day'}</small></span>
 <span class="indexLine">${spark(line,true,false,caption==='Intraday'?prev:null)}</span>
 <span class="indexLegend"><small>${when}</small><small>${caption==='Intraday'?'Dashed: previous close '+fmt(prev):caption}</small></span>`,'indexTile')
}
function dayText(){
 const {up,down,flat,n}=bre,first=sect[0],last=sect.at(-1)
 let lead=up===down?'Gains and declines were evenly split.':up>down?'More shares gained than fell.':'More shares fell than gained.'
 const line=first&&last!==first?`The median move was highest in ${first.name} (${pct(first.median)}) and lowest in ${last.name} (${pct(last.median)}).`:''
 return {text:n?lead+' '+fmt(up,0)+' rose and '+fmt(down,0)+' fell. '+line:'No usable company prices for this session.',
 facts:[`${fmt(n,0)} companies with a one-day change. ${fmt(flat,0)} were flat.`,
 first?`${first.name} includes ${first.n} companies. ${last.name} includes ${last.n}. Groups with fewer than five are excluded.`:'',
 live?'Only eligible delayed prices from this session are included.':'Computed from the published Alpha closing screen.'].filter(Boolean)}
}
function sparkFor(symbol){
 const data=charts.get(symbol)
 const values=(data?.daily||[]).slice(-20).map(p=>p[1])
 if(values.length>1)return spark(values)
 return ''
}
function queueLine(s){
 if(!production||navigator.connection?.saveData||charts.has(s)||(pendingLines.get(s)||0)>Date.now()-600000)return
 pendingLines.set(s,Date.now())
 setTimeout(async()=>{
  if(page!=='home'||document.hidden){pendingLines.delete(s);return}
  try{
   const r=await fetch('/api/history?s='+encodeURIComponent(s),{signal:AbortSignal.timeout(12000)})
   if(!r.ok)return
   const data=await r.json()
   if(data.symbol!==s||!Array.isArray(data.daily)||!Array.isArray(data.day)||!data.daily.length)return
   if(!charts.has(s))charts.set(s,{...data,loaded:Date.now()})
   const el=document.querySelector('[data-mini="'+CSS.escape(s)+'"]')
   if(el)el.innerHTML=sparkFor(s)
  }catch{}
 },400)
}
function todayRow(x){
 queueLine(x.sym)
 return `<div class="nightRow">${btn('stock:'+x.sym,`<span class="companyName"><b>${esc(x.sym)}</b><small>${esc(x.name)}</small></span><span class="miniLine" data-mini="${esc(x.sym)}" aria-hidden="true">${sparkFor(x.sym)}</span><span class="nightPrice">${money(x)}<span class="dirMove">${move(x)}</span></span>`,'openMove')}${star(x.sym)}</div>`
}
// Beside the scope: the index, one plain sentence, and the count of risers and fallers. Words come from the counts, never a forecast.
function scopeRead(){
 const {up,down,flat,n}=bre,brief=dayText()
 return `<div class="scopeRead">${indexTile()}
 ${n?`<div class="count"><span class="brBar" aria-hidden="true"><i class="pos" style="flex:${up}"></i><i style="flex:${flat}"></i><i class="neg" style="flex:${down}"></i></span>
 <span class="counts3"><span class="pos"><b>${fmt(up,0)}</b> up</span><span><b>${fmt(flat,0)}</b> flat</span><span class="neg"><b>${fmt(down,0)}</b> down</span></span></div>`:''}
 <p class="say">${esc(brief.text)}</p>${whyOpen?'<div class="proof">'+brief.facts.map(s=>'<p>'+esc(s)+'</p>').join('')+term('breadth')+term('median')+'</div>':''}
 <div class="sayLinks">${btn('brief','Read the full brief','primary')}${btn('why',whyOpen?'Hide facts':'How this is counted','nightLink').replace('<button ','<button aria-expanded="'+whyOpen+'" ')}</div></div>`
}
// Sectors, best to worst, as bars either side of no change. Length is the median move, scaled to the day's widest sector.
function sectorHeat(){
 const rows=sect.filter(x=>finite(x.median))
 if(!rows.length)return '<small>No sector data available.</small>'
 const max=Math.max(...rows.map(x=>Math.abs(x.median)))||1
 return `<div class="sectorBars">${rows.sort((a,b)=>b.median-a.median).map(x=>btn('sector:'+x.name,`<span>${esc(x.name)}</span><i class="${color(x.median)}" style="--w:${(Math.abs(x.median)/max*50).toFixed(1)}%"></i><b class="${color(x.median)}">${pct(x.median)}</b><small>${x.n}</small>`)).join('')}</div>`
}
// Since your last visit: read once per load; saved only when the page is hidden, so a refresh never counts.
const visit=(()=>{let before=null,latest=null;try{before=JSON.parse(localStorage.getItem('rd:visit'))}catch{}
 const keep=()=>{if(latest)try{localStorage.setItem('rd:visit',JSON.stringify(latest))}catch{}}
 addEventListener('pagehide',keep);document.addEventListener('visibilitychange',()=>document.hidden&&keep())
 return {before,note(now){latest=now}}})()
function sinceTile(){
 const {level}=indexData(),now={date:D.screen.date,nifty:level,up:bre.up,down:bre.down,stars:saved.size}
 if(finite(level))visit.note(now)
 const was=visit.before
 if(!was||!finite(was.nifty)||!finite(level)||!was.date||was.date>=now.date)return ''
 const p=(level/was.nifty-1)*100,stars=saved.size-(was.stars||0)
 const cell=(k,v,c='')=>`<span><small>${k}</small><b class="${c}">${v}</b></span>`
 return `<section class="slab sinceTile"><div class="lineTop"><h2>Since your last visit</h2><small>${date(was.date)} → ${date(now.date)}</small></div><div class="sinceRow">${cell('Nifty 50',direction(p)+pct(p),color(p))}${cell('Breadth then',was.up+' up · '+was.down+' down')}${cell('Breadth now',bre.up+' up · '+bre.down+' down')}${stars?cell('Watchlist',(stars>0?'+':'')+stars+' starred'):''}</div><small>Kept only on this device. Nothing is sent.</small></section>`
}
function deskHome(){
 const {personal,list}=leaders(stocks,saved),total=saved.size
 const reached=alerts.filter(a=>a.hit&&!dismissed.has(a.id)),basis=(live?'Delayed':'Alpha')+' · '+briefDate()
 const rows=(title,items,more)=>`<div><h3>${title}</h3><div class="moveRows">${items.map(todayRow).join('')||'<p>No fresh prices yet.</p>'}</div>${more||''}</div>`
 return `<div class="todayGrid"><h1 class="srOnly">Radar today</h1>
 <section class="scopeCard" aria-label="The market now">${scopeRead()}<div class="scopeBox"><div class="scopeSlot"></div><p class="scopeKey"><span>Each dot is a company, placed by sector.</span> <span>Outside the bright ring is up, inside is down.</span> <span>Bigger dot, bigger company.</span></p></div></section>
 ${reached.length?`<section class="slab hitsTile"><div class="lineTop"><h2>Alerts reached</h2>${btn('clearHits','Clear','nightLink')}</div>${reached.map(a=>btn('stock:'+a.sym,esc(a.sym)+' · '+ru(a.px)+' · '+stamp(a.hit*1000),'keyrow')).join('')}</section>`:''}
 ${personal?`<section class="slab yours"><div class="lineTop"><h2>Your companies</h2>${btn('moreCompanies:watch','Watchlist '+arrow(0,16),'nightLink')}</div><div class="moveRows">${list.map(todayRow).join('')}</div></section>`:''}
 <section class="slab todayList"><div class="lineTop"><h2>Widest moves</h2>${btn('moreCompanies:markets','All companies '+arrow(0,16),'nightLink')}</div><small>1 day · ${briefDate()}</small>
 <div class="moveCols">${rows('Up',dailyMovers(1).slice(0,5))}${rows('Down',dailyMovers(-1).slice(0,5))}</div>
 ${personal?'':`<p class="starHint">${ic('Star',16)} Star ${3-total} ${total===2?'more company':total?'more companies':'companies'} to see your own list here. ${btn('search','Find a company','nightLink')}</p>`}</section>
 <section class="slab nseTile" data-nse>${nseHTML}</section>
 <section class="slab sectorTile"><div class="lineTop"><h2>Sectors</h2>${btn('heat','Heatmap '+arrow(-45,14),'nightLink mapJump')}</div><small>Median one-day move, and how many companies · ${basis}</small>${sectorHeat()}</section>${sinceTile()}
 </div>`
}
async function shareToday(){
 try{
 const {list,personal}=leaders(stocks,saved),i=indexData()
 const {makeCard}=await import('./card.mjs')
 const file=await makeCard({day:briefDate(),level:fmt(i.level),when:i.when,diff:pct(i.diff),line:i.line,caption:i.caption,brief:dayText().text,personal,
 rows:list.map(x=>[x.sym,ru(x.price),pct(x.r1d)]),source:live?'Tripwire · Delayed':'Alpha · Close'})
 if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'Radar · Today'});return}
 const a=document.createElement('a')
 a.href=URL.createObjectURL(file);a.download=file.name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }catch(err){if(err.name!=='AbortError')toast('Unable to make the image. Try again online.')}
}

function engraving(k){
 let art=''
 for(let i=0;i<17;i++){
 const u=i/16
 if(k==='coil')art+=`<ellipse cx="${26+62*u}" cy="29" rx="13" ry="${23-12*Math.sin(u*Math.PI)}" transform="rotate(23 ${26+62*u} 29)"/>`
 if(k==='turn')art+=`<path d="M7 ${6+20*u} Q${42+18*u} ${68+10*u} 78 ${19+18*u} L106 ${4+18*u}"/>`
 if(k==='drive')art+=`<path d="M${6+34*u} 52l23 -${12+24*u} 15 7 28 -${21}"/>`
 }
 return `<svg width="112" height="58" viewBox="0 0 112 58" fill="none" stroke="currentColor" stroke-width="1.12" aria-hidden="true">${art}</svg>`
}
function discoverPanel(){
 return `<section class="discover"><div class="prHead"><h2>Rule scans</h2>${btn('journalQ',ic('Bookmark',16)+'Tracked'+(tracks.length?' · '+tracks.length:''),'pLink')}</div>
 ${explain('scans')}<div class="scanCards">${Object.entries(models).map(([k,m])=>btn('quant:'+k,`<div class="inkArt">${engraving(k)}${arrow(-45,16)}</div><b>${m.name}</b><span>${m.short}</span><strong>${pool?.count?pool[k].length:pool?'—':'<span class="pro-skel" aria-label="Counting">00</span>'} <small>matches</small></strong>`,'q-'+k)).join('')}</div>
 <div class="prNote">${pool?pool.count?pool.count+' eligible':'No eligible data':'Scanning'} · ${date(D.screen.date)} close ${btn('explainQ','How it works '+ic('Info',14),'pLink')}</div></section>`
}
function dailyMovers(d){
 return stocks.filter(x=>finite(x.r1d)&&x.r1d*d>0).sort((a,b)=>d*(b.r1d-a.r1d))
}
function moversList(n){
 return dailyMovers(movers==='Gainers'?1:-1).slice(0,n).map(x=>stockRow(x,'r1d')).join('')||`<p>No ${movers.toLowerCase()} in this snapshot.</p>`
}
function moverPanel(){
 return `<section class="leaderboard"><div class="prHead"><h2>Market movers</h2>${btn('leaderList','View all '+arrow(-45,15),'pLink')}</div>
 ${tabs(['Gainers','Losers'],'movers',movers)}
 <div class="prList" data-side="${movers}">${moversList(6)}</div>
 <small>${live?'Delayed quotes':'Closing prices'} · ${briefDate()}</small></section>`
}
function toolsPage(){
 return `<h2>Tools</h2>${orientation()}<div class="prTools">${[['quotes','Globe2','Global quotes'],['settings','SlidersHorizontal','Display & data'],['blend','Combine','Rankings'],['compare','Scale','Compare'],['alerts','Bell','Alerts'+(alerts.some(a=>a.hit)?' •':'')],['portfolio','Wallet','Portfolio'],['pulse','Activity','Market pulse'],['journalQ','Bookmark','Tracked scans'],['widgetToggle','Layers',widgetsOn?'Hide widgets':'Show widgets'],['stackEdit','Settings2','Edit widgets']].map(([k,i,name])=>btn(k,ic(i,20)+name)).join('')}</div>
 <h3>Institutional flows</h3><p>${date(D.flows.at(-1).date,true)} · Provisional net flows</p>${metric(2)}${metric(3)}`
}
function explainQ(){
 return `<h2>Inside the scans</h2>${guideToggle()}<p>${pool?pool.count+' of ':''}${D.screen.rows.length} companies passed the data and liquidity filters at the ${date(D.screen.date,true)} close. We use liquid names with at least ₹5 crore turnover and complete inputs.</p>
 <h3>What fits?</h3><p>Each scan has its own rules. Every rule must pass. Four equally weighted factors score the strength of the match from 0 to 100. A company can appear in more than one scan.</p>
 <h3>What stands out?</h3><p>A 48-tree isolation forest runs on your device. It compares trend separation, distance to the 20-day average, daily and monthly moves, MACD histogram, RSI and volume across the eligible companies. Rarity is a percentile. A 95 means an unusually different pattern compared with roughly 95% of this close. At least 32 companies are needed.</p>
 <h3>What could go wrong?</h3><p>Open a match to see its weak point. A separate AI model ranks available evidence against a question specific to that scan. Raw comparisons are labelled when AI is unavailable.</p>
 <p>These are experimental screens with no verified backtest. Neither score predicts returns. Scans update on publication of a closing screen. Intraday quotes are shown separately.</p>`
}
function recipe(k){
 const m=models[k]
 return `<details class="recipe"><summary>Rules & scoring</summary><p>${m.rule}</p><p>Fit rewards the following equally. ${m.fit}</p>${k==='turn'?`<p>RSI compared with ${D.screen.comparison?date(D.screen.comparison,true):'the previous available feed'}. Missing changes are excluded.</p>`:''}<p>ATR is average true range, a measure of typical price movement. RSI measures momentum. MACD compares faster and slower price trends.</p>${btn('explainQ','How scores and AI evidence work','link')}</details>`
}
function quantPage(k){
 const m=models[k]
 if(!pool)return '<h2>Scanning the close…</h2>'
 if(!pool.count)return '<h2>Scan unavailable</h2><p>The closing screen lacks eligible data. Please check again after the next publication.</p>'+btn('refresh','Check feeds','soft')
 const xs=pool[k],list=scanOrder==='Watchlist'?xs.filter(z=>saved.has(z.x.sym)):scanOrder==='Unusual'?[...xs].sort((a,b)=>b.rare-a.rare||b.fit-a.fit):xs
 return `${paper}<div class="researchQ q-${k}"><small>${date(D.screen.date,true)} close · ${pool.count} eligible</small>
 <h2>${m.name} <em>${list.length}</em></h2><p>${m.description}</p>${explain(k)}${recipe(k)}
 ${scanBasis()}
 ${tabs(['Best fit','Unusual','Watchlist'],'qSort',scanOrder)}
 ${list.length?`<div class="qLine qLabels"><span>Company · ${list[0].factors[0][0]}</span><span>Fit /100</span><span>Rarity</span></div>
 ${list.map(({x,fit,rare,factors})=>btn('candidate:'+k+','+x.sym,`<span><b>${esc(x.sym)}</b><small>${factors[0][1]} at close</small>${inlinePrice(x.sym,true)}</span><strong>${fit}</strong><span>${rare===null?'—':'P'+rare}</span>`,'qLine')).join('')}`:
 `<p>${scanOrder==='Watchlist'?'No watchlist stocks match this setup.':'No matches at this close.'}</p>`}
 ${list.length?btn('qScreen:'+k,ic('ListFilter')+'Filter these matches','soft'):''}<p>Rarity compares the pattern across this close. Scores are experimental and do not predict returns.</p></div>`
}
const hasTrack=(k,s)=>tracks.some(t=>t.k===k&&t.sym===s&&t.day===D.screen.date)
function candidate(v){
 const [k,s]=v.split(','),entry=pool?.[k].find(z=>z.x.sym===s)
 if(!entry)return '<p>No longer in the current scan.</p>'
 const {x,fit,rare,factors,risk}=entry
 return `${paper}<div class="researchQ q-${k}"><small>${models[k].name} · ${date(D.screen.date,true)} close</small>
 <div class="prHead"><h2>${esc(s)}</h2>${star(s)}</div><small>${esc(x.name)}</small>
 ${scanBasis()}<div class="qPrice">${inlinePrice(s,true)}</div>
 <div class="qActions">${btn('qTrack:'+v,hasTrack(k,s)?ic('BookmarkCheck')+'Tracked':ic('Bookmark')+'Track setup','snow')}${btn('report:'+v,snapIcon+'One-pager','soft')}</div>
 <h3>Why it matched</h3><div class="qFactors">${[['Fit',fit+' / 100'],['Rarity',rare==null?'—':'P'+rare],...factors].map(([a,b])=>`<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>
 ${recipe(k)}<h3>What to question</h3><p>${esc(risk)}</p><div id="qAI" aria-live="polite"><small>Ranking closing evidence…</small></div>
 ${contrasts(entry)}<div id="qPath"></div><div class="qActions">${btn('stock:'+s,'Full quote '+arrow(-45,16),'soft')}${btn('target:'+s,ic('Bell')+'Alert','soft')}</div></div>`
}
async function loadCandidate(v){
 const [k,s]=v.split(','),entry=pool?.[k].find(z=>z.x.sym===s),el=$('#qAI'),path=$('#qPath'),day=D.screen.date
 if(!entry||!el)return
 const readAPI=async uri=>{
 if(!production)throw Error()
 const res=await fetch('/api/'+uri,{signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error()
 return res.json()
 }
 const query='?s='+encodeURIComponent(s)
 readAPI('history'+query).then(h=>{
 if(!path.isConnected)return
 const z=pathStats(h,day)
 if(!z)throw Error()
 path.innerHTML=`<h3>Price path · 28 closes</h3>${spark(z.prices,true)}${val('20-session efficiency',fmt(z.efficiency*100,1)+'%')}${val('14-session ulcer index',fmt(z.ulcer))}<small>Efficiency shows how direct the move was, up or down. Higher ulcer readings mean deeper or more persistent drawdowns.</small>`
 }).catch(()=>{if(path.isConnected)path.innerHTML='<p>Matching price history unavailable.</p>'})
 let r
 try{r=await readAPI('research'+query+'&q='+k);if(r.date!==day||!r.lines?.length)throw Error()}
 catch{r={lines:evidence(entry.x,D.screen.rows)}}
 if(el.isConnected)el.innerHTML=`<small>${r.source==='workers-ai'?'Workers AI · Ranked evidence':'AI unavailable · Raw comparisons'}</small>`+r.lines.filter(t=>t!==entry.risk).slice(0,2).map(t=>`<p>${esc(t)}</p>`).join('')
}
function trackedPage(){
 return `${paper}<h2>Tracked setups</h2><p>Open paper observations · Change from the saved close to the price shown. Match status uses the ${date(D.screen.date,true)} screen. Price change excludes dividends, costs and corporate action adjustments. Saved on this device.</p>`+
 (tracks.map(({k,sym,day,price:ref,fit},i)=>{
 const nowPrice=by.get(sym),available=closeRows.get(sym),status=!pool?'Checking':!measures(available)||k==='turn'&&!finite(available.rsiChange)?'No data':pool[k].some(o=>o.x.sym===sym)?'Matches':'Expired'
 return `<div class="tracking">${btn((status==='Matches'?'candidate:'+k+',':'stock:')+sym,`<div><b>${esc(sym)}</b> · ${models[k].name}<small>${date(day,true)} · Fit ${fit} · ${ru(ref)}</small>${inlinePrice(sym)}</div><div>${nowPrice?.price&&ref>0&&(nowPrice.ts?view.c.session:D.screen.date)>=day?price((nowPrice.price/ref-1)*100):'—'}<small>${status}</small></div>`)}${btn('qRemove:'+i,ic('Trash2'),'ib','Remove '+sym+' '+models[k].name)}</div>`
 }).join('')||'<p>Open Coil, Rebound or Impulse, choose a company and tap Track setup. Its price change follows the latest available quotes.</p>')
}

function contrasts(q){
 if(!q?.uncommon?.length)return ''
 return `<div class="uncommon"><h3>Where it stands out</h3><small>Two most distinctive readings vs ${pool.count} eligible stocks</small>
 ${q.uncommon.map(([title,p])=>`<div><span>${title}</span><b>P${p}</b></div><i><em style="left:${p}%"></em></i>`).join('')}
 <small>P90 means around 90% of stocks had a lower reading. These individual percentiles help explain the pattern. The model ranks all seven readings together.</small></div>`
}
function scanReport(v){
 const [k,s]=v.split(','),q=pool[k].find(o=>o.x.sym===s),x=scanStock(s)??q.x
 return {tag:models[k].name.toUpperCase()+'  /  NSE',title:s,subtitle:x.name,price:ru(x.price),move:pct(x.r1d),change:x.r1d,caption:`${asOf(x)}  /  Scores at ${date(D.screen.date)} close`,low:x.low52,high:x.high52,px:x.price,
 bounds:`Low ${ru(x.low52)}     /     High ${ru(x.high52)}     /     ${pool.count} eligible companies`,
 fields:[['Fit',q.fit+' / 100'],['Rarity',q.rare===null?'—':'P'+q.rare],['ATR',fmt(x.atr_pct)+'%'],...q.factors,['1 week',pct(x.r1w),x.r1w],['20D average',ru(x.sma20)],['50D average',ru(x.sma50)]],
 match:q.risk,time:'Experimental screen  /  Rarity and fit do not predict returns'}
}
function prismAction(k,v){
 switch(k){
 case 'section':{
 if(['brief','heat','scan'].includes(v)){show(v);break}
 if(panel.open)closePanel()
 if(v==='books'||v==='scans'){
 if(v==='scans')marketTab='Indices';go(v==='books'?'strategies':'markets');const el=$(v==='books'?'.department':'.discover')
 el?.scrollIntoView({block:'start',behavior:reduced()||mode==='calm'?'instant':'smooth'})
 }else go(v)
 break}
 case 'bookList':showArchive=true;go('strategies');break
 case 'qSort':scanOrder=v;show('quant',focusList.at(-1)[1],true);break
 case 'qScreen':pushScan(pool[v].filter(o=>scanOrder!=='Watchlist'||saved.has(o.x.sym)).map(o=>o.x),models[v].name+' · '+date(D.screen.date));break
 case 'qTrack':{
 const [key,s]=v.split(',')
 if(hasTrack(key,s)){show('journalQ');break}
 const match=pool[key].find(z=>z.x.sym===s)
 if(match){
 tracks.unshift({k:key,sym:s,price:match.x.price,day:D.screen.date,fit:match.fit})
 const stored=save('tracked',tracks)
 syncResearch()
 $('.qActions .snow').innerHTML=ic('BookmarkCheck')+'Tracked'
 if(stored)toast('Saved to Tracked · '+date(D.screen.date))
 }
 break}
 case 'qRemove':tracks.splice(+v,1);save('tracked',tracks);syncResearch();show('journalQ','',true);break
 case 'widgetToggle':widgetsOn=!widgetsOn;save('widgets-on',widgetsOn);closePanel();marketTab='Indices';go('markets');if(widgetsOn)$('.pack')?.scrollIntoView({block:'center'});break
 default:return false
 }
 return true
}


import {feeds,freshness,parseBackup,replaceResearch,schema} from './trust.mjs'
const feedState=Object.create(null)
let guided=read('introduced',false),newsStatus='',pendingRestore=null
function orientation(){
 return `<section class="primer" aria-label="Getting started">
 <div>${guided?'<strong>Research desk</strong>':'<strong>Start with the market brief</strong><span>Check what moved, review what needs attention, then investigate a company. The books are paper simulations.</span>'}</div>
 <div>${btn('guide','Quick guide','soft')}${btn('health','Feed status','soft')}${guided?'':btn('dismissIntro','Got it','link')}</div></section>`
}
function quickGuide(){
 return `<h2>Reading Radar</h2><p>Start with the brief. Compare the index with how many stocks rose and fell. Open a mover to check its quote time and the evidence behind a scan.</p>
 <p>One-day prices are delayed. Scans use the dated close. Institutional flows and paper books have their own publication dates.</p>
 <h3>Glossary</h3><div class="termList">${Object.keys(terms).map(term).join('')}</div><h3>Reading the paper books</h3><dl class="plain">
 <dt>Market gate</dt><dd>${guides.gate}</dd>
 <dt>R</dt><dd>One unit of initial risk in a paper position. If the initial risk is ₹100, a gain of ₹50 equals +0.5 R before costs.</dd>
 <dt>Coil</dt><dd>${guides.coil}</dd>
 <dt>Tripwire</dt><dd>Daily paper rules. Results combine open and closed positions in R before costs.</dd>
 <dt>Rulebook</dt><dd>Weekly paper screens. Results combine realised exits and open positions in rupees after recorded charges.</dd></dl>
 ${paper}<p>Past simulated results cannot establish future performance. Open marks can change.</p>
 <div class="guideTools">${btn('gate','Gate checks','soft')}${btn('explainQ','Scan methods','soft')}${btn('book:d','Tripwire','soft')}${btn('book:w','Rulebook','soft')}${btn('health','Feed status','soft')}</div>`
}
function dataHealth(){
 const ageState=(ticks,empty)=>{
  const latest=Math.max(0,...ticks)
  if(!latest)return empty
  const older=clock().active?ticks.filter(ts=>Date.now()/1000-ts>60).length:0
  return (older===ticks.length?'Stale':'Delayed')+' · '+stamp(latest*1000)+' · '+age(latest)+' ago'+(older?' · '+older+' of '+ticks.length+' over 1 min':'')
 }
 const quotes=quoteError?'Unavailable · last prices may remain':!pack?'Checking…':ageState(view.trades.map(x=>x.ts),view.c.active?'Awaiting session trades':'Closing edition')
 const tape=!pack&&!quoteError?'Checking…':fastFail?'Unavailable':ageState(Object.values(pack?.tape||{}).map(x=>x[2]),'Unavailable')
 const item=(name,status,asOf='')=>`<div><b>${esc(name)}</b><span>${esc(status)}${asOf?' · '+esc(asOf):''}</span></div>`
 return `<div id="checkRows">
 ${item('Shares · newest eligible trade',quotes)}
 ${item('Global tape · newest tick',tape)}
 ${Object.entries(feeds).map(([k,label])=>{
  const at=newest(k,D[k])
  return item(label,freshness(k,feedState[k],at),['news','wire'].includes(k)?stamp(at):date(at,true))
 }).join('')}
 ${item('Additional headlines',freshness('news',newsStatus,moreNews[0]?.date),moreNews[0]?.date?stamp(moreNews[0].date):'')}
 </div>`
}
function healthPage(){
 return `<h2>Feed status</h2><p>Yahoo Finance via Alpha and Tripwire. Quote ages vary by instrument. A successful check can still return an older quote.</p>${dataHealth()}
 <p>During trading, a newest trade over one minute old is flagged. Saved publications are compared with the last completed NSE session. Headlines older than 24 hours are flagged. Publication schedules can vary.</p>
 ${btn('clock','Session details','soft')} ${btn('refresh','Refresh data','primary')}`
}
function refreshHealth(){
 const root=$('#checkRows')
 if(root)root.outerHTML=dataHealth()
}
function backupView(){
 return `<h2>Watchlist & notes</h2><p>Only this browser stores them. Clearing site data or switching browsers can leave you without your research. There is no cloud sync.</p>
 <p>${saved.size} saved companies · ${Object.keys(notes).length} notes. This readable JSON file excludes holdings, alerts and other settings. Keep it private.</p>
 ${btn('downloadResearch','Export backup','primary')}
 <h3>Restore from a file</h3><p>Review the counts before replacing your watchlist and notes. Export the current version first if you want to keep a copy.</p>
 <label for="researchFile">Radar backup (.json)</label><input type="file" id="researchFile" accept=".json,application/json"><div id="restorePreview" role="status"></div>`
}
function exportResearch(){
 try{
 const text=JSON.stringify({schema,created:new Date().toISOString(),watch:[...saved],notes},null,2)
 parseBackup(text)
 if(new Blob([text]).size>3000000)throw Error('Backup too large')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download='Radar-research-'+clock().day+'.json'
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }catch{feedback('Could not prepare this backup. No data was changed.')}
}
document.addEventListener('change',async e=>{
 if(e.target.id!=='researchFile')return
 const file=e.target.files[0],out=$('#restorePreview')
 pendingRestore=null;out.textContent=''
 if(!file)return
 try{
 if(file.size>3000000)throw Error()
 const expected=['rd:saved','rd:notes'].map(k=>localStorage.getItem(k))
 if(JSON.stringify(JSON.parse(expected[0]||'[]'))!==JSON.stringify([...saved])||JSON.stringify(JSON.parse(expected[1]||'{}'))!==JSON.stringify(notes))throw Error()
 const value=parseBackup(await file.text())
 if(!out.isConnected||file!==e.target.files[0])return
 pendingRestore={value,expected,out}
 out.innerHTML=`<p>Replace with ${value.watch.length} companies and ${Object.keys(value.notes).length} notes? This overwrites both lists in this browser.</p>${btn('restoreResearch','Replace watchlist & notes','primary')} ${btn('cancelRestore','Cancel','soft')}`
 }catch{if(file===e.target.files[0])out.textContent='Cannot validate this backup or local data changed. Nothing imported. Check the file and reload.'}
})
function restoreResearch(){
 if(!pendingRestore||pendingRestore.out!==$('#restorePreview'))return
 const {value,expected,out}=pendingRestore
 pendingRestore=null
 try{replaceResearch(localStorage,value,expected)}catch{out.textContent='Restore failed. Check available space or changes in another tab, then reload.';return}
 saved=new Set(value.watch);notes=value.notes
 if(live)current=sessionBrief()
 closePanel();render();toast('Watchlist and notes restored in this browser.')
}

start()

