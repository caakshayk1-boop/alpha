import {marketActiveNow} from './calendar.mjs'
// NSE delayed layer on Radar's Today (26 Dec 2026, owner: "connect ... with NSE MCP"). Loaded only when Today shows its NSE tile.
// Reads /api/nse/market (NSE's own free MCP servers, through Alpha's one cache) every two minutes: the main indices, breadth across
// all NSE shares, Nifty 50's biggest movers and the index's valuation. Every figure is NSE's, delayed 1 to 3 minutes. NSE's terms:
// information only, not for trading or commercial use. Nothing here changes a book, a scan or a price elsewhere on the page.
const fin=Number.isFinite,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const n2=new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}),n0=new Intl.NumberFormat('en-IN')
const num=v=>fin(v)?n2.format(v):'—',pct=v=>fin(v)?(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(2)+'%':'—',tone=v=>!fin(v)||v===0?'':v>0?'pos':'neg'
const M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],day=d=>/^\d{4}-\d{2}-\d{2}/.test(d||'')?(+d.slice(8,10))+' '+M[+d.slice(5,7)-1]:''
const ord=n=>{n=Math.round(n);const s=['th','st','nd','rd'],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])},my=d=>/^\d{4}-\d{2}/.test(d||'')?M[+d.slice(5,7)-1]+' '+d.slice(0,4):''
const ist=iso=>{const d=new Date(iso);return iso&&!isNaN(d)?d.toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):''}
const NAMES={'NIFTY 50':'Nifty 50','NIFTY BANK':'Bank Nifty','NIFTY NEXT 50':'Nifty Next 50','NIFTY MIDCAP 100':'Midcap 100','NIFTY SMLCAP 100':'Smallcap 100','NIFTY 500':'Nifty 500','INDIA VIX':'India VIX'}
let got=null,at=0,timer=0
function load(){
 if(got&&Date.now()-at<110000)return got
 at=Date.now();return got=fetch('/api/nse/market',{headers:{accept:'application/json'}}).then(r=>r.ok?r.json():null).catch(()=>null)
}
/** Pure. The tile's inner HTML from /api/nse/market, or '' when NSE gave nothing usable. */
export function tile(j){
 if(!j?.ok)return ''
 const ix=j.indices?.ok?j.indices.list||[]:[],b=j.breadth?.ok?j.breadth:null,mv=j.movers?.ok?j.movers:null,v=j.valuation?.ok?j.valuation:null
 const total=b?(b.advances||0)+(b.declines||0)+(b.unchanged||0):0,w=x=>total?100*(x||0)/total:0
 const rows=ix.map(r=>`<div><dt>${esc(NAMES[r.name]||r.name)}</dt><dd class="num">${num(r.last)} <em class="${r.name==='INDIA VIX'?'':tone(r.pct)}">${pct(r.pct)}</em></dd></div>`).join('')
 const list=(h,a)=>`<div><h3>${h}</h3><ol>${(a||[]).slice(0,5).map(x=>`<li><b>${esc(x.sym)}</b><span class="num ${tone(x.pct)}">${pct(x.pct)}</span></li>`).join('')}</ol></div>`
 return `<div class="lineTop"><h2>NSE now</h2><span class="nseTag"><i aria-hidden="true"></i>NSE · delayed 1–3 min</span></div>`
  +(rows?`<dl class="nseIx">${rows}</dl>`:'')
  +(total?`<div class="nseBreadth"><svg viewBox="0 0 100 8" preserveAspectRatio="none" role="img" aria-label="${b.advances} rose, ${b.unchanged} flat, ${b.declines} fell"><rect class="up" x="0" y="0" height="8" width="${w(b.advances)}"/><rect class="flat" x="${w(b.advances)}" y="0" height="8" width="${w(b.unchanged)}"/><rect class="down" x="${w(b.advances)+w(b.unchanged)}" y="0" height="8" width="${w(b.declines)}"/></svg><small><span class="pos">${n0.format(b.advances)} rose</span> · <span class="neg">${n0.format(b.declines)} fell</span> · ${n0.format(b.unchanged)} flat · all NSE shares, close of ${day(b.date)}</small></div>`:'')
  +(mv&&(mv.gainers?.length||mv.losers?.length)?`<div class="nseMovers">${list('Nifty 50 up most',mv.gainers)}${list('Nifty 50 down most',mv.losers)}</div>`:'')
  +(v&&fin(v.pe)?`<p class="nseVal">${esc(v.index)} P/E <b class="num">${num(v.pe)}</b>${fin(v.pe_pct)?`, ${ord(v.pe_pct)} percentile since ${my(v.from)} (median ${num(v.pe_median)})`:''} · P/B ${num(v.pb)} · Dividend yield ${num(v.dy)}%</p>`:'')
  +`<p class="nseFoot">${j.indices?.at?'NSE time '+esc(ist(j.indices.at))+'. ':''}${j.live&&marketActiveNow()?'Market open, refreshes every 2 minutes. ':'Market closed, last session shown. '}Information only, not for trading.</p>`
}
// keep(html) stores the latest tile for Radar's next full redraw. The timer refreshes whatever tile is on the page every two
// minutes while the tab is visible, so the figures move during the session as the footer says.
export async function mount(el,keep){
 if(!timer&&keep)timer=setInterval(async()=>{if(document.hidden)return;const x=document.querySelector('[data-nse]');if(!x)return;const h=tile(await load());if(h&&x.isConnected){if(x.innerHTML!==h)x.innerHTML=h;keep(h)}},120000)
 if(!document.querySelector('link[data-nse-css]')){const l=document.createElement('link');l.rel='stylesheet';l.href='/nse.css?v=nse1';l.dataset.nseCss='';document.head.append(l)}
 if(!el.innerHTML)el.innerHTML='<p class="nseFoot">Reading NSE…</p>'
 const html=tile(await load())
 if(!el.isConnected)return
 el.innerHTML=html||'<div class="lineTop"><h2>NSE now</h2></div><p class="nseFoot">NSE did not answer just now. The rest of Today is unaffected.</p>'
 return html
}
