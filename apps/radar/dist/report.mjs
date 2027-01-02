// The one-page capture of a company or a screen: numbers held at the moment of capture, drawn as an image to keep or share.
// Moved out of app.mjs (2 Jan 2027) and loaded after the first paint, so it costs Today nothing.
import {host,pathFor} from './paths.mjs'
export function reports(c){
const {$,esc,ic,btn,fmt,ru,pct,date,asOf,tabs,method,filters,screened,scanTime,scanStock,sessionDay,snapIcon,poll,feedback,models}=c
const finite=Number.isFinite,rel=(a,b)=>finite(a)&&b>0?(a/b-1)*100:null
let briefing,reportFile,reportUrl,reportId=0
function reportModel(s){
 if(s.includes(','))return scanReport(s)
 if(s==='@'){
 const a=screened()
 return {tag:'SCREENER  /  NSE',title:c.scanSector==='All'?'Market screen':c.scanSector,subtitle:[c.scanSet?.label,...c.rules.map(k=>filters[k][0]),c.scanName].filter(Boolean).join('  ·  ')||'All companies',count:`First ${Math.min(8,a.length)} of ${a.length} matches  /  Sorted by ${c.scanSort}`,rows:a.slice(0,8).map(x=>[[x.sym],[fmt(x.price)],[pct(x.r1d),x.r1d],[pct(x.r1m),x.r1m]]),time:`Prices ${scanTime()}  ·  Fundamentals & returns ${date(c.D.screen.date,true)}`}
 }
 const x=c.by.get(s),r=c.mixLookup.get(s),gap=rel(x.price,x.sma200)
 return {tag:'EQUITY  /  NSE',title:s,subtitle:x.name+'  ·  '+x.sector,price:ru(x.price),move:pct(x.r1d),change:x.r1d,caption:`Price ${asOf(x)}  /  52-week range`,high:x.high52,low:x.low52,px:x.price,bounds:`Low ${ru(x.low52)}     /     High ${ru(x.high52)}     /     From high ${pct(rel(x.price,x.high52))}`,
 fields:[['1 week',pct(x.r1w),x.r1w],['1 month',pct(x.r1m),x.r1m],['1 year',pct(x.r1y),x.r1y],['200D average',ru(x.sma200)],['vs 200D',pct(gap),gap],['RSI',fmt(x.rsi,1)],['P/E',fmt(x.pe)],['ROCE',finite(x.roce)?fmt(x.roce,1)+'%':'—'],['Cap (₹ Cr)',fmt(x.mcap_cr,0)],['12–1 return',pct(r?.mom),r?.mom],['Momentum %ile',fmt(r?.momentum,1)],['Radar rank',fmt(r?.rank,1)]],match:'Quality × Momentum   /   '+(!r?'Outside eligible universe':r.pass?'Passed both filters':'Did not pass both filters'),time:`Reference data ${date(c.D.screen.date,true)}  ·  Rank is relative, not a forecast`}
}

let frozenReport,reportTab,reportBusy=false
const reportSymbol=s=>s.includes(',')?s.split(',')[1]:s
const reportLink=s=>host+pathFor('stock',s)+'?view=brief'
const sheetKey=rows=>rows.map(x=>x.sym+'|'+x.price+'|'+x.r1d).join(';')
async function freezeReport(key){
 const {stockBrief,listBrief}=await(briefing??=import('./briefing.mjs')),sym=reportSymbol(key),metrics=reportModel(key)
 if(sym==='@'){
  const rows=screened(),brief=listBrief({rows,screen:c.D.screen,title:metrics.title,sort:c.scanSort,
   filters:[c.scanSet?.label,...c.rules.map(k=>filters[k][0]),c.scanName?'Search applied':''].filter(Boolean).join('  ·  ')||'All companies',
   asOf:scanTime()})
  metrics.subtitle=brief.filters
  return {key,sym,brief,metrics,prices:sheetKey(rows),day:sessionDay()}
 }
 const kind=key.includes(',')?key.split(',')[0]:null,x=kind?scanStock(sym):c.by.get(sym)
 const brief=stockBrief({x,screen:c.D.screen,gate:c.D.gate,engines:c.eng,kind})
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
 if(!list&&!c.by.has(sym))return '<p>This company is unavailable in the current edition.</p>'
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
 const x=r.key?.includes(',')?scanStock(r.sym):c.by.get(r.sym)
 const changed=r.sym==='@'?sheetKey(screened())!==r.prices:!!x?.ts!==!!r.ts||x?.price!==r.brief.px||x?.r1d!==r.brief.change
 node.textContent=c.quoteError?'Feed paused · snapshot held':changed?'Quote changed · snapshot held':'Snapshot · fixed at capture'
 node.classList.toggle('changed',changed||c.quoteError)
}
async function makeReport(s){
 if(!$('#snap'))return
 frozenReport=await freezeReport(s)
 drawReport()
}
async function drawReport(){
 const id=++reportId,canvas=$('#snap'),a=$('#getReport'),b=$('[data-act="sendReport"]'),capture=frozenReport
 const main=reportTab==='Brief'||reportTab==='Compare',model=main?capture.brief:capture.metrics
 const fileDay=!main&&capture.key.includes(',')?c.D.screen.date:capture.day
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
 if(!c.pendingQuotes)await poll()
 else for(let i=0;i<50&&c.pendingQuotes&&node.isConnected;i++)await new Promise(done=>setTimeout(done,100))
 if(!node.isConnected)return
 if(c.quoteError||c.pendingQuotes){feedback('No new check available. Keeping this snapshot.');return}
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
function scanReport(v){
 const [k,s]=v.split(','),q=c.pool[k].find(o=>o.x.sym===s),x=scanStock(s)??q.x
 return {tag:models[k].name.toUpperCase()+'  /  NSE',title:s,subtitle:x.name,price:ru(x.price),move:pct(x.r1d),change:x.r1d,caption:`${asOf(x)}  /  Scores at ${date(c.D.screen.date)} close`,low:x.low52,high:x.high52,px:x.price,
 bounds:`Low ${ru(x.low52)}     /     High ${ru(x.high52)}     /     ${c.pool.count} eligible companies`,
 fields:[['Fit',q.fit+' / 100'],['Rarity',q.rare===null?'—':'P'+q.rare],['ATR',fmt(x.atr_pct)+'%'],...q.factors,['1 week',pct(x.r1w),x.r1w],['20D average',ru(x.sma20)],['50D average',ru(x.sma50)]],
 match:q.risk,time:'Experimental screen  /  Rarity and fit do not predict returns'}
}

return {view:reportView,make:makeReport,notice:noticeQuote,act(k,v){const f={sendReport,copyMemo,memoTab:selectReportTab,recapture,zoomMemo}[k];if(!f)return false;f(v);return true}}
}
