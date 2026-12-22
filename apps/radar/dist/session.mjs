import {istClock,marketActiveNow,covered,isTradingDay,prevSession,OPEN_MIN,CLOSE_MIN,sessionEndMin} from './calendar.mjs'
export const instruments={NIFTY:'Nifty 50',GOLD:'Gold · USD',USDINR:'USD / INR',SILVER:'Silver · USD',MYRINR:'MYR / INR',BANKNIFTY:'Bank Nifty',INDIAVIX:'India VIX',BRENT:'Brent · USD',USDMYR:'USD / MYR',BTC:'BTC · USD'}
export function clock(now=Date.now()){
 const {day,mins}=istClock(now),active=marketActiveNow(now),trading=isTradingDay(day)
 return {day,active,phase:!covered(day)?'Indicative hours':active?mins>=CLOSE_MIN?'Auction':'Session':trading&&mins<OPEN_MIN?'Pre-open':'Closed',session:trading&&mins>=OPEN_MIN?day:prevSession(day)}
}
export function validTick(q,now){
 return Array.isArray(q)&&q.length===3&&q.every(z=>Number.isFinite(z)&&z>0)&&q[2]<=now/1000&&q[2]>1e9
}
export function usable(q,now,c=clock(now)){
 if(!validTick(q,now))return false
 const t=istClock(q[2]*1000)
 if(t.day!==c.session||t.mins<OPEN_MIN||t.mins>sessionEndMin(t.day))return false
 return c.active?now/1000-q[2]<=1800:t.mins>=CLOSE_MIN-30
}
export function overlay(screen,packet,now=Date.now()){
 const c=clock(now),trades=[],all=[],quotes=packet?.quotes||{}
 let newest=0,oldest=Infinity
 for(const x of screen.rows){
  const q=quotes[x.sym]
  if(!usable(q,now,c)||c.session<screen.date||(!c.active&&c.session===screen.date)){all.push(x);continue}
  const [price,prev,ts]=q
  const row={...x,price,prev,ts,r1d:Math.round((price/prev-1)*10000)/100}
  newest=Math.max(ts,newest);oldest=Math.min(ts,oldest)
  trades.push(row);all.push(row)
 }
 return {c,trades,all,newest,oldest:oldest===Infinity?0:oldest}
}
export function checkTargets(alerts,quotes,now=Date.now()){
 const c=clock(now)
 return alerts.map(a=>{
  const q=quotes?.[a.sym]
  if(a.hit||!c.active||!usable(q,now,c)||q[2]*1000<=a.since||now/1000-q[2]>1200)return a
  if(a.side==='Above'?q[0]>=a.target:q[0]<=a.target)return {...a,hit:q[2],px:q[0]}
  return a
 })
}
