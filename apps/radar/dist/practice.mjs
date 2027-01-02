// Practice: a paper account on this device (2 Jan 2027). Pure rules only, so every fill can be tested.
// An order fills at the first trade seen after it was placed, never at a price from before it. While NSE is shut it waits.
// A stop or target closes at the trade that crossed it, not at the level itself, so a gap costs what a gap costs.
import {istClock} from './calendar.mjs'
import {usable,clock} from './session.mjs'
export const STARTS=[100000,500000,1000000]
// Assumed delivery charges: securities tax, stamp duty, exchange and regulator fees with GST. No brokerage.
export const BUY_FEE=.00119,SELL_FEE=.00104
const ok=n=>Number.isFinite(n)&&n>0,cents=n=>Math.round(n*100)/100,dayOf=ts=>istClock(ts*1000).day,closeOf=day=>Date.parse(day+'T15:30:00+05:30')/1000
export const fresh=(start=STARTS[2],now=Date.now())=>({v:1,start,cash:start,seq:0,began:now,open:[],wait:[],done:[],marks:[]})
export function load(raw){
 const s=raw
 return s&&s.v===1&&ok(s.start)&&Number.isFinite(s.cash)&&['open','wait','done','marks'].every(k=>Array.isArray(s[k]))&&s.open.every(p=>p&&typeof p.sym==='string'&&ok(p.px)&&ok(p.qty))&&s.wait.every(p=>p&&typeof p.sym==='string'&&ok(p.qty))&&s.done.every(p=>p&&typeof p.sym==='string')&&s.marks.every(Array.isArray)?s:null
}
// Largest whole number of shares that keeps the loss at the stop inside the chosen share of the account, and inside the cash.
export function sizeFor({equity,cash,px,stop,risk}){
 if(!ok(px)||!ok(cash)||!ok(equity))return 0
 const afford=Math.floor(cash/(px*(1+BUY_FEE)))
 if(!ok(stop)||stop>=px)return Math.max(0,afford)
 return Math.max(0,Math.min(afford,Math.floor(equity*risk/100/(px-stop))))
}
export function check({sym,qty,px,stop,target,cash}){
 if(!sym||!ok(px))return 'No price for this company yet.'
 if(!Number.isSafeInteger(qty)||qty<1)return 'Use a whole number of shares.'
 if(stop!=null&&(!ok(stop)||stop>=px))return 'Put the stop below the price.'
 if(target!=null&&(!ok(target)||target<=px))return 'Put the target above the price.'
 if(qty*px*(1+BUY_FEE)>cash+.005)return 'That is more than the cash left.'
 return ''
}
const fill=(s,o,px,ts,how='')=>{
 const qty=Math.min(o.qty,Math.floor(s.cash/(px*(1+BUY_FEE)))),wait=s.wait.filter(w=>w.id!==o.id)
 if(qty<1)return {...s,wait,done:[{...o,how:'Not filled',ts,px:null,out:null,at:ts,pnl:0,r:null},...s.done]}
 const fee=cents(qty*px*BUY_FEE),stop=ok(o.stop)&&o.stop<px?o.stop:null,target=ok(o.target)&&o.target>px?o.target:null
 return {...s,wait,cash:cents(s.cash-qty*px-fee),open:[{id:o.id,sym:o.sym,qty,px,ts,fee,stop,target,why:o.why||'',...(how?{fillNote:how}:{}),...(ok(o.stop)&&!stop?{gapped:true}:{})},...s.open]}
}
// q is [price, previous close, trade time]. Without a usable trade the order waits for the next one.
export function place(s,o,q,now=Date.now()){
 const c=clock(now),error=check({...o,cash:s.cash-reserved(s)})
 if(error)return {error}
 const row={id:s.seq+1,sym:o.sym,qty:o.qty,stop:o.stop??null,target:o.target??null,why:String(o.why||'').slice(0,280),asked:o.px,placed:Math.floor(now/1000)}
 const next={...s,seq:s.seq+1,wait:[row,...s.wait]}
 return c.active&&usable(q,now,c)&&now/1000-q[2]<=1200?{state:fill(next,row,q[0],q[2]),filled:true}:{state:next,filled:false}
}
export const reserved=s=>s.wait.reduce((n,o)=>n+(ok(o.asked)?o.qty*o.asked*(1+BUY_FEE):0),0)
export function close(s,id,px,ts,how='Closed'){
 const p=s.open.find(x=>x.id===id)
 if(!p||!ok(px))return s
 const fee=cents(p.qty*px*SELL_FEE),pnl=cents((px-p.px)*p.qty-p.fee-fee),{leaving,...kept}=p
 return {...s,cash:cents(s.cash+p.qty*px-fee),open:s.open.filter(x=>x.id!==id),done:[{...kept,out:px,at:ts,how,pnl,fees:cents(p.fee+fee),r:p.stop?pnl/((p.px-p.stop)*p.qty):null},...s.done].slice(0,400)}
}
export const cancel=(s,id)=>({...s,wait:s.wait.filter(x=>x.id!==id)})
export const leave=(s,id,on=true)=>({...s,open:s.open.map(p=>p.id===id?on?{...p,leaving:Math.floor(Date.now()/1000)}:(({leaving,...r})=>r)(p):p)})
// Live trades: fill what waits, then close what crossed a level. Returns the new state and plain messages for what happened.
export function live(s,quotes,now=Date.now()){
 const c=clock(now),said=[]
 if(!c.active||!s)return {state:s,said}
 const good=(sym,after)=>{const q=quotes?.[sym];return usable(q,now,c)&&q[2]>after&&now/1000-q[2]<=1200?q:null}
 for(const o of s.wait){const q=good(o.sym,o.placed);if(!q)continue;s=fill(s,o,q[0],q[2]);said.push({id:o.id,sym:o.sym,kind:'Filled',px:q[0]})}
 for(const p of s.open){
  const q=good(p.sym,p.leaving||p.ts);if(!q)continue
  const how=p.leaving?'Closed':p.stop&&q[0]<=p.stop?'Stop':p.target&&q[0]>=p.target?'Target':''
  if(how){s=close(s,p.id,q[0],q[2],how);said.push({id:p.id,sym:p.sym,kind:how,px:q[0]})}
 }
 return {state:s,said}
}
// Sessions that passed while Radar was shut: read that company's daily closes, oldest first. The close is the only price used, and only when
// 15:30 that day came after the order, the purchase or the request to sell: a morning purchase is judged on the same day's close too.
// A split or bonus re-bases old closes, so a history that no longer matches the recorded fill is left for the reader to settle.
export function settle(s,sym,daily,now=Date.now()){
 const said=[],today=clock(now),rows=(daily||[]).filter(r=>ok(r?.[1])&&ok(r?.[0])).map(([t,px])=>({px,day:dayOf(t)})).map(r=>({...r,at:closeOf(r.day)})).filter(r=>r.day<today.day||!today.active)
 for(const o of s.wait.filter(w=>w.sym===sym)){
  const row=rows.find(r=>r.at>o.placed)
  if(row){s=fill(s,o,row.px,row.at,'At the close');said.push({id:o.id,sym,kind:'Filled',px:row.px})}
 }
 for(const p of s.open.filter(x=>x.sym===sym)){
  const seen=rows.find(r=>r.day===dayOf(p.ts))
  if(seen&&(seen.px/p.px>1.5||seen.px/p.px<.66)){s={...s,open:s.open.map(x=>x.id===p.id?{...x,rebased:true}:x)};continue}
  const hit=rows.find(r=>r.at>p.ts&&(p.leaving&&r.at>p.leaving||p.stop&&r.px<=p.stop||p.target&&r.px>=p.target))
  if(hit){const how=p.stop&&hit.px<=p.stop?'Stop':p.target&&hit.px>=p.target?'Target':'Closed';s=close(s,p.id,hit.px,hit.at,how);said.push({id:p.id,sym,kind:how,px:hit.px})}
 }
 return {state:s,said}
}
// Settles every company whose history arrived. Nothing waits in here, so the account passed in is the one that is saved.
export function settleAll(s,histories,now=Date.now()){
 const said=[]
 for(const [sym,daily] of histories){const r=settle(s,sym,daily,now);s=r.state;said.push(...r.said)}
 return {state:s,said}
}
export const reaches=(daily,day)=>!!daily?.length&&dayOf(daily.at(-1)[0])>=day
export function worth(s,priceOf){
 let held=0,open=0,missing=0
 for(const p of s.open){const px=priceOf(p.sym);if(!ok(px)){missing++;continue}held+=px*p.qty;open+=(px-p.px)*p.qty-p.fee}
 const equity=missing?null:cents(s.cash+held)
 return {cash:s.cash,free:cents(s.cash-reserved(s)),held,open:missing?null:cents(open),booked:cents(s.done.reduce((n,d)=>n+d.pnl,0)),equity,pnl:missing?null:cents(equity-s.start),pct:missing?null:(equity/s.start-1)*100,missing}
}
export function mark(s,day,equity){
 if(!ok(equity)||!day)return s
 const last=s.marks.at(-1)
 if(last?.[0]===day&&last[1]===equity||last?.[0]>day)return s
 return {...s,marks:[...s.marks.filter(m=>m[0]!==day),[day,equity]].slice(-370)}
}
export function record(done){
 const a=done.filter(d=>ok(d.out)),win=a.filter(d=>d.pnl>0),loss=a.filter(d=>d.pnl<0),rs=a.map(d=>d.r).filter(Number.isFinite),mean=x=>x.length?x.reduce((n,v)=>n+v,0)/x.length:null
 return {n:a.length,wins:win.length,losses:loss.length,rate:a.length?100*win.length/a.length:null,avgR:mean(rs),avgWin:mean(win.map(d=>d.pnl)),avgLoss:mean(loss.map(d=>d.pnl)),noStop:a.filter(d=>!d.stop).length,fees:cents(a.reduce((n,d)=>n+(d.fees||0),0))}
}
// Replay: a stretch of real past closes, shown one day at a time. Nothing after the current day is handed to the screen.
export function cut(daily,pick=Math.random(),shown=90,play=60){
 const rows=(daily||[]).filter(r=>ok(r?.[0])&&ok(r?.[1]))
 if(rows.length<shown+play+1)return null
 const at=Math.floor(Math.min(.999999,Math.max(0,pick))*(rows.length-shown-play))
 return {rows:rows.slice(at,at+shown+play),i:shown-1,first:shown-1,cash:100000,qty:0,cost:0,trades:[]}
}
export const held=g=>g.qty?'in':'out'
export const total=g=>g.cash+g.qty*g.rows[g.i][1]
export const over=g=>g.i>=g.rows.length-1
export const next=g=>over(g)?g:{...g,i:g.i+1}
export function act(g,kind){
 const [t,px]=g.rows[g.i]
 if(over(g)||kind==='buy'&&g.qty||kind==='sell'&&!g.qty)return g
 if(kind==='buy'){const qty=Math.floor(g.cash/(px*(1+BUY_FEE)));return qty<1?g:{...g,qty,cost:px,cash:g.cash-qty*px*(1+BUY_FEE),trades:[...g.trades,{i:g.i,t,px,kind}]}}
 return {...g,cash:g.cash+g.qty*px*(1-SELL_FEE),qty:0,cost:0,trades:[...g.trades,{i:g.i,t,px,kind}]}
}
export function score(g){
 const a=g.rows[g.first][1],b=g.rows.at(-1)[1],qty=Math.floor(100000/(a*(1+BUY_FEE))),hold=100000-qty*a*(1+BUY_FEE)+qty*b
 let low=0,peak=0
 for(let i=g.first;i<g.rows.length;i++){peak=Math.max(peak,g.rows[i][1]);low=Math.min(low,g.rows[i][1]/peak-1)}
 return {you:(total(g)/100000-1)*100,hold:(hold/100000-1)*100,days:g.rows.length-1-g.first,inDays:days(g),fall:low*100,from:g.rows[g.first][0],to:g.rows.at(-1)[0]}
}
function days(g){let n=0,from=null;for(const t of g.trades){if(t.kind==='buy')from=t.i;else{n+=t.i-from;from=null}}return from===null?n:n+g.i-from}
