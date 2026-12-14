import {clock,overlay,checkTargets,usable,instruments} from './session.mjs'
import {family,blendMatches,filters,screenRows,presets,trace,holdings,linkNames} from './desk.mjs'
import icons from './icons.mjs'
import {breadth,sectors,matches,newsList,rankNews,methods,sources,loadRaw,codes} from './feed.mjs'
import {drawEarth} from './globe.mjs'

const $=s=>document.querySelector(s),app=$('#app'),panel=$('#panel'),finite=Number.isFinite
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ic=(s,size=18)=>`<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[s]||icons.CircleDot}</svg>`
const btn=(a,l,c='',title='')=>`<button class="${c}" data-act="${esc(a)}" ${title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':''}>${l}</button>`
const fmt=(n,d=2)=>finite(n)?n.toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d}):'—'
const sign=(n,d=2)=>finite(n)?(n>0?'+':n<0?'−':'')+fmt(Math.abs(n),d):'—',ru=n=>finite(n)?'₹'+fmt(n):'—',pnl=n=>finite(n)?(n<0?'−':n>0?'+':'')+ru(Math.abs(n)):'—'
const color=n=>n>0?'pos':n<0?'neg':'',pct=n=>finite(n)?sign(n)+'%':'—',price=n=>`<span class="num ${color(n)}">${pct(n)}</span>`
const val=(a,b)=>`<div class="kv"><span>${a}</span><strong>${b}</strong></div>`
const date=(s,year=false)=>s?new Date(s).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:year?'numeric':undefined,timeZone:'Asia/Kolkata'}):'—'
const stamp=s=>date(s)+' · '+new Date(s).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'})+' IST'
const nav=[['home','Overview','LayoutDashboard'],['markets','Markets','ChartNoAxesCombined'],['strategies','Strategies','Layers'],['news','News','Newspaper'],['watch','Watchlist','Bookmark']]
const method=k=>methods.find(m=>m[0]===k)||[k,k,'See published screen.']
const read=(k,def)=>{try{return JSON.parse(localStorage.getItem('rd:'+k))??def}catch{return def}}
let saved=new Set(read('saved',[])),bookmarks=new Set(read('stories',[])),notes=read('notes',{}),mode=read('motion','system'),D,stocks,by,bre,all,events,eng,sect,metrics,stories,current,unmount,notice,activeVoice=false,focusList=[],page=location.hash.slice(1)||'home',tab='All',group='All',sector='All',period='r1d',sort='Cap',limit=30,needle='',lastFetch='',feedStatus='Published snapshot',syncing=false,ai=null
const production=location.hostname==='radar.askakshay.com'
const charts=new Map()
let pack,view,live=false,closeOnly=false,pendingQuotes=false,quoteError=false,lastPoll='',pendingNews=false,checkingNews=false,delayedDraw=false
let moreNews=read('newsCache',[]),archive=read('archive',{}),alerts=read('alerts',[]),basket=read('compare',[]),lots=read('lots',{})
let scope=read('scope','All'),guards=read('guards',['trend','quality'])
let heatN='50',heatSector='All',heatPeriod='r1d',side='Above',movers='Gainers',scanName='',scanSector='All',scanLimit=25,rules=[],scanSort='Size'
const reduced=()=>mode==='off'||(mode==='system'&&matchMedia('(prefers-reduced-motion: reduce)').matches)
function toast(s){if(panel.open&&$('#feedback'))return feedback(s);clearTimeout(notice);$('#toast').textContent=s;$('#toast').className='show';notice=setTimeout(()=>$('#toast').className='',3100)}
function save(k,v){try{localStorage.setItem('rd:'+k,JSON.stringify(v));return true}catch{toast('Storage unavailable. Changes last for this tab.');return false}}
function digest(){
 eng=[...D.daily.engines,...D.weekly.engines];all=matches(eng)
 newsDigest()
 let b=D.bar,h=b.history,f=D.flows
 metrics=[['Nifty 50',h.map(x=>x.nifty),b.nifty_date,'Closing level'],['India VIX',h.map(x=>x.vix),b.vix_date,'Volatility index'],['FII net',f.map(x=>x.fii),f.at(-1).date,'Foreign institutions · ₹ crore'],['DII net',f.map(x=>x.dii),f.at(-1).date,'Domestic institutions · ₹ crore'],['Above 200D',h.map(x=>x.above_200dma_pct),b.nifty_date,'Barometer coverage · %']]
 mergeQuotes();basket=basket.filter(s=>by.has(s))
}
function summary(){
 let {up,flat,down,n}=bre,b=D.bar,market=D.screen.date,strong=up>down,part=sect.at(-1),same=market===b.nifty_date
 let moves=metrics[0][1],chg=(moves.at(-1)/moves.at(-2)-1)*100
 let title=!same?'Inside the close,':Math.abs(chg)<.12?'Nifty holds,':chg>0?'Nifty climbs,':'Nifty slips,'
 let sub=strong?'buyers lead.':down>n/2?'most stocks slip.':'breadth is split.'
 if(title==='Nifty slips,'&&!strong)sub='sellers lead.'
 let sentence=`${up} stocks advanced and ${down} fell across ${n} tracked companies. ${part&&part.median<0?esc(part.name)+' lagged at '+pct(part.median)+'.':''}`
 const facts=[`${up} of ${n} stocks advanced, ${down} declined and ${flat} were flat.`,
 `${sect[0].name} was among the top sectors at ${pct(sect[0].median)}. ${part.name} ranked last at ${pct(part.median)}. These are median daily moves.`]
 if(same)facts.push(`Nifty 50 closed at ${fmt(b.nifty)}, ${pct(chg)} from the preceding available close. The market barometer scored ${b.score} out of 100.`)
 if(D.flows.at(-1).date===market)facts.push(`Provisional foreign institutional flows were ${pnl(D.flows.at(-1).fii)} crore. Domestic institutional flows were ${pnl(D.flows.at(-1).dii)} crore.`)
 if(D.daily.date===market)facts.push(`${D.daily.engines.reduce((s,e)=>s+e.selected,0)} daily observations passed the final selection. The weekly screens have their own run dates.`)
 return {title,sub,sentence,facts}
}
function spark(a,large=false){
 let v=a.filter(finite).slice(large?-60:-22);if(v.length<2)return ''
 let min=Math.min(...v),max=Math.max(...v),w=large?340:76,h=large?114:32
 let pts=v.map((n,i)=>[i*w/(v.length-1),h-3-(n-min)/(max-min||1)*(h-6)].join(',')).join(' '),c=v.at(-1)>=v.at(-2)?'pos':'neg'
 return `<svg class="spark ${c}" aria-hidden="true" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polygon fill="currentColor" opacity=".10" points="0,${h} ${pts} ${w},${h}"/><polyline fill="none" points="${pts}" stroke="currentColor" stroke-linejoin="round" stroke-width="${large?2:1.6}" vector-effect="non-scaling-stroke"/></svg>`
}
function metric(i){
 let [name,a,day]=metrics[i],v=a.at(-1),flow=i===2||i===3,diff=flow?v:i===4?v-a.at(-2):(v/a.at(-2)-1)*100
 return btn('metric:'+i,`<div><small>${name}</small><div class="tickval ${flow?color(diff):''}">${flow?(diff<0?'−':'+')+'₹'+fmt(Math.abs(v),0)+' Cr':fmt(v,i===4?1:2)+(i===4?'%':'')} ${flow?'':`<em class="${color(diff)}">${i===4?sign(diff,1)+'pp':pct(diff)}</em>`}</div></div>${spark(a).replace(/spark (neg|pos)/,'spark '+color(diff))}`,'metric',name+' · '+date(day,true))
}
const navlinks=()=>nav.map(([key,name,icon])=>`<a href="#${key}" ${page===key?'aria-current="page"':''}>${ic(icon,18)}${name}</a>`).join('')
function shell(){
 return `<header><div class="wrap top"><a class="brand" href="#home"><img alt="" src="./assets/radar.svg">Radar</a><nav>${navlinks()}</nav><div class="right">${btn('search',ic('Search',18)+'<span>Search</span><kbd>⌘ K</kbd>','searchbar','Search companies')}${btn('settings',ic('SlidersHorizontal',19),'ib','Display and data settings')}</div></div></header><nav class="dock">${navlinks()}</nav><div class="tape"><div class="wrap strip">${tape()}</div></div>${status()}`
}
function gauge(n){
 let ticks=''
 for(let i=0;i<=60;i++){let a=Math.PI*(1+i/60),c=Math.cos(a),s=Math.sin(a)
 ticks+=`<line x1="${140+100*c}" y1="${130+100*s}" x2="${140+120*c}" y2="${130+120*s}" stroke="${i/60<=n/100?'hsl('+(225-i*.88)+' 100% '+(57+i*.55)+'%)':'#293447'}" stroke-width="3.65"/>`}
 let a=Math.PI*(1+n/100)
 return `<svg viewBox="0 0 280 146" class="meter" aria-hidden="true">${ticks}<circle cx="${140+110*Math.cos(a)}" cy="${130+110*Math.sin(a)}" r="6.5" fill="white" stroke="#67cfff" stroke-width="3" style="filter:drop-shadow(0 0 6px #63cfff)"/></svg>`
}
function hero(){let b=live?{score:Math.round(bre.up/bre.n*100),band:{t:'Advancing'}}:D.bar;return `<div class="hero card"><canvas id="earth" aria-hidden="true"></canvas><div class="heroCopy"><div class="eyebrow">${ic('Sparkles',16)} ${live?"SESSION BRIEF":"CLOSE BRIEF"} <span></span><time>${briefDate()}</time></div><h1>${current.title}<br><i>${current.sub}</i></h1><p>${current.sentence}</p><div class="line">${btn('brief',ic('Sparkles',16)+'AI brief','primary')}${'speechSynthesis'in window?btn('voice',ic('Headphones',17)+'Listen','soft voice'):''}</div></div></div>
 <section class="pulse card"><div class="hd"><h2>${ic('Activity',21)} ${live?'Participation':'Market pulse'}</h2>${btn('pulse',ic('Info',17),'ib','About this score')}</div>
 <button class="gauge" data-act="pulse" aria-label="${live?'Advancing share':'Market score'} ${b.score} of 100, ${esc(b.band.t)}">${gauge(b.score)}<div><b>${b.score}</b><span>${live?'%':'/100'}</span><strong>${esc(b.band.t)}</strong></div></button>
 <div class="breadth">${btn('breadth','Market breadth '+ic('Info',14),'inline')}<span>${fmt(bre.n,0)} stocks</span></div>
 <button class="breadbar" data-act="breadth" aria-label="Show breadth method"><i style="flex:${bre.up}"></i><i style="flex:${bre.flat}"></i><i style="flex:${bre.down}"></i></button>
 <div class="legend"><span><b class="pos">${bre.up}</b> Up</span><span><b>${bre.flat}</b> Flat</span><span><b class="neg">${bre.down}</b> Down</span></div></section>`}
const hd=(title,icon,more='')=>`<div class="hd"><h2>${ic(icon,20)}${title}</h2>${more}</div>`
const tabs=(list,key,s)=>`<div class="tabs">${list.map(v=>btn(key+':'+v,v,s===v?'active':'')).join('')}</div>`
const initials=s=>`<span aria-hidden="true" class="badge" style="--tone:${(s.charCodeAt(0)*113+s.length*63)%335}">${esc(s.slice(0,2))}</span>`
const star=s=>btn('save:'+s,ic('Star',17),'ib star '+(saved.has(s)?'chosen':''),saved.has(s)?'Remove '+s+' from Watchlist':'Add '+s+' to Watchlist')
const symTitle=s=>`<span class="sym">${initials(s)}<span><b>${esc(s)}</b><small>${esc(by.get(s)?.name||'Company')}</small></span></span>`
function signals(filtered=all,short=false){
 let array=filtered.filter(i=>tab==='All'||tab==='Overlap'&&i.engines.length>1||tab==='Daily'&&i.engines.some(e=>codes.includes(e.id))||tab==='Weekly'&&i.engines.some(e=>!codes.includes(e.id)))
 if(!array.length)return empty('No matching selections','An overlap needs the same name in two or more strategies on the same date.')
 return `<div class="sigtable">${D.daily.date===D.weekly.engines[0]?.date?'':'<p class="meta">Daily '+date(D.daily.date)+' · Weekly '+date(D.weekly.engines[0]?.date)+'</p>'}<div class="row labels"><span>Company</span><span>Strategy</span><span>Price</span><span>1D</span><span></span></div>`+array.slice(0,short?6:100).map(o=>{let x=by.get(o.sym),e=o.engines[0],mix=o.engines.length>1
 return `<div class="sig"><button class="row" data-act="stock:${esc(o.sym)}">${symTitle(o.sym)}<span class="strategy"><span class="tag ${mix?'purple':codes.includes(e.id)?'blue':'green'}">${mix?ic('Layers',13)+' '+o.engines.length+' '+(family(o)==='Both'?'rules':family(o).toLowerCase()):esc(method(e.id)[1])}</span><small>${date(o.date)}</small></span><span class="num">${x?ru(x.price):'—'}${x&&live&&!x.ts?'<small>'+date(D.screen.date)+'</small>':''}</span>${price(x?.r1d)}</button>${star(o.sym)}</div>`}).join('')+'</div>'
}
const empty=(title,line)=>`<div class="empty">${ic('ScanSearch',28)}<h3>${title}</h3><p>${line}</p></div>`
function art(x){return `<span aria-hidden="true" class="photo img${x.art}"></span>`}
function newsRow(x,featured=false){let i=events.indexOf(x);return `<button class="article ${featured?'featured':''}" data-act="article:${i}">${art(x)}<span><small>${esc(x.source)} · ${stamp(x.date)}</small><b>${esc(x.title)}</b></span></button>`}
function home(){return `<div class="duo">${hero()}</div>${frontMarket()}<div class="duo lower"><section class="card tablebox">${hd('Strategy signals','Radio','<a href="#strategies" class="link">View all</a>')}${tabs(['All','Daily','Weekly','Overlap'],'tab',tab)}${signals(all,true)}</section><section class="card newsbox">${hd('News desk','Newspaper','<a href="#news" class="link">All news</a>')}${events.slice(0,5).map(x=>newsRow(x)).join('')}</section></div><section class="card section">${hd('Sector pulse','ChartColumn','<a class="link" href="#markets">Markets</a>')}${sectorGrid()}</section>`}
function sectorGrid(){return `<div class="sectors">${sectors(period==='r1d'?stocks:D.screen.rows,period).map(s=>btn('sector:'+s.name,`<div>${esc(s.name)}</div><strong class="${color(s.median)}">${pct(s.median)}</strong><small>${s.n} stocks</small>`,color(s.median)+'bg '+(sector===s.name?'picked':''))).join('')}</div>`}
function pageHead(title,desc,right=''){return `<div class="pagehead"><div><h1>${title}</h1><p>${desc}</p></div>${right}</div>`}
function markets(){
 return pageHead('Markets','Sector medians · '+(period==='r1d'?briefDate():date(D.screen.date,true)+' close'),tabs(['1D','1W','1M'],'period',{r1d:'1D',r1w:'1W',r1m:'1M'}[period]))+sectorGrid()+`<section class="card section space" id="universe">${hd(esc(sector==='All'?'All companies':sector),'ChartCandlestick',sector==='All'?'':btn('sector:All','Clear filter','link'))}
 <div class="filters">${querybar('Filter by company or symbol')}${tabs(['Cap','Gainers','Losers'],'sort',sort)}</div><div id="list">${stockRows()}</div></section>`
}
function querybar(label){return `<label class="query">${ic('Search')}<input id="find" autocomplete="off" aria-label="${label}" placeholder="${label}" value="${esc(needle)}"></label>`}
function filtered(xs,q){return xs.filter(x=>(x.sym+' '+x.name+' '+x.sector).toLowerCase().includes(q.trim().toLowerCase()))}
function stockRows(){let a=filtered((period==='r1d'?stocks:D.screen.rows).filter(x=>(sector==='All'||x.sector===sector)),needle).sort((a,b)=>sort==='Cap'?b.mcap_cr-a.mcap_cr:finite(a[period])&&finite(b[period])?(b[period]-a[period])*(sort==='Losers'?-1:1):Number(finite(b[period]))-Number(finite(a[period])))
 return a.length?`<p class="meta">${a.length} results · ${period.slice(1).toUpperCase()} change</p>`+a.slice(0,limit).map(s=>stockRow(s)).join('')+(a.length>limit?btn('more','Load more','soft centered'):''):empty('No matches','Try another symbol or clear the filter.')}
function stockRow(s,k=period){return `<div class="stockrow"><button data-act="stock:${esc(s.sym)}">${symTitle(s.sym)}<span class="num">${ru(s.price)}${live&&!s.ts?'<small>'+date(D.screen.date)+' close</small>':''}</span>${price(s[k])}</button>${star(s.sym)}</div>`}



function ruleLab(){
 const rows=blendMatches(all,stocks,scope,guards)
 const linked=all.filter(o=>family(o)==='Both').length
 return `<section class="card section fusion">${hd('Strategy lab','Combine',btn('aboutRules','How it works','link'))}
 <p>Start with the latest recorded selections. Add your own conditions to see which companies still qualify.</p>
 <div class="mixrow">${tabs(['All','Daily','Weekly','Both'],'scope',scope)}<small>${linked} matched daily and weekly on the same date</small></div>
 <div class="chips">${['trend','quality','value','momentum','high','rising'].map(k=>btn('guard:'+k,(guards.includes(k)?ic('Check',14):'')+filters[k][0],guards.includes(k)?'active':'')).join('')}</div>
 <div class="hd"><strong>${rows.length} of ${all.length} listings</strong>${btn('clearLab','Reset','link')}</div>
 <div class="lablist">${rows.map(o=>btn('stock:'+o.sym,`<span><b>${esc(o.sym)}</b><small>${family(o)} · ${date(o.date)}</small></span>${price(by.get(o.sym).r1d)}`,'labstock')).join('')||`<p>${scope==='Both'&&!linked?'No cross-engine overlap. Two weekly rules alone do not count as Both.':'No eligible quotes meet your conditions.'}</p>`}</div>
 <small>1D prices · ${briefDate()} &nbsp; / &nbsp; Fundamentals · ${date(D.screen.date)}. Unpriced companies are excluded. Filters stay on this device.</small></section>`
}


function strategies(){
 const d=D.daily,w=D.weekly,b=D.book.at(-1),f=w.days.at(-1)
 return pageHead('Strategies','Daily Tripwire rules and weekly Rulebook screens. Paper observations only.',btn('gate',ic('ShieldCheck')+'Market gate · '+D.gate.passed+'/'+D.gate.checks.length,'soft'))+
 `<div class="books"><button class="card" data-act="book:d"><small>Tripwire · ${date(b.day)} · Paper result</small><h2>${sign(b.openR+b.closedR)} R</h2><span>${b.open} open · ${b.closed} closed</span>${spark(D.book.map(o=>o.openR+o.closedR))}</button><button class="card" data-act="book:w"><small>Rulebook · ${date(w.date)} · Paper P&L</small><h2>${pnl(f.equity)}</h2><span>${f.open_n} open ${f.restated?'· Revised '+date(f.restated.on):''}</span>${spark(w.days.map(x=>x.equity))}</button></div>
 ${ruleLab()}<div class="duo lower"><section class="card tablebox">${hd('Latest selections','Radio',btn('aboutRules',ic('Info'),'ib','How overlaps work'))}${tabs(['All','Daily','Weekly','Overlap'],'tab',tab)}${signals()}</section>
 <section class="card section fit">${hd('Rule library','Layers')}${[d,w].map((x,i)=>`<h3>${['Daily','Weekly'][i]} · ${date(x.engines[0].date)}</h3>${x.engines.map(o=>btn('engine:'+o.id,`<span>${esc(method(o.id)[1])}</span><b>${o.selected} listed</b>`,'keyrow')).join('')}`).join('')}<p>Open any rule to check passes, selections and recorded exclusions.</p></section></div>`
}
function newsPage(){
 return pageHead('News desk','Latest headline · '+stamp(events[0].date),'<div class="actions">'+btn('freshNews',ic('RefreshCw'),'ib','Refresh news')+btn('brief',ic('Sparkles')+'Market brief','primary')+'</div>')+`<div class="pressgrid">${events.slice(0,3).map(x=>newsRow(x,true)).join('')}</div><section class="section card space">${tabs(['All','Markets','Watchlist','Saved','Companies','Currencies','Energy','Policy'],'group',group)}<div class="filters">${querybar('Search headlines and sources')}</div><div class="newslist" id="list">${newsMatches()}</div></section>`
}
function newsMatches(){
 let a=events.filter(x=>(!x.archived||group==='Saved')&&(group==='Watchlist'&&x.syms.some(s=>saved.has(s))||group==='All'||group===x.category||group==='Saved'&&bookmarks.has(x.url))&&(x.title+' '+x.source).toLowerCase().includes(needle.toLowerCase()))
 return a.length?a.slice(0,limit).map(x=>newsRow(x)).join('')+(a.length>limit?btn('more','Load more','soft centered'):''):empty('No stories here',group==='Saved'?'Bookmark an article to read it here.':'Change the topic or search phrase.')
}
function watch(){
 const names=[...saved].map(s=>by.get(s)).filter(Boolean)
 let news=events.filter(x=>!x.archived&&x.syms.some(s=>saved.has(s)))
 return pageHead('Watchlist','Your saved companies and research notes on this device.',btn('search',ic('Plus')+'Add company','primary'))+
 `<div class="books">${btn('portfolio','<small>Paper portfolio · '+Object.keys(lots).length+' holdings</small><h2>'+ru(holdings(lots,by).value)+'</h2><span>View positions</span>','card')}${btn('alerts','<small>Price alerts</small><h2>'+alerts.filter(a=>!a.hit).length+' active</h2><span>'+alerts.filter(a=>a.hit).length+' reached · Manage</span>','card')}</div><div class="duo"><section class="card section fit">${hd('My companies','Star')} ${names.length?names.map(x=>stockRow(x,'r1d')+(notes[x.sym]?`<p class="memo">${esc(notes[x.sym])}</p>`:'')).join(''):empty('Build your watchlist','Star a company to keep its price, strategy matches and notes here.')+btn('search','Find companies','soft centered')}${[...saved].filter(s=>!by.has(s)).map(s=>btn('save:'+s,'Remove unavailable symbol '+esc(s),'soft')).join('')}</section><section class="card section fit">${hd('Related news','Newspaper')}${news.length?news.slice(0,12).map(x=>newsRow(x)).join(''):empty('No matched headlines','Stories appear here when the feed identifies a watched company.')}</section></div>`
}
function render(){
 unmount?.();document.body.classList.toggle('still',reduced())
 let pages={home,markets,strategies,news:newsPage,watch}
 if(!Object.hasOwn(pages,page))page='home'
 document.title='Radar · '+nav.find(x=>x[0]===page)[1]
 app.innerHTML=shell()+`<main class="wrap">${bodyContent()}</main><footer class="wrap"><span>Radar · Published close ${date(D.screen.date,true)} · Research and paper records only</span>${btn('settings',ic('Clock3',15)+'Data & sources','link')}</footer>`
 if($('#earth'))unmount=drawEarth($('#earth'),reduced())
 voiceIcon()
}
function newsDetail(x){
 return `<div class="poster">${art(x)}</div><small>${esc(x.source)} · ${stamp(x.date)}</small><h2>${esc(x.title)}</h2><p>${esc(x.category)}${x.topic?' · '+esc(x.topic):''}</p><div class="line"><a class="primary" target="_blank" rel="noopener noreferrer" href="${esc(x.url)}">${ic('BookOpen')} Read original</a>${btn('bookmark:'+events.indexOf(x),ic(bookmarks.has(x.url)?'BookmarkCheck':'Bookmark')+(bookmarks.has(x.url)?'Saved':'Save'),'soft')}</div><p>Illustrative cover image. Read the publisher’s article for the full report.</p>${x.syms.filter(s=>by.has(s)).map(s=>stockRow(by.get(s),'r1d')).join('')}<h3>More headlines</h3>`+events.filter(v=>v.category===x.category&&v!==x).slice(0,3).map(v=>newsRow(v)).join('')
}
function company(s){
 let x=by.get(s),data=all.filter(z=>z.sym===s),news=events.filter(v=>v.syms.includes(s))
 let range=x&&[x.price,x.low52,x.high52].every(finite)&&x.low52<x.high52&&x.price<=x.high52&&x.price>=x.low52
 return `<div class="hd">${symTitle(s)}${star(s)}</div>${x?`<div id="companyQuote" data-sym="${esc(s)}">${quoteDOM(x)}</div>${toolsFor(s)}
 <div id="history"><small>Loading price history…</small></div>
 <small>Reference data · ${date(D.screen.date,true)}</small>
 <h3>52-week range</h3>${range?`<div class="range"><i style="left:${(x.price-x.low52)/(x.high52-x.low52)*100}%"></i></div>`:''}<div class="hd">${ru(x.low52)}<span>${ru(x.high52)}</span></div>
 ${val('200-day average',ru(x.sma200))}${val('One month',price(x.r1m))}${val('One year',price(x.r1y))}${val('P/E',fmt(x.pe))}${val('Return on capital',finite(x.roce)?fmt(x.roce,1)+'%':'—')}${val('RSI',fmt(x.rsi,1))}`:'<p>Price unavailable in this screen.</p>'}
 <h3>Strategy matches</h3>${data.flatMap(z=>z.engines.map(y=>btn('engine:'+y.id,`<span>${esc(method(y.id)[1])}<small>${date(z.date)} · ${esc(y.state)}${finite(y.score)?' · '+y.score+'/100':''}</small></span>${ic('Layers')}`,'keyrow')+(y.checks||[]).map(c=>`<p>${esc(c)}</p>`).join('')||'')).join('')||'<p>No current selections.</p>'}
 ${eng.flatMap(e=>e.skips.filter(z=>z[0]===s).map(z=>'<h3>'+esc(method(e.id)[1])+' · skipped</h3><p>'+esc(z[1])+'</p>')).join('')}<h3>My research note</h3><textarea maxlength="1500" placeholder="What would change my mind?" aria-label="Research note">${esc(notes[s])}</textarea>${btn('note:'+s,'Save to Watchlist','soft')}
 ${news.length?'<h3>Company news</h3>'+news.slice(0,5).map(v=>newsRow(v)).join(''):''}`
}
function engine(k){
 let e=eng.find(o=>o.id===k)
 return `<h2>${esc(method(k)[1])}</h2><p>${esc(method(k)[2])}</p><small>${codes.includes(k)?'Daily · Tripwire':'Weekly · Rulebook'} · ${date(e.date,true)}</small>${val('Evaluated',fmt(e.eligible,0))}${val('Passed',fmt(e.passed,0))}${val('Selected',fmt(e.selected,0))}
 <h3>Listed companies</h3>${e.names.map(s=>btn('stock:'+s.sym,symTitle(s.sym)+`<span>${finite(s.score)?s.score+'/100':esc(s.state)}</span>`,'keyrow')).join('')||'<p>No selections in this run.</p>'}
 ${e.skips.length?`<details><summary>Why were ${e.skips.length} others skipped?</summary>${e.skips.map(([s,why])=>`<p><b>${esc(s)}</b> · ${esc(why)}</p>`).join('')}</details>`:''}`
}
function book(k){
 let a=D.weekly.days,f=a.at(-1),o=f.restated?.was,b=D.book.at(-1)
 return k==='w'?`<small>Rulebook · ${date(f.date,true)} · Paper ledger</small><div class="big">${pnl(f.equity)}</div><p>Cumulative result across four screens</p>${spark(a.map(x=>x.equity),true)}${val('Open entries',f.open_n)}${val('Realised',pnl(f.realised))}${val('Unrealised',pnl(f.unrealised))}${a.length>1?val('Since '+date(a.at(-2).date),pnl(f.equity-a.at(-2).equity)):''}${o?`<h3>Revised ${date(f.restated.on,true)}</h3><p>${esc(f.restated.reason)}</p>${val('First filed · '+o.open_n+' open',pnl(o.equity))}${val('Correction to '+date(f.date),pnl(f.equity-o.equity))}`:''}<h3>Open entries</h3>${D.weekly.open.map(x=>btn('stock:'+x.sym,`<span>${esc(x.sym)}<small>${date(x.entryDay)} · ${esc(method(x.engine)[1])}</small></span><span>${ru(x.entry)}</span>`,'keyrow')).join('')}`:
 `<small>Tripwire · ${date(b.day,true)} · Paper snapshot</small><div class="big">${sign(b.closedR+b.openR)} R</div><p>Price result in units of initial risk, before costs. Kept separate from Rulebook’s rupee ledger.</p>${spark(D.book.map(x=>x.openR+x.closedR),true)}${val(b.open+' open',sign(b.openR)+' R')}${val(b.closed+' closed',sign(b.closedR)+' R')}${val('Missing marks',b.unmarked)}<h3>By strategy</h3>${Object.entries(b.engines).map(([k,z])=>val(esc(method(k)[1]),sign(z.openR+z.closedR)+' R')).join('')}<p>Raw results cover different numbers of entries and holding periods. They do not establish a winning strategy.</p>`
}
function searchhits(q=''){let rows=filtered([...by.values()],q).sort((a,b)=>Number(b.sym===q.toUpperCase())-Number(a.sym===q.toUpperCase())||b.mcap_cr-a.mcap_cr).slice(0,20);return rows.map(o=>stockRow(o,'r1d')).join('')||empty('No company found','Check the name or symbol.')}
function detail(type,arg){
 let b=D.bar,m=metrics[arg],s=D.screen
 switch(type){
 case 'article':return newsDetail(events[arg])
 case 'stock':return company(arg)
 case 'book':return book(arg)
 case 'engine':return engine(arg)
 case 'brief':return brief()
 case 'heat':return mapView()
 case 'scan':return scanView()
 case 'compare':return compare()
 case 'alerts':return alertView()
 case 'portfolio':return portfolio()
 case 'clock':return quoteDetails()
 case 'target':return target(arg)
 case 'lot':return lot(arg)
 case 'instrument':return instrument(arg)
 case 'metric':{let [name,a,day,sub]=m,flows=arg==2||arg==3
 return `<small>${date(day,true)} · ${sub}</small><h2>${name}</h2><div class="big">${flows?pnl(a.at(-1))+' Cr':fmt(a.at(-1))+(arg==4?'%':'')}</div>${spark(a,true)}<p>Last ${a.length} available observations${flows?' · Provisional NSE reports':''}</p>${a.map((v,i)=>val(date(flows?D.flows[i].date:b.history[i].nifty_date),fmt(v))).reverse().join('')}`}
 case 'pulse':if(live)return '<h2>Participation</h2><p>Percentage of priced stocks above +0.05% today, rounded to a whole number.</p>'+val('Advancing',bre.up+' / '+bre.n)+val('Quote time',briefDate())+btn('breadth','Breadth details','link')+'<h3>Published market pulse</h3>'+val(date(b.nifty_date),b.score+' / 100')+btn('barometer','View the close report','link')
 case 'barometer':return `<h2>Market pulse</h2><p>${esc(b.band.t)} · ${b.score} / 100 · ${date(b.nifty_date,true)}</p>${b.parts.map(x=>val(esc(x.label),fmt(x.score,1))+`<p>${esc(x.detail)} · ${x.weight}% weight</p>`).join('')}<p>The published barometer uses its own snapshot. Its participation count may differ from Radar’s screen.</p>`
 case 'breadth':return `<h2>Market breadth</h2><p>${briefDate()} · ${bre.n} daily changes. The screen counts moves above +0.05% as up and below −0.05% as down. Both endpoints count as flat.</p>${val('Up',bre.up)}${val('Flat',bre.flat)}${val('Down',bre.down)}${!live&&s.summary?.advancing!==bre.up?`<h3>Why two counts?</h3><p>The published summary reports ${fmt(s.summary?.advancing,0)} advances. Radar counted ${bre.up} from individual daily changes. The reason for the difference is unverified.</p>`:''}<a href="#markets" class="soft">Explore the screen</a>`
 case 'gate':return `<h2>Market gate</h2><p>${date(D.gate.date,true)} · Tripwire · ${D.gate.on?'Open':'Off'}</p>`+D.gate.checks.map(x=>`<h3>${x.ok?'Pass':'Fail'} · ${esc(x.rule)}</h3><p>${esc(x.value)}</p>`).join('')
 case 'aboutRules':return `<h2>How selections work</h2><p>Tripwire runs three daily engines. Rulebook runs four weekly screens. Radar groups identical symbols for the same run date. The lab starts with two optional filters, a price above the 200-day average and return on capital of at least 20%. All selected filters must pass. Both requires one listing from each family on that date. An overlap means at least two rules listed a name.</p><p>A listing is a research observation. The paper book records entries separately. Radar excludes the experimental trailing variant and voided observations. More matches do not establish higher returns.</p>`
 case 'search':return `<label class="query">${ic('Search')}<input id="lookup" autocomplete="off" placeholder="Company or symbol" aria-label="Search companies"></label><div id="results">${searchhits()}</div>`
 case 'settings':return `<h2>Display & data</h2>${btn('clock',ic('Clock3')+'Session monitor','soft')}<h3>Motion</h3>${tabs(['System','Off'],'motion',mode==='off'?'Off':'System')}<h3>${esc(feedStatus)}</h3><p>${lastFetch?'Last check '+lastFetch:'Using the published edition.'}</p>${btn('refresh',ic('RefreshCw')+'Refresh data','soft')}${val('Market screen',date(s.date,true))}${val('Market pulse',date(b.nifty_date,true))}${val('Latest headline',stamp(events[0].date))}${val('Tripwire selections',date(D.daily.date,true))}${val('Rulebook ledger',date(D.weekly.date,true))}<p>These are published snapshots. Quotes can lag. Research and simulation only. All times are in India.</p><details><summary>Source files</summary>${Object.entries(sources).map(([k,path])=>`<a target="_blank" rel="noopener" class="keyrow" href="https://raw.githubusercontent.com/caakshayk1-boop/${path}">${k} ${ic('ExternalLink',16)}</a>`).join('')}</details><h3>Install Radar</h3><p>On iPhone, use Safari’s Share menu and Add to Home Screen. On Android, open Chrome’s menu and select Install app or Add to Home screen.</p><p>Your notes, saved companies and articles stay in this browser. Clearing site data removes them.</p><a target="_blank" href="./assets/credits.txt" class="link">Asset credits</a>`
 }
}


function show(k,v,replace=false){
 if(!replace)focusList.push([k,v,panel.scrollTop,$('#lookup')?.value])
 panel.innerHTML=`<div class="modalhead">${focusList.length>1?btn('back','Back','link'):'<b>Radar</b>'}${btn('close',ic('X'),'ib','Close')}</div><div class="inside">${detail(k,v)}</div><div id="feedback" role="status"></div>`
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
 if($('#lookup'))$('#lookup').focus()
 if(k==='stock'&&by.has(v))loadChart(v)
 if(k==='brief'&&production){
 const session=live,day=live?view.c.session:D.screen.date,slot=$('#ai')
 fetch('/api/synopsis'+(session?'?mode=session':''),{signal:AbortSignal.timeout(18000)}).then(r=>r.json()).then(v=>{
 if(v?.date===day&&v.text&&session===!!v.asOf&&(!session||Math.abs(view.newest-v.asOf)<600)){ai=v;if(slot?.isConnected)slot.innerHTML=aiCopy(v)}
 }).catch(()=>{})
 }
}
function closePanel(){panel.close();focusList=[]}
function voiceIcon(){document.querySelectorAll('.voice').forEach(el=>el.innerHTML=activeVoice?ic('CircleStop')+'Stop':ic('Headphones')+'Listen')}
function audio(){
 if(activeVoice){speechSynthesis.cancel();activeVoice=false;voiceIcon();return}
 const u=new SpeechSynthesisUtterance([current.title+' '+current.sub,ai?.date===(live?view.c.session:D.screen.date)&&live===!!ai.asOf&&(!live||Math.abs(view.newest-ai.asOf)<600)?ai.text:'',...current.facts].join(' ').replaceAll('₹',' rupees ').replaceAll('−','minus '))
 u.lang='en-IN';activeVoice=true;voiceIcon()
 u.onend=()=>{activeVoice=false;voiceIcon()};u.onerror=e=>{u.onend();if(!['interrupted','canceled'].includes(e.error)){toast('Audio unavailable. Opening the brief.');if(!panel.open)show('brief')}}
 speechSynthesis.speak(u)
}
function go(k){if(page===k)render();else location.hash=k}
function reloadList(){if($('#list'))$('#list').innerHTML=page==='news'?newsMatches():stockRows()}
document.addEventListener('input',e=>{
 if(e.target.id==='find'){needle=e.target.value;limit=30;reloadList()}
 if(e.target.id==='lookup')$('#results').innerHTML=searchhits(e.target.value)
})
document.addEventListener('click',e=>{
 if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left){closePanel();return}
 if(e.target.closest('a[href^="#"]')){if(panel.open)closePanel();if(e.target.closest('a').hash===location.hash)window.scrollTo(0,0)}
 let el=e.target.closest('[data-act]');if(!el)return
 const [k,v]=el.dataset.act.split(/:(.*)/)
 if(editDesk(k,v))return
 switch(k){
 case 'close':closePanel();break
 case 'back':{let [,,y,q]=focusList.pop();show(...focusList.at(-1).slice(0,2),true);if(q&&$('#lookup')){$('#lookup').value=q;$('#results').innerHTML=searchhits(q)}panel.scrollTop=y;break}
 case 'sector':sector=v;needle='';limit=30;go('markets');if(page==='markets')$('#universe').scrollIntoView({block:'start'});break
 case 'period':period={ '1D':'r1d','1W':'r1w','1M':'r1m'}[v];render();break
 case 'tab':tab=v;render();break
 case 'group':group=v;limit=30;render();break
 case 'sort':sort=v;limit=30;render();break
 case 'more':limit+=30;reloadList();break
 case 'voice':audio();break
 case 'save':case 'note':{
 if(k==='note'){notes[v]=$('textarea').value.trim();save('notes',notes);saved.add(v)}
 else if(saved.has(v))saved.delete(v);else saved.add(v)
 if(save('saved',[...saved]))toast(saved.has(v)?'Saved to Watchlist':'Removed from Watchlist')
 document.querySelectorAll('.star').forEach(z=>{if(z.dataset.act==='save:'+v)z.outerHTML=star(v)})
 if(live)current=sessionBrief()
 if(page==='watch'||!panel.open)render()
 if($('#screened'))$('#screened').innerHTML=scanResults()
 break}
 case 'bookmark':{
 let u=events[v].url
 if(bookmarks.has(u))bookmarks.delete(u);else bookmarks.add(u)
 if(bookmarks.has(u))archive[u]=events[v];else delete archive[u];save('archive',archive);save('stories',[...bookmarks]);show('article',v,true);if(page==='news')reloadList();break}
 case 'motion':mode=v.toLowerCase();save('motion',mode);render();show('settings','',true);break
 case 'refresh':closePanel();poll(true);freshNews();sync(!production);break
 default:show(k,v)
 }
})
panel.addEventListener('cancel',()=>focusList=[])
document.addEventListener('keydown',e=>{if(D&&((e.key.toLowerCase()==='k'&&(e.metaKey||e.ctrlKey))||(e.key==='/'&&!/INPUT|TEXTAREA/.test(e.target.tagName)))){e.preventDefault();show('search')}})
addEventListener('hashchange',()=>{
 if(!D)return
 if(panel.open)closePanel()
 page=location.hash.slice(1)||'home';tab='All';group='All';limit=30;needle='';sort='Cap'
 if(page!=='markets'){sector='All';period='r1d'}
 render();if(sector!=='All'&&$('#universe'))$('#universe').scrollIntoView();else window.scrollTo(0,0)
})
function newest(k,v){return ({screen:()=>v.date,bar:()=>v.nifty_date,news:()=>v[0].date,wire:()=>v[0].date,book:()=>v.at(-1).day,flows:()=>v.at(-1).date})[k]?.()||v.date}
async function sync(manual){
 if(syncing)return toast('Refresh in progress')
 syncing=true;if(manual)toast('Checking published feeds…')
 const data={...D},before=JSON.stringify(D);let ok=0
 await Promise.all(Object.keys(sources).map(async k=>{
 try{
 let obj
 if(location.hostname==='radar.askakshay.com'){
 const r=await fetch('/api/feed/'+k,{cache:'no-store',signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error(k);obj=await r.json()
 }else obj=await loadRaw(k)
 if(Date.parse(newest(k,obj))>=Date.parse(newest(k,D[k]))&&(!['bar','screen'].includes(k)||(k==='bar'?obj.history.length>1:sectors(obj.rows).length>0))){data[k]=obj;ok++}
 }catch{}
 }))
 lastFetch=stamp(new Date());syncing=false
 feedStatus=ok===Object.keys(sources).length?'9 published files loaded':ok?`${ok} of ${Object.keys(sources).length} feeds checked`:'Using saved edition'
 if(JSON.stringify(data)!==before&&!panel.open&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)){
 const prior=D
 try{D=data;digest();render();try{localStorage.setItem('rd:feed',JSON.stringify(D))}catch{}}catch{D=prior;digest();render()}
 }
 if(manual)toast(feedStatus)
}
async function start(){
 try{
 let past=read('feed',null),r
 try{r=await (await fetch('./edition.json')).json()}catch{if(!past)throw Error();r=past}
 D=r
 if(past)for(let k in sources){try{if(Date.parse(newest(k,past[k]))>Date.parse(newest(k,D[k])))D[k]=past[k]}catch{}}
 digest();render()
 if(production){
 poll();freshNews();sync(false)
 let last=Date.now()
 setInterval(()=>{if(!document.hidden&&(clock().active||Date.now()-last>=120000)){last=Date.now();poll()}},15000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){poll();freshNews()}})
 window.addEventListener('online',()=>{poll();freshNews();sync(false)})
 setInterval(()=>freshNews(),180000)
 }
 setInterval(()=>{if(production&&!document.hidden&&!panel.open)sync(false)},300000)
 if('serviceWorker' in navigator&&location.hostname==='radar.askakshay.com')navigator.serviceWorker.register('./sw.js').catch(()=>{})
 }catch(err){console.error(err);app.innerHTML='<div class="loading">Edition unavailable. <a href="./">Retry</a></div>'}
}

function mergeQuotes(){
 view=overlay(D.screen,pack)
 live=!closeOnly&&view.trades.length>0
 by=new Map((live?view.all:D.screen.rows).map(x=>[x.sym,x]))
 stocks=live?view.trades:D.screen.rows
 bre=breadth(stocks);sect=sectors(stocks)
 current=live?sessionBrief():summary()
}
function sessionBrief(){
 const q=pack.tape?.NIFTY,ok=usable(q,Date.now(),view.c),d=ok?(q[0]/q[1]-1)*100:0
 const title=ok?Math.abs(d)<.1?'Nifty steadies,':d>0?'Nifty rises,':'Nifty slips,':'Across the NSE,'
 const sub=bre.up>bre.n/2?'buyers lead.':bre.down>bre.n/2?'sellers lead.':'a split market.'
 const top=sect[0],bottom=sect.at(-1)
 const sentence=`${bre.up} up, ${bre.down} down. `+(top&&top!==bottom?`${esc(top.name)} leads at ${pct(top.median)}.`:`${bre.flat} flat across ${bre.n} shares.`)
 const facts=[`${bre.up} gained, ${bre.down} declined and ${bre.flat} were flat among ${bre.n} shares with eligible quotes. Latest trade ${stamp(view.newest*1000)}.`]
 if(ok)facts.push(`Nifty 50 at ${fmt(q[0])}, ${pct(d)} from the previous close, as of ${stamp(q[2]*1000)}.`)
 if(top&&top!==bottom)facts.push(`By median move, ${top.name} led at ${pct(top.median)} while ${bottom.name} trailed at ${pct(bottom.median)}.`)
 const watched=stocks.filter(x=>saved.has(x.sym)).sort((a,b)=>Math.abs(b.r1d)-Math.abs(a.r1d))
 if(watched.length)facts.push(`Of ${watched.length} priced watchlist names, ${breadth(watched).up} advanced. The biggest absolute move was ${watched[0].sym} at ${pct(watched[0].r1d)}.`)
 return {title,sub,sentence,facts}
}
function newsDigest(){
 const fresh=newsList({...D,news:[...moreNews,...D.news]})
 events=linkNames(D.screen.rows,fresh)
 stories=rankNews(events)
 for(const x of events)if(bookmarks.has(x.url))archive[x.url]=x
 for(const x of Object.values(archive))if(bookmarks.has(x.url)&&/^https:\/\//.test(x.url)&&!events.some(e=>e.url===x.url))events.push({...x,archived:true})
 if(bookmarks.size)save('archive',archive)
}
function timeOf(ts,seconds=false){
 return new Date(ts*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{}),timeZone:'Asia/Kolkata'})
}
const age=ts=>{let a=Math.max(0,Math.floor(Date.now()/1e3-ts));return a<60?a+'s':a<3600?Math.floor(a/60)+'m':a<86400?Math.floor(a/3600)+'h':Math.floor(a/86400)+'d'}
function asOf(x){
 return x?.ts?`${stamp(x.ts*1000)} · ${age(x.ts)} ago`:`${date(D.screen.date,true)} close`
}
function briefDate(){return live?`${date(view.c.session)} · ${timeOf(view.newest)} IST`:date(D.screen.date,true)}
function status(){
 const {c,newest,trades}=view,total=D.screen.rows.length
 const timely=live&&!quoteError&&Date.now()-newest*1000<120000&&c.active
 const mode=quoteError?'Feed interrupted':live?(c.active?'Delayed quotes':'Last trades'):closeOnly?'Close view':pendingQuotes||production&&!pack?'Checking quotes':c.active?'No current quotes':'Last close'
 const detail=live?`${timeOf(newest,true)} IST · ${trades.length}/${total}`:`${date(D.screen.date)} · ${total} stocks`
 return `<div class="sessionbar"><div class="wrap statusrow"><button data-act="clock"><i class="led ${timely?'good':live&&!quoteError?'cool':''}"></i><strong>NSE · ${mode}</strong><span>${live&&(!c.active||age(newest).includes('h'))?date(c.session)+' · ':''}${detail}</span>${ic('Info',14)}</button>${btn('check',ic('RefreshCw',16),'ib '+(pendingQuotes?'busy':''),'Refresh prices and headlines')}</div></div>`
}
function quoteDetails(){
 const {c,trades,newest,oldest}=view
 return `<h2>Session monitor</h2><p>India · ${c.phase} · ${date(c.day,true)}</p>
 ${tabs(['Latest','Close'],'basis',closeOnly?'Close':'Latest')}
 <p>${quoteError?'The quote service did not respond. ':''}${live?'Breadth and daily movers use the priced subset below.':`Showing the published screen for ${date(D.screen.date)}.`}</p>
 ${val('Eligible quotes',trades.length+' / '+D.screen.rows.length)}
 ${val('Newest trade',newest?stamp(newest*1000):'—')}${val('Oldest included',oldest?stamp(oldest*1000):'—')}
 ${val('Quote check',lastPoll||'—')}${val('Screen & fundamentals',date(D.screen.date,true))}${val('Top headline',stamp(events[0].date))}
 <p>Yahoo Finance via Alpha and Tripwire. Delayed, unofficial prices. Radar checks every 15 seconds during the session while visible. Each symbol has its own trade time. Quotes older than 30 minutes are excluded during trading. After hours, only late-session trades can extend an older close.</p>
 <p>Multi-day returns and technical indicators use the dated screen. Open a company to see its timestamp. The price tape is independent of the Close view.</p>
 ${btn('refresh',ic('RefreshCw')+'Refresh all','primary')} ${btn('settings','Sources','soft')}`
}
function tape(){
 let keys=Object.keys(instruments).filter(k=>pack?.tape?.[k])
 if(!keys.length)return metrics.map((_,i)=>metric(i)).join('')
 return keys.map(k=>{
  let [v,p,t]=pack.tape[k],diff=(v/p-1)*100
  return btn('instrument:'+k,`<div><small>${instruments[k]} <span class="qt">${age(t)}</span></small><div class="tickval">${fmt(v)} <em class="${color(diff)}">${pct(diff)}</em></div></div>${spark((pack.lines?.[k]||[]).map(z=>z[1])).replace(/spark (pos|neg)/,'spark '+color(diff))}`,'metric',instruments[k]+' · '+stamp(t*1000))
 }).join('')+[2,3,4].map(metric).join('')
}
function instrument(k){
 const [v,p,t]=pack.tape[k],lines=pack.lines?.[k]||[]
 return `<small>Delayed · ${stamp(t*1000)}</small><h2>${instruments[k]}</h2><div class="big">${fmt(v)} ${price(100*(v/p-1))}</div>${spark(lines.map(z=>z[1]),true)}
 ${lines.length?`<small>${stamp(lines[0][0]*1000)} to ${stamp(lines.at(-1)[0]*1000)}</small>`:''}
 ${val('Previous close',fmt(p))}${val('Change',sign(v-p))}${val('Last quote',age(t)+' ago')}
 <p>Source · Yahoo Finance via Alpha and Tripwire. Commodity quotes are futures. Feed times may vary.</p>
 ${['NIFTY','INDIAVIX'].includes(k)?btn('metric:'+(k==='NIFTY'?0:1),'Daily history','link'):''}`
}
function shortcuts(){
 return `<div class="launch">${[['heat','Grid2x2','Heatmap'],['scan','ListFilter','Screener'],['compare','Scale','Compare'],['alerts','Bell','Alerts'],['portfolio','Wallet','Portfolio']].map(([key,icon,label])=>btn(key,ic(icon,18)+label+(key==='alerts'&&alerts.some(a=>a.hit)?'<i></i>':''),'tool')).join('')}</div>`
}
function brief(){
 const d=live?view.c.session:D.screen.date,showAI=ai?.date===d&&!!ai?.asOf===live&&(!live||Math.abs(view.newest-ai.asOf)<600)
 return `<div class="eyebrow">${ic('Sparkles')} MARKET BRIEF · ${briefDate()}</div><h2 class="storytitle">${current.title} <i>${current.sub}</i></h2><div id="ai">${showAI?aiCopy(ai):'<small>Based on the figures below</small>'}</div>${current.facts.map(t=>`<p>${esc(t)}</p>`).join('')}${btn('breadth','Check the figures','link')}<h3>In the news</h3>${stories.map(x=>newsRow(x)).join('')}<p>News is ranked by topic and recency. ${live?'Prices are delayed.':'Prices use the dated screen.'} Paper research only.</p>`
}
function aiCopy(v){return '<p class="lead">'+esc(v.text)+'</p><small>Selected by Workers AI · '+(v.asOf?stamp(v.asOf*1000):date(v.date))+'</small>'}


const capOrder=(a,b)=>(b.mcap_cr||0)-(a.mcap_cr||0)
function heatTiles(n,mini=false){
 const key=mini?'r1d':heatPeriod
 const rows=(key==='r1d'?stocks:D.screen.rows).slice().sort(capOrder).filter(x=>mini||heatSector==='All'||heatSector===x.sector).slice(0,n)
 const items=rows.map((x,i)=>{
 const v=x[key],h=v>.05?'11,163,119':v<-.05?'214,53,85':'86,108,146',strength=Math.min(.92,.2+Math.abs(v||0)*.18)
 return `<button data-act="stock:${esc(x.sym)}" class="${i<2?'anchor':''}" style="--tile:rgba(${h},${strength})" title="${esc(x.name)} · ${pct(v)}"><b>${esc(x.sym)}</b><span>${pct(v)}</span></button>`
 })
 return `<div class="mosaic ${mini?'mini':''}">${items.join('')}</div>`
}
function mapView(){
 return `<h2>Market heatmap</h2><small>Largest companies by market cap · ${heatPeriod==='r1d'?briefDate():date(D.screen.date)+' close'}</small>
 <div class="heatcontrols">${tabs(['50','150','All'],'heatN',heatN)}${tabs(['1D','1W','1M'],'heatTime',heatPeriod.slice(1).toUpperCase())}</div>
 ${sectorSelect('heatSelect',heatSector)}<div class="scale"><span>−4%</span><i></i><span>+4%</span></div>${heatTiles(heatN==='All'?Infinity:+heatN)}<p>Colour shows the price move. The two largest companies get extra space. Select a tile for charts, alerts and research.</p>`
}
function frontMarket(){
 const names=stocks.filter(x=>finite(x.r1d)).slice().sort((a,b)=>movers==='Gainers'?b.r1d-a.r1d:a.r1d-b.r1d)
 return `<div class="duo lower marketsPreview"><section class="card section">${hd('Market heatmap','Grid2x2',btn('heat','Expand','link'))}<small>Largest by market cap · 1D · ${briefDate()}</small>${heatTiles(18,true)}</section>
 <section class="card section">${hd('Top movers','TrendingUp',btn('scan','Screen','link'))}${tabs(['Gainers','Losers'],'movers',movers)}${names.slice(0,5).map(x=>stockRow(x,'r1d')).join('')}</section></div>`
}
function sectorSelect(id,s){
 return `<select class="sel" id="${id}" aria-label="Filter sector">${['All',...new Set(D.screen.rows.map(x=>x.sector).filter(Boolean).sort())].map(x=>`<option ${s===x?'selected':''} value="${esc(x)}">${x==='All'?'All sectors':esc(x)}</option>`).join('')}</select>`
}
function scanView(){
 return `<h2>Stock screener</h2><small>1D · ${briefDate()} &nbsp; / &nbsp; Fundamentals · ${date(D.screen.date)}</small>
 <div class="chips presets">${Object.keys(presets).map(k=>btn('preset:'+k,k,JSON.stringify(presets[k])===JSON.stringify(rules)?'active':'')).join('')}</div>
 ${sectorSelect('scanSelect',scanSector)}
 <div class="chips">${Object.entries(filters).map(([k,[name]])=>btn('rule:'+k,(rules.includes(k)?ic('Check',14):'')+name,rules.includes(k)?'active':'')).join('')}</div>
 <div class="hd">${btn('saveScan',ic('Bookmark',16)+'Save screen','link')}${btn('loadScan','Load saved','link')}${btn('resetScan','Reset','link')}</div>
 <div class="query">${ic('Search')}<input id="scanName" aria-label="Search results" placeholder="Filter these results" value="${esc(scanName)}"></div>
 <div id="screened">${scanResults()}</div>`
}
function scanResults(){
 const rows=screenRows(filtered(stocks,scanName),rules,all,saved).filter(x=>scanSector==='All'||scanSector===x.sector).sort((a,b)=>scanSort==='Size'?capOrder(a,b):scanSort==='Rise'?b.r1d-a.r1d:a.r1d-b.r1d)
 return `<div class="hd scanhead"><b>${rows.length} ${rows.length===1?'match':'matches'}</b>${tabs(['Size','Rise','Fall'],'scanSort',scanSort)}</div>`+(rows.length?rows.slice(0,scanLimit).map(x=>stockRow(x,'r1d')).join('')+(rows.length>scanLimit?btn('scanMore','Load more','soft centered'):''):empty('No matches','Remove one condition or try a wider sector.'))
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
 const metrics=[['Price',x=>ru(x.price)],['Time · IST',x=>x.ts?timeOf(x.ts):date(D.screen.date)],['1 day',x=>price(x.r1d)],['1 month',x=>price(x.r1m)],['1 year',x=>price(x.r1y)],['P/E',x=>fmt(x.pe,1)],['ROCE',x=>finite(x.roce)?fmt(x.roce,1)+'%':'—'],['RSI',x=>fmt(x.rsi,1)],['vs 200D',x=>x.sma200>0?price((x.price/x.sma200-1)*100):'—'],['vs 52W high',x=>x.high52>0?price((x.price/x.high52-1)*100):'—'],['Rules',x=>all.filter(o=>o.sym===x.sym).reduce((n,z)=>n+z.engines.length,0)]]
 return `<h2>Compare companies</h2><small>Choose up to three. Tap a symbol to open it.</small>${a.length<3?picker('pickCompare','Add a company'):''}
 ${a.length?`<div class="matrix"><table><thead><tr><th>Metric</th>${a.map(x=>`<th>${btn('drop:'+x.sym,ic('X',15),'ib','Remove '+x.sym)}${btn('stock:'+x.sym,esc(x.sym),'link')}</th>`).join('')}</tr></thead><tbody>${metrics.map(([k,fn])=>`<tr><td>${k}</td>${a.map(x=>`<td>${fn(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:''}
 ${a.length<3?`<h3>${saved.size?'Watchlist & large caps':'Largest companies'}</h3>`+[...new Set([...saved,...D.screen.rows.slice().sort(capOrder).map(x=>x.sym)])].filter(s=>by.has(s)&&!basket.includes(s)).slice(0,5).map(s=>btn('addCompare:'+s,symTitle(s)+ic('Plus'),'keyrow')).join(''):''}
 <p>Daily change uses each displayed price. Multi-day returns and reference levels are from ${date(D.screen.date)}. Rules count latest daily and weekly listings.</p>`
}
function conditions(){
 return alerts.map(a=>`<div class="condition">${btn('stock:'+a.sym,`<span>${esc(a.sym)} · ${a.side==='Above'?'≥':'≤'} ${ru(a.target)}<small>${a.hit?'Reached '+ru(a.px)+' · '+stamp(a.hit*1000):'Watching · '+ru(by.get(a.sym)?.price)}</small></span>`,a.hit?'pos':'')}${btn('removeAlert:'+a.id,ic('Trash2',17),'ib','Delete alert for '+a.sym)}</div>`).join('')
}
function alertView(){
 return `<h2>Price alerts</h2><p>One-time checks while Radar is open and visible. Only new session trades up to 20 minutes old can trigger. No background notifications.</p>
 ${picker('pickAlert','Search for a company')}${conditions()||'<p>Set a level to watch from any company.</p>'}`
}
function target(s){
 let x=by.get(s)
 return `${symTitle(s)}<h2>Price alert</h2><p>${ru(x.price)} · ${asOf(x)}</p>${tabs(['Above','Below'],'direction',side)}
 <label class="field">Target in ₹<input type="number" min="0.01" step="0.01" id="target" inputmode="decimal" placeholder="${fmt(x.price).replaceAll(',','')}"></label>
 ${btn('arm:'+s,'Set alert','primary')}<p>Checks the next reported trades at or ${side.toLowerCase()} your target while Radar is open. Delayed prices can miss moves. No background notifications.</p>`
}
function portfolio(){
 const a=holdings(lots,by)
 return `<small>On this device · Paper positions</small><h2>My portfolio</h2>
 ${a.list.length?`<div class="big">${ru(a.value)} ${price(a.percent)}</div>${val('Cost',ru(a.cost))}${val('Unrealised P&L',pnl(a.profit))}<small>${a.n} of ${a.list.length} included · ${briefDate()}</small>
 ${a.list.sort((a,b)=>b.mark-a.mark).map(p=>`<div class="position">${btn('lot:'+p.sym,`<span>${esc(p.sym)}<small>${p.qty} × ${ru(p.avg)} · ${p.x?asOf(p.x):'No quote'}</small></span><span>${ru(p.mark)}<small class="${color(p.change)}">${pnl(p.change)}</small></span>`,'keyrow')}<i style="width:${a.value?100*p.mark/a.value:0}%"></i></div>`).join('')}`:'<p>Track your own positions with quantity and average cost. No broker connection.</p>'}
 ${picker('pickLot','Add or edit a holding')}<p>Tap a position to edit it. Totals exclude missing prices, dividends, taxes and fees. Blue bars show portfolio weight.</p>`
}
function lot(s){
 const x=by.get(s),p=lots[s]
 return `${symTitle(s)}<h2>${p?'Edit':'Add'} holding</h2><p>Paper portfolio · ${ru(x?.price)} ${x?asOf(x):''}</p>
 <label class="field">Quantity<input id="quantity" inputmode="numeric" type="number" min="1" value="${p?.qty||''}"></label>
 <label class="field">Average cost in ₹<input id="cost" type="number" min=".01" step=".01" inputmode="decimal" value="${p?.avg||x?.price||''}"></label>
 <div class="line">${btn('storeLot:'+s,'Save holding','primary')}${p?btn('deleteLot:'+s,'Remove','soft'):''}</div>`
}


function quoteDOM(x){return `<div class="big">${ru(x.price)} ${price(x.r1d)}</div><small>${esc(x.sector)} · ${asOf(x)}</small>`}
function toolsFor(s){
 return `<div class="stockactions">${btn('target:'+s,ic('Bell',16)+'Alert','soft')}${btn('addCompare:'+s,ic('Scale',16)+'Compare','soft')}${btn('lot:'+s,ic('Wallet',16)+'Holding','soft')}</div>`
}
async function loadChart(s){
 const el=$('#history')
 if(!el)return
 let data=charts.get(s)
 try{
 if(!data||Date.now()-data.loaded>120000){
 const res=await fetch('/api/history?s='+encodeURIComponent(s),{signal:AbortSignal.timeout(16000)})
 if(!res.ok)throw Error()
 data=await res.json();data.loaded=Date.now()
 if(!data.daily?.length&&!data.day?.length)throw Error()
 charts.set(s,data)
 }
 if(!el.isConnected)return
 drawChart(s,data.day.length>=2?'1D':'1M')
 }catch{el.innerHTML=`<small>History unavailable. ${btn('retryChart:'+s,'Retry','link')}</small>`}
}
function drawChart(s,range){
 const {daily,day,forming}=charts.get(s)
 const intraday=range==='1D'
 const points=intraday?day:daily.slice(-({ '1M':22,'3M':66,'6M':132 })[range])
 const z=trace(points),box=$('#history')
 const head=tabs(['1D','1M','3M','6M'],'chart',range)
 if(!z){box.innerHTML=head+'<p>No prices available for this range.</p>';return}
 const last=points.length-1,dir=points[last][1]>=points[0][1]?'pos':'neg'
 const when=t=>intraday?timeOf(t):date(t*1000)
 box.innerHTML=`<div class="hd">${head}<b>${price((points[last][1]/points[0][1]-1)*100)}</b></div>
 <div class="plot ${dir}"><svg viewBox="0 0 1000 320" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".3"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><polygon points="0,320 ${z.line} 1000,320" fill="url(#shade)"/><polyline points="${z.line}" stroke="currentColor" stroke-linejoin="round" stroke-width="2" vector-effect="non-scaling-stroke" fill="none"/></svg><i id="cursor"></i><b id="dot"></b><input aria-label="Inspect a chart point" min="0" max="${last}" value="${last}" type="range" id="scrub"></div>
 <div class="hd"><small>${when(points[0][0])}</small><strong id="point"></strong><small>${when(points[last][0])}</small></div>
 <small>${intraday?'Intraday · '+date(points[last][0]*1000):'Daily'+(forming?' · last bar forming':'')} · first to last · IST</small>`
 const track=$('#scrub')
 function cursor(){
 const i=+track.value,[t,v]=points[i],[x,y]=z.coords[i]
 $('#point').textContent=when(t)+' · '+ru(v)
 track.setAttribute('aria-valuetext',$('#point').textContent)
 $('#cursor').style.left=$('#dot').style.left=x/10+'%';$('#dot').style.top=y/3.2+'%'
 }
 track.oninput=cursor;cursor()
}
function updateBody(){
 const strip=$('.strip'),left=strip?.scrollLeft||0
 if(strip)strip.innerHTML=tape(),strip.scrollLeft=left
 if($('.sessionbar'))$('.sessionbar').outerHTML=status()
 if(panel.open){
 const [k,v]=focusList.at(-1)||[]
 const sym=$('#companyQuote')?.dataset.sym
 if(sym&&by.has(sym))$('#companyQuote').innerHTML=quoteDOM(by.get(sym))
 if(['heat','clock','compare','portfolio','alerts','scan'].includes(k)&&!panel.querySelector('input:focus,textarea:focus,select:focus')&&!panel.querySelector('#options:not(:empty)')&&!$('#feedback')?.textContent){
 const scroll=panel.scrollTop,offset=panel.querySelector('.matrix')?.scrollLeft||0
 const active=document.activeElement.dataset.act
 $('.inside').innerHTML=detail(k,v)
 panel.scrollTop=scroll
 if($('.matrix'))$('.matrix').scrollLeft=offset
 if(active)[...panel.querySelectorAll('button')].find(b=>b.dataset.act===active)?.focus({preventScroll:true})
 }
 delayedDraw=true;return
 }
 if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){delayedDraw=true;return}
 delayedDraw=false
 const at=window.scrollY
 const root=$('main'),wrap=document.createElement('div')
 wrap.innerHTML=bodyContent()
 const earth=$('#earth'),dest=wrap.querySelector('#earth')
 if(earth&&dest)dest.replaceWith(earth)
 const focused=document.activeElement.dataset.act
 root.replaceChildren(...wrap.childNodes)
 if(focused)[...root.querySelectorAll('button')].find(o=>o.dataset.act===focused)?.focus({preventScroll:true})
 window.scrollTo(0,at)
 voiceIcon()
}
function bodyContent(){
 const pages={home,markets,strategies,news:newsPage,watch}
 return shortcuts()+pages[page]()
}
async function poll(manual=false){
 if(!production||pendingQuotes||document.hidden)return
 pendingQuotes=true
 const was=pack,prev=view,prior=live
 const oldStatus=quoteError
 if(manual)toast('Checking prices…')
 try{
 const res=await fetch('/api/session',{cache:'no-store',signal:AbortSignal.timeout(18000)})
 if(!res.ok)throw Error()
 const q=await res.json()
 if(!q.quotes||!q.tape)throw Error()
 pack=q;lastPoll=timeOf(Date.now()/1000,true)+' IST';quoteError=false
 const next=checkTargets(alerts,pack.quotes)
 const hits=next.filter((a,i)=>!alerts[i].hit&&a.hit)
 if(hits.length){alerts=next;save('alerts',alerts);toast(hits.map(z=>z.sym+' reached '+ru(z.px)).join(' · '))}
 }catch{quoteError=true}
 pendingQuotes=false
 mergeQuotes()
 const changed=was?.checked!==pack?.checked||prev.trades.length!==view.trades.length||prior!==live||oldStatus!==quoteError
 if(changed||manual||delayedDraw)updateBody()
 else{
 if($('.sessionbar'))$('.sessionbar').outerHTML=status()
 if(pack)for(const b of document.querySelectorAll('.metric .qt')){
 const k=b.closest('button').dataset.act.split(':')[1]
 if(pack.tape[k])b.textContent=age(pack.tape[k][2])
 }
 }
 if(manual)toast(quoteError?'Quote feed unavailable':live?`${bre.n} quotes · latest ${timeOf(view.newest,true)} IST`:`Showing ${date(D.screen.date)} close`)
}
async function freshNews(manual=false){
 if(!production||checkingNews||document.hidden)return
 checkingNews=true
 try{
 const r=await fetch('/api/headlines',{cache:'no-store',signal:AbortSignal.timeout(17000)})
 const items=await r.json()
 if(!r.ok||!items.length)throw Error()
 moreNews=items
 if(panel.open)pendingNews=true
 else{newsDigest();updateBody()}
 save('newsCache',items)
 if(manual)toast('Latest headline · '+stamp(items[0].date))
 }catch{if(manual)toast('Using saved headlines')}finally{checkingNews=false}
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
 const redraw=(page,arg)=>{let y=panel.scrollTop;show(page,arg,true);panel.scrollTop=y}
 const rescan=()=>{scanLimit=25;redraw('scan')}
 switch(k){
 case 'guard':case 'scope':case 'clearLab':
 if(k==='clearLab'){guards=[];scope='All'}
 else if(k==='guard')guards=guards.includes(v)?guards.filter(g=>g!==v):[...guards,v]
 else scope=v
 save('guards',guards);save('scope',scope);$('.fusion').outerHTML=ruleLab();break
 case 'check':poll(true);freshNews();if(!production)sync(true);break
 case 'freshNews':if(production)freshNews(true);else sync(true);break
 case 'basis':closeOnly=v==='Close';mergeQuotes();render();show('clock','',true);break
 case 'heatN':heatN=v;redraw('heat');break
 case 'heatTime':heatPeriod='r'+v.toLowerCase();redraw('heat');break
 case 'movers':movers=v;render();break
 case 'rule':rules=rules.includes(v)?rules.filter(k=>k!==v):[...rules,v];rescan();break
 case 'preset':rules=[...presets[v]];scanName='';scanSector='All';rescan();break
 case 'scanMore':scanLimit+=25;$('#screened').innerHTML=scanResults();break
 case 'scanSort':scanSort=v;$('#screened').innerHTML=scanResults();break
 case 'resetScan':rules=[];scanName='';scanSector='All';scanSort='Size';rescan();break
 case 'saveScan':if(save('screen',{rules,scanSector,scanSort,scanName}))feedback('Screen saved on this device');break
 case 'loadScan':{
 const z=read('screen',null)
 if(!z){feedback('Save a screen first');break}
 ;({rules,scanSector,scanSort,scanName}=z);rescan();break}
 case 'drop':basket=basket.filter(x=>x!==v);save('compare',basket);redraw('compare');break
 case 'addCompare':changeSelection(v);break
 case 'direction':{side=v;const value=$('#target').value;redraw('target',focusList.at(-1)[1]);$('#target').value=value;break}
 case 'arm':{
 const target=Number($('#target').value)
 if(!finite(target)||target<.01||target>1e10){feedback('Enter a valid target in rupees');break}
 if(alerts.some(a=>!a.hit&&a.sym===v&&a.side===side&&a.target===target)){feedback('This level is already set');break}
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
 case 'chart':drawChart(focusList.at(-1)[1],v);break
 case 'retryChart':loadChart(v);break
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


start()

