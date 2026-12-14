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
const reduced=()=>mode==='off'||(mode==='system'&&matchMedia('(prefers-reduced-motion: reduce)').matches)
function toast(s){clearTimeout(notice);$('#toast').textContent=s;$('#toast').className='show';notice=setTimeout(()=>$('#toast').className='',3100)}
function save(k,v){try{localStorage.setItem('rd:'+k,JSON.stringify(v));return true}catch{toast('Storage unavailable. Changes last for this tab.');return false}}
function digest(){
 stocks=D.screen.rows;by=new Map(stocks.map(x=>[x.sym,x]));bre=breadth(stocks);sect=sectors(stocks)
 eng=[...D.daily.engines,...D.weekly.engines];all=matches(eng)
 events=newsList(D);stories=rankNews(events)
 let b=D.bar,h=b.history,f=D.flows
 metrics=[['Nifty 50',h.map(x=>x.nifty),b.nifty_date,'Closing level'],['India VIX',h.map(x=>x.vix),b.vix_date,'Volatility index'],['FII net',f.map(x=>x.fii),f.at(-1).date,'Foreign institutions · ₹ crore'],['DII net',f.map(x=>x.dii),f.at(-1).date,'Domestic institutions · ₹ crore'],['Above 200D',h.map(x=>x.above_200dma_pct),b.nifty_date,'Barometer coverage · %']]
 current=summary();if(ai&&ai.date!==D.screen.date)ai=null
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
 return `<header><div class="wrap top"><a class="brand" href="#home"><img alt="" src="./assets/radar.svg">Radar</a><nav>${navlinks()}</nav><div class="right">${btn('search',ic('Search',18)+'<span>Search</span><kbd>⌘ K</kbd>','searchbar','Search companies')}${btn('settings',ic('SlidersHorizontal',19),'ib','Display and data settings')}</div></div></header><nav class="dock">${navlinks()}</nav><div class="tape"><div class="wrap strip">${metrics.map((_,i)=>metric(i)).join('')}</div></div>`
}
function gauge(n){
 let ticks=''
 for(let i=0;i<=60;i++){let a=Math.PI*(1+i/60),c=Math.cos(a),s=Math.sin(a)
 ticks+=`<line x1="${140+100*c}" y1="${130+100*s}" x2="${140+120*c}" y2="${130+120*s}" stroke="${i/60<=n/100?'hsl('+(225-i*.88)+' 100% '+(57+i*.55)+'%)':'#293447'}" stroke-width="3.65"/>`}
 let a=Math.PI*(1+n/100)
 return `<svg viewBox="0 0 280 146" class="meter" aria-hidden="true">${ticks}<circle cx="${140+110*Math.cos(a)}" cy="${130+110*Math.sin(a)}" r="6.5" fill="white" stroke="#67cfff" stroke-width="3" style="filter:drop-shadow(0 0 6px #63cfff)"/></svg>`
}
function hero(){let b=D.bar;return `<div class="hero card"><canvas id="earth" aria-hidden="true"></canvas><div class="heroCopy"><div class="eyebrow">${ic('Sparkles',16)} AI MARKET BRIEF <span></span><time>${date(D.screen.date,true)}</time></div><h1>${current.title}<br><i>${current.sub}</i></h1><p>${current.sentence}</p><div class="line">${btn('brief',ic('BookOpen',17)+'Read brief','primary')}${'speechSynthesis'in window?btn('voice',ic('Headphones',17)+'Listen','soft voice'):''}</div></div></div>
 <section class="pulse card"><div class="hd"><h2>${ic('Activity',21)} Market pulse</h2>${btn('pulse',ic('Info',17),'ib','About this score')}</div>
 <button class="gauge" data-act="pulse" aria-label="Market score ${b.score} of 100, ${esc(b.band.t)}">${gauge(b.score)}<div><b>${b.score}</b><span>/100</span><strong>${esc(b.band.t)}</strong></div></button>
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
 return `<div class="sig"><button class="row" data-act="stock:${esc(o.sym)}">${symTitle(o.sym)}<span class="strategy"><span class="tag ${mix?'purple':codes.includes(e.id)?'blue':'green'}">${mix?ic('Layers',13)+' '+o.engines.length+' rules':esc(method(e.id)[1])}</span><small>${date(o.date)}</small></span><span class="num">${x?ru(x.price):'—'}</span>${price(x?.r1d)}</button>${star(o.sym)}</div>`}).join('')+'</div>'
}
const empty=(title,line)=>`<div class="empty">${ic('ScanSearch',28)}<h3>${title}</h3><p>${line}</p></div>`
function art(x){return `<span aria-hidden="true" class="photo img${x.art}"></span>`}
function newsRow(x,featured=false){let i=events.indexOf(x);return `<button class="article ${featured?'featured':''}" data-act="article:${i}">${art(x)}<span><small>${esc(x.source)} · ${stamp(x.date)}</small><b>${esc(x.title)}</b></span></button>`}
function home(){return `<div class="duo">${hero()}</div><div class="duo lower"><section class="card tablebox">${hd('Strategy signals','Radio','<a href="#strategies" class="link">View all</a>')}${tabs(['All','Daily','Weekly','Overlap'],'tab',tab)}${signals(all,true)}</section><section class="card newsbox">${hd('News desk','Newspaper','<a href="#news" class="link">All news</a>')}${events.slice(0,5).map(x=>newsRow(x)).join('')}</section></div><section class="card section">${hd('Sector pulse','ChartColumn','<a class="link" href="#markets">Markets</a>')}${sectorGrid()}</section>`}
function sectorGrid(){return `<div class="sectors">${sectors(stocks,period).map(s=>btn('sector:'+s.name,`<div>${esc(s.name)}</div><strong class="${color(s.median)}">${pct(s.median)}</strong><small>${s.n} stocks</small>`,color(s.median)+'bg '+(sector===s.name?'picked':''))).join('')}</div>`}
function pageHead(title,desc,right=''){return `<div class="pagehead"><div><h1>${title}</h1><p>${desc}</p></div>${right}</div>`}
function markets(){
 return pageHead('Markets','Sector medians · '+date(D.screen.date,true),tabs(['1D','1W','1M'],'period',{r1d:'1D',r1w:'1W',r1m:'1M'}[period]))+sectorGrid()+`<section class="card section space" id="universe">${hd(esc(sector==='All'?'All companies':sector),'ChartCandlestick',sector==='All'?'':btn('sector:All','Clear filter','link'))}
 <div class="filters">${querybar('Filter by company or symbol')}${tabs(['Cap','Gainers','Losers'],'sort',sort)}</div><div id="list">${stockRows()}</div></section>`
}
function querybar(label){return `<label class="query">${ic('Search')}<input id="find" autocomplete="off" aria-label="${label}" placeholder="${label}" value="${esc(needle)}"></label>`}
function filtered(xs,q){return xs.filter(x=>(x.sym+' '+x.name+' '+x.sector).toLowerCase().includes(q.trim().toLowerCase()))}
function stockRows(){let a=filtered(stocks.filter(x=>(sector==='All'||x.sector===sector)),needle).sort((a,b)=>sort==='Cap'?b.mcap_cr-a.mcap_cr:finite(a[period])&&finite(b[period])?(b[period]-a[period])*(sort==='Losers'?-1:1):Number(finite(b[period]))-Number(finite(a[period])))
 return a.length?`<p class="meta">${a.length} results · ${period.slice(1).toUpperCase()} change</p>`+a.slice(0,limit).map(s=>stockRow(s)).join('')+(a.length>limit?btn('more','Load more','soft centered'):''):empty('No matches','Try another symbol or clear the filter.')}
function stockRow(s,k=period){return `<div class="stockrow"><button data-act="stock:${esc(s.sym)}">${symTitle(s.sym)}<span class="num">${ru(s.price)}</span>${price(s[k])}</button>${star(s.sym)}</div>`}


function strategies(){
 const d=D.daily,w=D.weekly,b=D.book.at(-1),f=w.days.at(-1)
 return pageHead('Strategies','Daily Tripwire rules and weekly Rulebook screens. Paper observations only.',btn('gate',ic('ShieldCheck')+'Market gate · '+D.gate.passed+'/'+D.gate.checks.length,'soft'))+
 `<div class="books"><button class="card" data-act="book:d"><small>Tripwire · ${date(b.day)} · Paper result</small><h2>${sign(b.openR+b.closedR)} R</h2><span>${b.open} open · ${b.closed} closed</span>${spark(D.book.map(o=>o.openR+o.closedR))}</button><button class="card" data-act="book:w"><small>Rulebook · ${date(w.date)} · Paper P&L</small><h2>${pnl(f.equity)}</h2><span>${f.open_n} open ${f.restated?'· Revised '+date(f.restated.on):''}</span>${spark(w.days.map(x=>x.equity))}</button></div>
 <div class="duo lower"><section class="card tablebox">${hd('Latest selections','Radio',btn('aboutRules',ic('Info'),'ib','How overlaps work'))}${tabs(['All','Daily','Weekly','Overlap'],'tab',tab)}${signals()}</section>
 <section class="card section fit">${hd('Rule library','Layers')}${[d,w].map((x,i)=>`<h3>${['Daily','Weekly'][i]} · ${date(x.engines[0].date)}</h3>${x.engines.map(o=>btn('engine:'+o.id,`<span>${esc(method(o.id)[1])}</span><b>${o.selected} listed</b>`,'keyrow')).join('')}`).join('')}<p>Open any rule to check passes, selections and recorded exclusions.</p></section></div>`
}
function newsPage(){
 return pageHead('News desk','Company and market coverage · Times in IST',btn('brief',ic('Sparkles')+'Market brief','primary'))+`<div class="pressgrid">${events.slice(0,3).map(x=>newsRow(x,true)).join('')}</div><section class="section card space">${tabs(['All','Markets','Companies','Currencies','Energy','Policy','Saved'],'group',group)}<div class="filters">${querybar('Search headlines and sources')}</div><div class="newslist" id="list">${newsMatches()}</div></section>`
}
function newsMatches(){
 let a=events.filter(x=>(group==='All'||group===x.category||group==='Saved'&&bookmarks.has(x.url))&&(x.title+' '+x.source).toLowerCase().includes(needle.toLowerCase()))
 return a.length?a.slice(0,limit).map(x=>newsRow(x)).join('')+(a.length>limit?btn('more','Load more','soft centered'):''):empty('No stories here',group==='Saved'?'Bookmark an article to read it here.':'Change the topic or search phrase.')
}
function watch(){
 const names=[...saved].map(s=>by.get(s)).filter(Boolean)
 let news=events.filter(x=>x.syms.some(s=>saved.has(s))||names.some(y=>x.title.toUpperCase().includes(' '+y.sym+' ')))
 return pageHead('Watchlist','Your saved companies and research notes on this device.',btn('search',ic('Plus')+'Add company','primary'))+
 `<div class="duo"><section class="card section fit">${hd('My companies','Star')} ${names.length?names.map(x=>stockRow(x,'r1d')+(notes[x.sym]?`<p class="memo">${esc(notes[x.sym])}</p>`:'')).join(''):empty('Build your watchlist','Star a company to keep its price, strategy matches and notes here.')+btn('search','Find companies','soft centered')}${[...saved].filter(s=>!by.has(s)).map(s=>btn('save:'+s,'Remove unavailable symbol '+esc(s),'soft')).join('')}</section><section class="card section fit">${hd('Related news','Newspaper')}${news.length?news.slice(0,12).map(x=>newsRow(x)).join(''):empty('No matched headlines','Stories appear here when the feed identifies a watched company.')}</section></div>`
}
function render(){
 unmount?.();document.body.classList.toggle('still',reduced())
 let pages={home,markets,strategies,news:newsPage,watch}
 if(!Object.hasOwn(pages,page))page='home'
 document.title='Radar · '+nav.find(x=>x[0]===page)[1]
 app.innerHTML=shell()+`<main class="wrap">${pages[page]()}</main><footer class="wrap"><span>Radar · NSE close ${date(D.screen.date,true)} · Research and paper records only</span>${btn('settings',ic('Clock3',15)+'Data & sources','link')}</footer>`
 if($('#earth'))unmount=drawEarth($('#earth'),reduced())
 voiceIcon()
}
function newsDetail(x){
 return `<div class="poster">${art(x)}</div><small>${esc(x.source)} · ${stamp(x.date)}</small><h2>${esc(x.title)}</h2><p>${esc(x.category)}${x.topic?' · '+esc(x.topic):''}</p><div class="line"><a class="primary" target="_blank" rel="noopener noreferrer" href="${esc(x.url)}">${ic('BookOpen')} Read original</a>${btn('bookmark:'+events.indexOf(x),ic(bookmarks.has(x.url)?'BookmarkCheck':'Bookmark')+(bookmarks.has(x.url)?'Saved':'Save'),'soft')}</div><p>Illustrative cover image. Read the publisher’s article for the full report.</p>${x.syms.filter(s=>by.has(s)).map(s=>stockRow(by.get(s),'r1d')).join('')}<h3>More headlines</h3>`+events.filter(v=>v.category===x.category&&v!==x).slice(0,3).map(v=>newsRow(v)).join('')
}
function company(s){
 let x=by.get(s),data=all.filter(z=>z.sym===s),news=events.filter(v=>v.syms.includes(s))
 let range=x&&[x.price,x.low52,x.high52].every(finite)&&x.low52<x.high52&&x.price<=x.high52&&x.price>=x.low52
 return `<div class="hd">${symTitle(s)}${star(s)}</div>${x?`<div class="big">${ru(x.price)} ${price(x.r1d)}</div><p>${esc(x.sector)} · ${date(D.screen.date,true)} close</p>
 <h3>52-week range</h3>${range?`<div class="range"><i style="left:${(x.price-x.low52)/(x.high52-x.low52)*100}%"></i></div>`:''}<div class="hd">${ru(x.low52)}<span>${ru(x.high52)}</span></div>
 ${val('200-day average',ru(x.sma200))}${val('One month',price(x.r1m))}${val('One year',price(x.r1y))}${val('P/E',fmt(x.pe))}${val('Return on capital',finite(x.roce)?fmt(x.roce,1)+'%':'—')}${val('RSI',fmt(x.rsi,1))}`:'<p>Price unavailable in this screen.</p>'}
 <h3>Strategy matches</h3>${data.flatMap(z=>z.engines.map(y=>btn('engine:'+y.id,`<span>${esc(method(y.id)[1])}<small>${date(z.date)} · ${esc(y.state)}${finite(y.score)?' · '+y.score+'/100':''}</small></span>${ic('Layers')}`,'keyrow')+(y.checks||[]).map(c=>`<p>${esc(c)}</p>`).join('')||'')).join('')||'<p>No current selections.</p>'}
 <h3>My research note</h3><textarea maxlength="1500" placeholder="What would change my mind?" aria-label="Research note">${esc(notes[s])}</textarea>${btn('note:'+s,'Save to Watchlist','soft')}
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
function searchhits(q=''){let rows=filtered(stocks,q).sort((a,b)=>Number(b.sym===q.toUpperCase())-Number(a.sym===q.toUpperCase())||b.mcap_cr-a.mcap_cr).slice(0,20);return rows.map(o=>stockRow(o,'r1d')).join('')||empty('No company found','Check the name or symbol.')}
function detail(type,arg){
 let b=D.bar,m=metrics[arg],s=D.screen
 switch(type){
 case 'article':return newsDetail(events[arg])
 case 'stock':return company(arg)
 case 'book':return book(arg)
 case 'engine':return engine(arg)
 case 'brief':return `<div class="eyebrow">${ic('Sparkles')} AI MARKET BRIEF · ${date(s.date,true)}</div><h2 class="storytitle">${current.title} <i>${current.sub}</i></h2><div id="ai">${ai?.date===s.date?'<p class="lead">'+esc(ai.text)+'</p><small>Selected by AI · Cloudflare Workers AI</small>':s.date==='2026-12-11'&&bre.n===996&&bre.up===434&&bre.down===530&&b.nifty_date===s.date&&D.flows.at(-1).date===s.date&&D.flows.at(-1).dii>0?'<p class="lead">The flat index masked a weaker day for individual stocks. Domestic institutions were net buyers, yet more than half the companies in the screen closed lower.</p><small>AI editorial · 11 Dec close</small>':''}</div>${current.facts.map(t=>`<p>${esc(t)}</p>`).join('')}${btn('breadth','Check the figures','link')}<h3>In the news</h3>${stories.map(x=>newsRow(x)).join('')}<p>Prices use the dated screen. News is ranked locally using TextRank and can postdate the close. The market summary uses verified figures${ai?.date===s.date?' with AI selection':''}. For research only.</p>`
 case 'metric':{let [name,a,day,sub]=m,flows=arg==2||arg==3
 return `<small>${date(day,true)} · ${sub}</small><h2>${name}</h2><div class="big">${flows?pnl(a.at(-1))+' Cr':fmt(a.at(-1))+(arg==4?'%':'')}</div>${spark(a,true)}<p>Last ${a.length} available observations${flows?' · Provisional NSE reports':''}</p>${a.map((v,i)=>val(date(flows?D.flows[i].date:b.history[i].nifty_date),fmt(v))).reverse().join('')}`}
 case 'pulse':return `<h2>Market pulse</h2><p>${esc(b.band.t)} · ${b.score} / 100 · ${date(b.nifty_date,true)}</p>${b.parts.map(x=>val(esc(x.label),fmt(x.score,1))+`<p>${esc(x.detail)} · ${x.weight}% weight</p>`).join('')}<p>The published barometer uses its own snapshot. Its participation count may differ from Radar’s screen.</p>`
 case 'breadth':return `<h2>Market breadth</h2><p>${date(s.date,true)} · ${bre.n} daily changes. The screen counts moves above +0.05% as up and below −0.05% as down. Both endpoints count as flat.</p>${val('Up',bre.up)}${val('Flat',bre.flat)}${val('Down',bre.down)}${s.summary?.advancing!==bre.up?`<h3>Why two counts?</h3><p>The published summary reports ${fmt(s.summary?.advancing,0)} advances. Radar counted ${bre.up} from individual daily changes. The reason for the difference is unverified.</p>`:''}<a href="#markets" class="soft">Explore the screen</a>`
 case 'gate':return `<h2>Market gate</h2><p>${date(D.gate.date,true)} · Tripwire · ${D.gate.on?'Open':'Off'}</p>`+D.gate.checks.map(x=>`<h3>${x.ok?'Pass':'Fail'} · ${esc(x.rule)}</h3><p>${esc(x.value)}</p>`).join('')
 case 'aboutRules':return `<h2>How selections work</h2><p>Tripwire runs three daily engines. Rulebook runs four weekly screens. Radar groups identical symbols for the same run date. An overlap means at least two rules listed a name.</p><p>A listing is a research observation. The paper book records entries separately. Radar excludes the experimental trailing variant and voided observations. More matches do not establish higher returns.</p>`
 case 'search':return `<label class="query">${ic('Search')}<input id="lookup" autocomplete="off" placeholder="Company or symbol" aria-label="Search companies"></label><div id="results">${searchhits()}</div>`
 case 'settings':return `<h2>Display & data</h2><h3>Motion</h3>${tabs(['System','Off'],'motion',mode==='off'?'Off':'System')}<h3>${esc(feedStatus)}</h3><p>${lastFetch?'Last check '+lastFetch:'Using the published edition.'}</p>${btn('refresh',ic('RefreshCw')+'Refresh data','soft')}${val('Market screen',date(s.date,true))}${val('Market pulse',date(b.nifty_date,true))}${val('Latest headline',stamp(events[0].date))}${val('Tripwire selections',date(D.daily.date,true))}${val('Rulebook ledger',date(D.weekly.date,true))}<p>These are published snapshots. Quotes can lag. Research and simulation only. All times are in India.</p><details><summary>Source files</summary>${Object.entries(sources).map(([k,path])=>`<a target="_blank" rel="noopener" class="keyrow" href="https://raw.githubusercontent.com/caakshayk1-boop/${path}">${k} ${ic('ExternalLink',16)}</a>`).join('')}</details><h3>Install Radar</h3><p>On iPhone, use Safari’s Share menu and Add to Home Screen. On Android, open Chrome’s menu and select Install app or Add to Home screen.</p><p>Your notes, saved companies and articles stay in this browser. Clearing site data removes them.</p><a target="_blank" href="./assets/credits.txt" class="link">Asset credits</a>`
 }
}


function show(k,v,replace=false){
 if(!replace)focusList.push([k,v,panel.scrollTop,$('#lookup')?.value])
 panel.innerHTML=`<div class="modalhead">${focusList.length>1?btn('back','Back','link'):'<b>Radar</b>'}${btn('close',ic('X'),'ib','Close')}</div><div class="inside">${detail(k,v)}</div>`
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
 if($('#lookup'))$('#lookup').focus()
 if(k==='brief'&&(!ai||ai.date!==D.screen.date)&&location.hostname==='radar.askakshay.com')fetch('/api/synopsis',{signal:AbortSignal.timeout(15000)}).then(r=>r.json()).then(v=>{
 if(v?.date===D.screen.date&&v.text){ai=v;if($('#ai'))$('#ai').innerHTML='<p class="lead">'+esc(v.text)+'</p><small>Selected by AI · Cloudflare Workers AI</small>'}
 }).catch(()=>{})
}
function closePanel(){panel.close();focusList=[]}
function voiceIcon(){document.querySelectorAll('.voice').forEach(el=>el.innerHTML=activeVoice?ic('CircleStop')+'Stop':ic('Headphones')+'Listen')}
function audio(){
 if(activeVoice){speechSynthesis.cancel();activeVoice=false;voiceIcon();return}
 const u=new SpeechSynthesisUtterance([current.title+' '+current.sub,ai?.date===D.screen.date?ai.text:'',...current.facts].join(' ').replaceAll('₹',' rupees ').replaceAll('−','minus '))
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
 const [k,v]=el.dataset.act.split(':')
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
 if(page==='watch'||!panel.open)render()
 break}
 case 'bookmark':{
 let u=events[v].url
 if(bookmarks.has(u))bookmarks.delete(u);else bookmarks.add(u)
 save('stories',[...bookmarks]);show('article',v,true);if(page==='news')reloadList();break}
 case 'motion':mode=v.toLowerCase();save('motion',mode);render();show('settings','',true);break
 case 'refresh':closePanel();sync(true);break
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
 feedStatus=ok===Object.keys(sources).length?'All feeds checked':ok?`${ok} of ${Object.keys(sources).length} feeds checked`:'Using saved edition'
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
 if(!['localhost','127.0.0.1'].includes(location.hostname))sync(false)
 setInterval(()=>{if(!document.hidden&&!panel.open)sync(false)},300000)
 if('serviceWorker' in navigator&&location.hostname==='radar.askakshay.com')navigator.serviceWorker.register('./sw.js').catch(()=>{})
 }catch(err){console.error(err);app.innerHTML='<div class="loading">Edition unavailable. <a href="./">Retry</a></div>'}
}
start()

