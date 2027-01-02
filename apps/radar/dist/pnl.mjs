// Paper books, smart P&L summary (24 Dec 2026, owner's ask). Loaded only when a page shows the Paper results block. Reads /api/pnl
// (both books' own published summaries, through Alpha) once per five minutes and draws one compact row per book: the total, the
// change at the latest close, a short plain read, distance from the best close or the deepest fall, the hit rate, and the closes
// that helped and hurt most. Every figure is the book's own; a book whose figures did not tie to its ledger says so.
const fin=Number.isFinite,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const inr=new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
const sg=v=>v>0?'+':v<0?'−':''
const money=v=>fin(v)?sg(v)+'₹'+inr.format(Math.abs(v)):'Withheld'
const two=x=>x.toFixed(2).replace(/\.00$/,'')
const short=v=>{if(!fin(v))return '—';const a=Math.abs(v);return sg(v)+'₹'+(a>=1e7?two(a/1e7)+' crore':a>=1e5?two(a/1e5)+' lakh':Math.round(a).toLocaleString('en-IN'))}
const R=v=>fin(v)?sg(v)+Math.abs(v).toFixed(2)+'R':'—'
const tone=v=>!fin(v)||v===0?'':v>0?'pos':'neg'
const M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],day=d=>/^\d{4}-\d{2}-\d{2}/.test(d||'')?(+d.slice(8,10))+' '+M[+d.slice(5,7)-1]:''
let got=null,at=0,live=null,liveAt=0,timer=0
function load(){
 if(got&&Date.now()-at<300000)return got
 at=Date.now();return got=fetch('/api/pnl').then(r=>r.ok?r.json():null).catch(()=>null)
}
function spark(c){
 const v=c.map(p=>p[1]).filter(fin);if(v.length<2)return ''
 const lo=Math.min(0,...v),hi=Math.max(0,...v),sp=hi-lo||1,y=x=>(26-((x-lo)/sp)*24).toFixed(2)
 const d=v.map((x,i)=>(i?'L':'M')+(i*100/(v.length-1)).toFixed(2)+' '+y(x)).join(' ')
 return `<svg class="pnlSpark ${tone(v.at(-1))}" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">${lo<0&&hi>0?`<line x1="0" x2="100" y1="${y(0)}" y2="${y(0)}"/>`:''}<path d="${d}" vector-effect="non-scaling-stroke"/></svg>`
}
// Live estimate (28 Dec 2026): each book's open positions at today's delayed prices, from Alpha's /api/pnl-live, refreshed every
// minute while the tab is visible. Withheld until every open position is priced; the ledger figures above stay the record.
function loadLive(){
 if(live&&Date.now()-liveAt<55000)return live
 liveAt=Date.now();return live=fetch('/api/pnl-live').then(r=>r.ok?r.json():null).catch(()=>null)
}
const hm=s=>fin(s)?new Date(s*1000).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'}):''
function liveLine(v,open,asOf){
 if(!v||!v.priced&&!open)return ''
 const tag=open?'Live · delayed':'Last trades · unofficial'
 if(!v.complete||!fin(v.liveTotal))return `<p class="pnlLive pnlLiveWait"><small>${tag}</small> ${v.priced} of ${v.n} open positions priced so far. The live estimate shows once every one has a price.</p>`
 return `<div class="pnlLive"><small>${tag}${v.newest?' · '+hm(v.newest):''}</small><p><b class="${tone(v.liveTotal)}">${money(v.liveTotal)}</b> in all · open <b class="${tone(v.liveOpen)}">${short(v.liveOpen)}</b> · <span class="${tone(v.delta)}">${short(v.delta)}</span> since the ${day(asOf)} close</p><p class="pnlLiveNote">Estimate from ${v.priced} of ${v.n} open positions at delayed prices, before sell charges. The ledger figures above stay the record.</p></div>`
}
function book(b,lv,open){
 const alt=[fin(b.share)?sg(b.share)+Math.abs(b.share).toFixed(2)+'%':'',fin(b.r)?R(b.r):''].filter(Boolean).join(' · ')
 const dd=b.fromPeak?`<span><small>From best close</small><b class="${tone(b.fromPeak.value)}">${b.fromPeak.value===0?'At best':short(b.fromPeak.value)}</b></span>`:b.drawdown?`<span><small>Deepest fall</small><b class="neg">${b.drawdown.unit==='R'?R(b.drawdown.value):short(b.drawdown.value)}</b></span>`:''
 return `<article class="pnlBook" data-ok="${b.reconciles?'yes':'no'}">
 <div class="pnlTop"><span><b>${esc(b.name)}</b><small>Paper · close of ${day(b.asOf)}</small></span><small class="pnlTie">${b.reconciles?'Ties to its ledger':'Does not tie to its ledger'}</small></div>
 <div class="pnlHero"><span><strong class="${tone(b.total)}">${money(b.total)}</strong><small>${esc(alt)}${b.day?`${alt?' · ':''}<b class="${tone(b.day.value)}">${short(b.day.value)}</b> ${b.curveKind==='total'?'on '+day(b.asOf):'booked on '+day(b.asOf)}`:''}</small></span>${spark(b.curve||[])}</div>
 ${liveLine(lv,open,b.asOf)}<p class="pnlRead">${esc(b.read)}</p>${!b.reconciles&&b.mismatch?`<p class="pnlWarn">${esc(b.mismatch)}</p>`:''}
 <div class="pnlFacts"><span><small>Open · ${b.open.n}</small><b class="${tone(b.open.value)}">${short(b.open.value)}</b></span><span><small>Booked · ${b.booked.n}</small><b class="${tone(b.booked.value)}">${short(b.booked.value)}</b></span>${dd}${b.hit?`<span><small>Hit rate</small><b>${esc(b.hit.text)}</b></span>`:''}</div>
 ${b.up||b.down?`<p class="pnlMovers">${b.up?`<span>Best trade <b>${esc(b.up.sym)}</b> <b class="pos">${short(b.up.value)}</b></span>`:''}${b.down?`<span>Worst trade <b>${esc(b.down.sym)}</b> <b class="neg">${short(b.down.value)}</b></span>`:''}</p>`:''}
 ${b.href?`<a class="pnlLink" href="${esc(b.href)}" rel="noopener">Full P&amp;L on ${esc(b.name)}</a>`:''}
 </article>`
}
function draw(j,L){
 const names={lockedfree:'Rulebook',tripwire:'Tripwire'},by=Object.fromEntries((L?.schema==='pnl-live/1'?L.books:[]).map(v=>[v.site,v]))
 return j?.books?.length?`<h3 class="pnlH">What each book has made or lost</h3>${j.books.map(b=>book(b,by[b.site],!!L?.marketOpen)).join('')}${j.missing?.length?`<p class="pnlWait">${j.missing.map(m=>esc(names[m]||m)).join(' and ')} did not answer just now.</p>`:''}<p class="pnlFoot">Each figure is the book’s own published P&amp;L; the read is written by rules from those figures. Paper, simulated. Not advice.</p>`:''
}
// keep(html) stores the latest block for Radar's next full redraw, so the live line survives it.
export async function mount(el,keep){
 if(!document.querySelector('link[data-pnl-css]')){const l=document.createElement('link');l.rel='stylesheet';l.href='/pnl.css?v=live1';l.dataset.pnlCss='';document.head.append(l)}
 if(!el.innerHTML)el.innerHTML='<p class="pnlWait">Reading each book’s own P&amp;L…</p>'
 const [j,L]=await Promise.all([load(),loadLive()])
 if(!timer&&keep)timer=setInterval(async()=>{if(document.hidden)return;const x=document.querySelector('[data-pnl]');if(!x)return;const h=draw(await load(),await loadLive());if(h&&x.isConnected){if(x.innerHTML!==h)x.innerHTML=h;keep(h)}},60000)
 if(!el.isConnected)return
 const html=draw(j,L)
 el.innerHTML=html||'<p class="pnlWait">The paper books’ P&amp;L did not load. The records below still show each book.</p>'
 return html
}
