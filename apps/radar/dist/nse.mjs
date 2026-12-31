import {marketActiveNow,istClock,isTradingDay,OPEN_MIN} from './calendar.mjs'
// NSE delayed layer on Radar's Today (26 Dec 2026, owner: "connect ... with NSE MCP"). Loaded only when Today shows its NSE tile.
// One breadth number on Today (28 Dec 2026): NSE's all-share count left this tile, because it disagreed with the brief's and
// the Breadth row's count of Radar's priced shares two cards above. Radar's own count stays the one figure.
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
// Pre-open (31 Dec 2026): from 9:00 to 9:15 IST NSE's feed carries the pre-open session's indicative prices. At 9:00 on 31 Dec the tile
// showed Nifty +1.76% under "Market closed, last session shown" the morning after a falling session, so those minutes now say what they are.
export const preOpenNow=(nowMs=Date.now())=>{const {day,mins}=istClock(nowMs);return isTradingDay(day)&&mins>=9*60&&mins<OPEN_MIN}
let got=null,at=0,timer=0
function load(){
 if(got&&Date.now()-at<110000)return got
 at=Date.now();return got=fetch('/api/nse/market',{headers:{accept:'application/json'}}).then(r=>r.ok?r.json():null).catch(()=>null)
}
/** Pure. The tile's inner HTML from /api/nse/market, or '' when NSE gave nothing usable. */
export function tile(j,nowMs=Date.now()){
 if(!j?.ok)return ''
 const pre=!!j.live&&preOpenNow(nowMs)
 const ix=j.indices?.ok?j.indices.list||[]:[],mv=j.movers?.ok?j.movers:null,v=j.valuation?.ok?j.valuation:null
 const rows=ix.map(r=>`<div><dt>${esc(NAMES[r.name]||r.name)}</dt><dd class="num">${num(r.last)} <em class="${r.name==='INDIA VIX'?'':tone(r.pct)}">${pct(r.pct)}</em></dd></div>`).join('')
 const list=(h,a)=>`<div><h3>${h}</h3><ol>${(a||[]).slice(0,5).map(x=>`<li><b>${esc(x.sym)}</b><span class="num ${tone(x.pct)}">${pct(x.pct)}</span></li>`).join('')}</ol></div>`
 return `<div class="lineTop"><h2>NSE now</h2><span class="nseTag"><i aria-hidden="true"></i>${pre?'NSE · pre-open, indicative':'NSE · delayed 1–3 min'}</span></div>`
  +(rows?`<dl class="nseIx">${rows}</dl>`:'')
  // One movers list (31 Dec 2026): outside trading hours Widest moves above already ranks the last session across every company, so
  // Nifty 50's own up and down lists show only while the market trades, when they are the live view the close-based list is not.
  +(mv&&!pre&&marketActiveNow(nowMs)&&(mv.gainers?.length||mv.losers?.length)?`<div class="nseMovers">${list('Nifty 50 up most',mv.gainers)}${list('Nifty 50 down most',mv.losers)}</div>`:'')
  +(v&&fin(v.pe)?`<p class="nseVal">${esc(v.index)} P/E <b class="num">${num(v.pe)}</b>${fin(v.pe_pct)?`, ${ord(v.pe_pct)} percentile since ${my(v.from)} (median ${num(v.pe_median)})`:''} · P/B ${num(v.pb)} · Dividend yield ${num(v.dy)}%</p>`:'')
  +`<p class="nseFoot">${j.indices?.at?'NSE time '+esc(ist(j.indices.at))+'. ':''}${pre?'Pre-open: these are indicative prices from NSE\'s 9:00 order session, not trades. Trading starts at 9:15. ':j.live&&marketActiveNow(nowMs)?'Market open, refreshes every 2 minutes. ':'Market closed, last session shown. '}Information only, not for trading.</p>`
}
// keep(html) stores the latest tile for Radar's next full redraw. The timer refreshes whatever tile is on the page every two
// minutes while the tab is visible, so the figures move during the session as the footer says.
export async function mount(el,keep){
 if(!timer&&keep)timer=setInterval(async()=>{if(document.hidden||!marketActiveNow())return;const x=document.querySelector('[data-nse]');if(!x)return;const h=tile(await load());if(h&&x.isConnected){if(x.innerHTML!==h)x.innerHTML=h;keep(h)}},120000)
 if(!document.querySelector('link[data-nse-css]')){const l=document.createElement('link');l.rel='stylesheet';l.href='/nse.css?v=nse2';l.dataset.nseCss='';document.head.append(l)}
 if(!el.innerHTML)el.innerHTML='<p class="nseFoot">Reading NSE…</p>'
 const html=tile(await load())
 if(!el.isConnected)return
 el.innerHTML=html||'<div class="lineTop"><h2>NSE now</h2></div><p class="nseFoot">NSE did not answer just now. The rest of Today is unaffected.</p>'
 return html
}
