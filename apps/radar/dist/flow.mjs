// Flow (2 Jan 2027): what joins Radar's screens into one path. See the market, see what stands out, read a company, practise it,
// review the result. Loaded after the first paint, so Today still opens on its own. Nothing here invents a figure: every number
// comes from the same rows, quotes and paper books the rest of Radar shows, or from the reader's own practice account.
import * as P from './practice.mjs'
import {native,haptic,inApp,standalone} from './native.mjs'
const fin=Number.isFinite,clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),KEY='rd:practice',RKEY='rd:replays'
export function flow(c){
 const {$,esc,ic,btn,fmt,ru,pct,pnl,sign,color,price,val,date,stamp,timeOf,tabs,arrow,term,inlinePrice,symTitle,toast,show}=c
 const rupee=n=>fin(n)?'₹'+fmt(Math.round(n),0):'—',gain=n=>fin(n)?(n<0?'−':n>0?'+':'')+rupee(Math.abs(n)):'—',shares=n=>fmt(n,0)+(n===1?' share':' shares')
 const px=s=>c.by.get(s)?.price,line=s=>btn('stock:'+s,`<b>${esc(s)}</b>`,'link')
 let acct=readBack(KEY,P.load),replays=readBack(RKEY,a=>Array.isArray(a)?a:null)||[],draft=null,log='Open',game=null,gameTimer=0,stage=null,note=''
 function readBack(k,pass){try{return pass(JSON.parse(localStorage.getItem(k)))}catch{return null}}
 // "Saved" is only said when the write reads back the same.
 function keep(next){
  acct=next;const text=JSON.stringify(next)
  try{localStorage.setItem(KEY,text);if(localStorage.getItem(KEY)===text)return true}catch{}
  toast('This device could not save the change. It lasts until Radar closes.');return false
 }
 addEventListener('storage',e=>{if(e.key===KEY){acct=readBack(KEY,P.load);c.refresh()}})
 const account=()=>acct??=P.fresh(),now=()=>P.worth(account(),px)
 const nextOpen=()=>c.nextOpen()
 const spark=(rows,base)=>{
  if(rows.length<2)return ''
  const v=rows.map(r=>r[1]),all=[...v,base],lo=Math.min(...all),hi=Math.max(...all),y=n=>46-(n-lo)/(hi-lo||1)*42,x=i=>i*300/(v.length-1),d=v.map((n,i)=>x(i).toFixed(1)+','+y(n).toFixed(1)).join(' ')
  return `<svg class="fxCurve ${color(v.at(-1)-base)}" viewBox="0 0 300 50" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${y(base)} ${d} 300,${y(base)}"/><line x1="0" x2="300" y1="${y(base)}" y2="${y(base)}"/><polyline points="${d}"/></svg>`
 }
 // One bar for a position: stop on the left, target on the right, the entry marked, and a dot at the latest price.
 function lane({px:entry,stop,target},at){
  const lo=stop??Math.min(entry*.94,(at||entry)*.99),hi=target??Math.max(entry*1.08,(at||entry)*1.01),x=n=>clamp((n-lo)/(hi-lo)*100,0,100),e=x(entry),q=fin(at)?x(at):e
  return `<div class="fxLane ${color((at??entry)-entry)}" role="img" aria-label="Entry ${ru(entry)}${stop?', stop '+ru(stop):''}${target?', target '+ru(target):''}${fin(at)?', now '+ru(at):''}"><i class="run" style="left:${Math.min(e,q)}%;width:${Math.abs(q-e)}%"></i><i class="tick" style="left:${e}%"></i><i class="dot" style="left:${q}%"></i></div><div class="fxEnds"><span>${stop?'Stop '+ru(stop):'No stop'}</span><span>In ${ru(entry)}</span><span>${target?'Target '+ru(target):'No target'}</span></div>`
 }

 /* Today */
 function desk(){
  const w=acct&&now(),active=c.alerts.filter(a=>!a.hit).length,mine=[...c.saved].map(s=>c.by.get(s)).filter(x=>fin(x?.r1d)),up=mine.filter(x=>x.r1d>0).length,held=acct?acct.open.length:0
  const tile=(act,icon,name,big,small,tone='')=>btn(act,`<span class="fxTop">${ic(icon,17)}${name}</span><b class="${tone}">${big}</b><small>${small}</small>`,'fxTile')
  const first=!c.guided&&!inApp?`<div class="fxHello"><p><b>New to Radar?</b> See how to read it in four short steps.</p>${btn('tour','Show me','primary')}${btn('dismissIntro','Not now','nightLink')}</div>`:''
  return first+`<div class="fxTiles">${tile(acct?'watchTab:Practice':'order:','Wallet','Practice',!acct?'Start':w.missing?'Waiting':gain(w.pnl),!acct?'Buy on paper, no money':w.missing?w.missing+' without a price':held||acct.wait.length?[held?held+' open':'',acct.wait.length?acct.wait.length+' waiting':''].filter(Boolean).join(' · '):'Nothing open',acct?color(w.pnl):'')}
  ${tile('watchTab:Companies','Star','Watchlist',mine.length?up+' of '+mine.length+' up':c.saved.size?'No prices':'Empty',mine.length?'of the companies you starred':'Star a company to follow it')}
  ${tile('watchTab:Alerts','Bell','Alerts',active?active+' set':'None set',active?'watching for your price':'Be told when a price is reached')}</div>`
 }
 // Companies the day's own figures single out. Each card says the measured reason. They are not picks.
 function picks(){
  const out=[],used=new Set(),rows=c.stocks.filter(x=>x.liquid!==false&&fin(x.r1d)&&x.mcap_cr>=2000),add=(x,act,why,say)=>{if(x&&!used.has(x.sym)){used.add(x.sym);out.push({x,act,why,say})}}
  const big=rows.filter(x=>x.atr_pct>0).sort((a,b)=>Math.abs(b.r1d)/b.atr_pct-Math.abs(a.r1d)/a.atr_pct)[0]
  if(big&&Math.abs(big.r1d)>=1.5*big.atr_pct)add(big,'stock:'+big.sym,'Unusual move',(Math.abs(big.r1d)/big.atr_pct).toFixed(1)+' times its usual daily range')
  for(const k of ['coil','turn','drive']){const top=c.pool?.[k]?.find(z=>!used.has(z.x.sym));if(top)add(c.by.get(top.x.sym)||top.x,'candidate:'+k+','+top.x.sym,c.models[k].name+' scan',c.models[k].short+', fit '+top.fit+' of 100')}
  const high=rows.filter(x=>x.high52>0&&x.price<=x.high52&&x.price/x.high52>=.985).sort((a,b)=>b.mcap_cr-a.mcap_cr).find(x=>!used.has(x.sym))
  if(high)add(high,'stock:'+high.sym,'Near its high',((1-high.price/high.high52)*100).toFixed(1)+'% below its 52-week high')
  const vol=rows.filter(x=>x.vol_spike>=2&&!used.has(x.sym)).sort((a,b)=>b.vol_spike-a.vol_spike)[0]
  if(vol)add(vol,'stock:'+vol.sym,'Heavy volume',vol.vol_spike.toFixed(1)+' times its usual volume at the '+date(c.D.screen.date)+' close')
  return out
 }
 function worthLook(){
  const a=picks();if(!a.length)return ''
  return `<div class="lineTop"><h2>What stands out</h2>${btn('explainQ','How these are found','nightLink')}</div><small>Singled out by the day’s own figures. Not recommendations.</small>
  <div class="fxRail" tabindex="0" role="group" aria-label="Companies that stand out">${a.map(({x,act,why,say})=>{c.queueLine(x.sym);return btn(act,`<small class="fxWhy">${esc(why)}</small><b>${esc(x.sym)}</b><span class="fxName">${esc(x.name)}</span><span class="miniLine" data-mini="${esc(x.sym)}" aria-hidden="true">${c.sparkFor(x.sym)}</span><span class="fxPx"><span class="num">${ru(x.price)}</span> ${price(x.r1d)}</span><span class="fxSay">${esc(say)}</span>`,'fxPick')}).join('')}</div>`
 }
 function news(){
  const a=(c.stories||[]).slice(0,3);if(!a.length)return ''
  return `<div class="lineTop"><h2>In the news</h2>${btn('moreCompanies:news','News desk '+arrow(0,16),'nightLink')}</div>${a.map(x=>c.newsRow(x)).join('')}`
 }
 function end(){
  const n=nextOpen()
  return `<svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="32" cy="32" r="26" opacity=".3"/><circle cx="32" cy="32" r="15" opacity=".5"/><path d="m23 32 6 6 12-13"/></svg><h2>That is today</h2><p>${n?'NSE opens '+n+'.':'Prices keep updating while NSE is open.'} ${acct?'Your practice account is checked when it does.':''}</p><div class="fxRow">${btn('replay:?',ic('Activity',17)+'Replay a past chart','primary')}${btn('shareToday',ic('SquareArrowOutUpRight',17)+'Share today','soft')}</div>`
 }

 /* Company */
 // Every company of the sector on one line of daily moves, with this one marked: is it the company, or the whole sector?
 function peers(s){
  const x=c.by.get(s);if(!fin(x?.r1d)||!x.sector)return ''
  const a=c.stocks.filter(o=>o.sector===x.sector&&fin(o.r1d)).sort((p,q)=>q.r1d-p.r1d);if(a.length<5)return ''
  const abs=a.map(o=>Math.abs(o.r1d)).sort((p,q)=>p-q),max=Math.max(1,abs[Math.floor(abs.length*.95)],Math.abs(x.r1d)),at=n=>50+clamp(n/max,-1,1)*47,rank=a.findIndex(o=>o.sym===s)+1,mid=c.median(a)
  if(!rank)return ''
  return `<div class="lineTop"><h3>Against its sector today</h3>${btn('sector:'+x.sector,'All '+a.length+' '+arrow(0,15),'nightLink')}</div><div class="fxPeers" role="img" aria-label="${esc(s)} moved ${pct(x.r1d)}, ranked ${rank} of ${a.length} in ${esc(x.sector)}. Sector median ${pct(mid)}.">${a.filter(o=>o.sym!==s).slice(0,160).map(o=>`<i class="${color(o.r1d)}" style="left:${at(o.r1d).toFixed(1)}%"></i>`).join('')}<em style="left:${at(mid).toFixed(1)}%"></em><b class="${color(x.r1d)}" style="left:${at(x.r1d).toFixed(1)}%"></b></div><div class="fxEnds"><span>−${max.toFixed(1)}%</span><span>Sector median ${pct(mid)}</span><span>+${max.toFixed(1)}%</span></div><p class="fxSay">${rank===1?'The strongest of':rank===a.length?'The weakest of':'Ranked '+rank+' of'} ${a.length} ${esc(x.sector)} companies by today’s move.</p>`
 }
 function bar(s){
  const p=acct?.open.find(x=>x.sym===s),w=acct?.wait.find(x=>x.sym===s)
  return btn(p?'trade:'+p.id:w?'watchTab:Practice':'order:'+s,p?`<span>Practice ${gain((px(s)-p.px)*p.qty-p.fee)}</span>`:w?'Order waiting':'Practise buying','primary')+btn('target:'+s,ic('Bell',18)+'Alert','soft')+btn('replay:'+s,ic('Activity',18)+'Replay','soft')
 }

 // Common distances for an alert, one tap each.
 const levels=s=>fin(px(s))?`<div class="fxChips fxLevels">${[-5,-2,2,5,10].map(n=>btn('level:'+s+','+n,(n>0?'+':'−')+Math.abs(n)+'%','')).join('')}</div>`:''

 /* Practice */
 function practice(){
  if(!acct)return `<section class="fxStart slab"><h2>Practise without money</h2><p>Pick a company, set where you would get out, and let real delayed prices decide. Orders fill at the first trade after you place them. Charges are included.</p><h3>Start with</h3><div class="fxRow">${P.STARTS.map(n=>btn('pStart:'+n,rupee(n),'soft')).join('')}</div><small>Paper only. Kept on this device. Nothing is bought or sold.</small></section>${replayCard()}`
  const w=now(),r=P.record(acct.done),c0=c.clock(),curve=[[null,acct.start],...acct.marks.filter(m=>m[0]!==c0.session).map(m=>[m[0],m[1]]),...(w.equity?[[c0.session,w.equity]]:[])]
  const invested=w.equity?clamp(w.held/w.equity*100,0,100):0
  const row=p=>btn('trade:'+p.id,`<span class="fxRowTop"><b>${esc(p.sym)}</b><span class="num ${color(px(p.sym)-p.px)}">${fin(px(p.sym))?gain((px(p.sym)-p.px)*p.qty-p.fee):'—'}</span></span><small>${shares(p.qty)} · now ${ru(px(p.sym))}${p.leaving?' · selling at the next trade':''}${p.rebased?' · check for a split':''}</small>${lane(p,px(p.sym))}`,'fxPos')
  return `<section class="fxHero slab"><div class="lineTop"><small>Practice account</small>${btn('pSettings','Options','nightLink')}</div><strong class="fxBig">${w.equity===null?'Waiting for prices':rupee(w.equity)}</strong><p class="${color(w.pnl)}">${w.pnl===null?w.missing+' holding'+(w.missing===1?' has':'s have')+' no price, so the total is withheld':gain(w.pnl)+' ('+pct(w.pct)+') since '+date(acct.began)}</p>${spark(curve,acct.start)}
  <div class="fxMix" aria-hidden="true"><i style="width:${invested}%"></i></div><div class="fxEnds"><span>In shares ${w.missing?'—':rupee(w.held)}</span><span>Cash ${rupee(w.cash)}</span></div>
  <div class="fxRow">${btn('order:',ic('Plus',17)+'New practice trade','primary')}</div></section>
  ${acct.wait.length?`<section class="slab"><div class="lineTop"><h2>Waiting</h2><small>${nextOpen()?'Fills after NSE opens '+nextOpen():'Fills at the next trade'}</small></div>${acct.wait.map(o=>`<div class="fxWait"><span><b>${esc(o.sym)}</b><small>${shares(o.qty)} · last seen ${ru(o.asked)}</small></span>${btn('pCancel:'+o.id,'Cancel','soft')}</div>`).join('')}</section>`:''}
  <section class="slab"><div class="lineTop"><h2>Trades</h2>${tabs(['Open','Results'],'pLog',log)}</div>${log==='Open'?acct.open.map(row).join('')||c.empty('Nothing open','Open any company and tap Practise buying.'):results(r)}</section>${replayCard()}
  <p class="fxFoot">Delayed, unofficial prices. Charges assumed at ${(P.BUY_FEE*100).toFixed(2)}% to buy and ${(P.SELL_FEE*100).toFixed(2)}% to sell, no brokerage. Dividends are left out. A practice result says nothing about real returns.</p>`
 }
 function results(r){
  if(!acct.done.length)return c.empty('No results yet','Closed practice trades are reviewed here.')
  const cell=(k,v,t='')=>`<div><small>${k}</small><b class="${t}">${v}</b></div>`
  return `<div class="fxStats">${cell('Closed',r.n)}${cell('Made money',r.n?Math.round(r.rate)+'%':'—')}${cell('Average result',fin(r.avgR)?sign(r.avgR)+' R':'—',color(r.avgR))}${cell('Charges',rupee(r.fees))}</div><p class="fxSay">${read(r)}</p>${acct.done.slice(0,40).map(d=>btn('result:'+d.id,`<span><b>${esc(d.sym)}</b><small>${d.how==='Not filled'?'Not filled, not enough cash':{Stop:'Stop reached',Target:'Target reached',Closed:'You sold'}[d.how]+' · '+date(d.at*1000)}</small></span><span class="num ${color(d.pnl)}">${d.out?gain(d.pnl):'—'}<small>${fin(d.r)?sign(d.r)+' R':''}</small></span>`,'keyrow')).join('')}`
 }
 // One plain sentence from the reader's own closed trades. Counts first; no praise and no forecast.
 function read(r){
  if(r.n<5)return 'Five closed trades are needed before a pattern means anything. You have '+r.n+'.'
  const ratio=r.avgWin&&r.avgLoss?r.avgWin/Math.abs(r.avgLoss):null
  return (ratio?'An average gain was '+ratio.toFixed(1)+' times an average loss. ':'')+(r.noStop?r.noStop+' of '+r.n+' had no stop. ':'Every trade had a stop. ')+(r.n<30?'With '+r.n+' trades, luck can still explain this.':'')
 }
 function replayCard(){
  const beat=replays.filter(x=>x.you>x.hold).length
  return `<section class="slab fxReplayCard"><svg viewBox="0 0 320 84" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><path d="M0 62 24 55 46 60 70 41 96 48 120 33 146 39 170 24 190 30"/><path class="dim" d="M190 30 214 44 238 36 262 54 290 40 320 46"/><line x1="190" x2="190" y1="0" y2="84"/><circle cx="190" cy="30" r="4"/></svg><h2>Chart replay</h2><p>Sixty days from a real company’s past, one day at a time. Buy and sell before you know what came next, then see whether simply holding did better.</p>${replays.length?`<small>${replays.length} played · ahead of holding in ${beat}</small>`:''}<div class="fxRow">${btn('replay:?','Play a mystery chart','primary')}</div></section>`
 }
 function seed(s){const x=c.by.get(s),m=x?.atr_pct>0?x.atr_pct:2.5,base=x?.price;return {sym:s,risk:1,mult:2,rr:2,stop:round(base*(1-2*m/100)),target:round(base*(1+4*m/100)),qty:null,move:0,why:c.notes[s]||'',range:m}}
 const round=n=>fin(n)?Math.round(n*20)/20:null
 function size(){const w=now(),at=px(draft.sym);return draft.qty??P.sizeFor({equity:w.equity??w.cash,cash:w.free,px:at,stop:draft.stop,risk:draft.risk})}
 function order(s){
  if(!s)return `<h2>Practise a trade</h2><p>Choose a company first.</p>${c.picker('pickOrder','Company or symbol')}<h3>${c.saved.size?'Your watchlist':'Largest companies'}</h3>${[...(c.saved.size?c.saved:[...c.stocks].sort(c.capOrder).map(x=>x.sym))].filter(x=>c.by.has(x)).slice(0,6).map(x=>btn('order:'+x,symTitle(x)+inlinePrice(x),'keyrow')).join('')}`
  const x=c.by.get(s);if(!x)return '<p>Company unavailable.</p>'
  if(draft?.sym!==s)draft=seed(s)
  const field=(id,name,v,chips)=>`<div class="fxField"><label>${name}<input id="${id}" type="number" inputmode="decimal" step="0.05" min="0" value="${v??''}" placeholder="None"></label><div class="fxChips">${chips}</div></div>`
  const chip=(a,l,on)=>btn(a,l,on?'active':'').replace('<button ','<button aria-pressed="'+!!on+'" ')
  return `<div class="fxOrdHead">${symTitle(s)}<span class="fxNow">${inlinePrice(s)}</span></div>
  <div class="fxTwo">${field('pStop','Get out below',draft.stop,chip('pMult:1','1 day’s range',draft.mult===1)+chip('pMult:2','2',draft.mult===2)+chip('pMult:0','None',draft.mult===0))}${field('pTarget','Take the gain at',draft.target,chip('pRR:2','2× the risk',draft.rr===2)+chip('pRR:3','3×',draft.rr===3)+chip('pRR:0','None',draft.rr===0))}</div>
  <div class="fxRisk"><span>Most you would lose, as a share of the account</span>${tabs(['0.5%','1%','2%'],'pRisk',draft.risk+'%')}</div>
  <div id="ordOut">${orderOut()}</div>
  <label class="fxWhyField">Why this one? <small>Shown again when the trade closes</small><textarea id="pWhy" maxlength="280" rows="2" placeholder="One line is enough">${esc(draft.why)}</textarea></label>
  <div class="fxGo"><div id="ordErr" role="status"></div>${btn('pBuy:'+s,goLabel(),'primary')}</div><small class="fxFoot">Paper only. ${nextOpen()?'NSE is shut, so this fills at the first price after it opens '+nextOpen()+'.':'Fills at the latest delayed trade.'} Usual daily range of ${esc(s)}: ${fmt(draft.range,1)}%.</small>`
 }
 const goLabel=()=>{const n=size();return n?(nextOpen()?'Place for the open · ':'Buy on paper · ')+shares(n):'Not enough cash'}
 function orderOut(){
  const at=px(draft.sym),n=size(),w=now(),eq=w.equity??w.cash,cost=n*at*(1+P.BUY_FEE),to=at*(1+draft.move/100),result=(to-at)*n-n*at*P.BUY_FEE-n*to*P.SELL_FEE,loss=draft.stop?(at-draft.stop)*n:null
  const cell=(k,v,t='')=>`<div><small>${k}</small><b class="${t}">${v}</b></div>`
  return `<div class="fxSize"><span><small>Shares</small><b>${fmt(n,0)}</b></span>${btn('pQty:-1','−','soft','Fewer shares')}${btn('pQty:1','+','soft','More shares')}<span class="fxCost"><small>Cost of ${rupee(w.free)} cash</small><b>${rupee(cost)}</b></span></div>
  ${lane({px:at,stop:draft.stop,target:draft.target},to)}
  <label class="fxWhatIf"><span>What if the price moves <b class="${color(draft.move)}">${pct(draft.move)}</b> to ${ru(to)}?</span><input type="range" id="pMove" min="-20" max="20" step="0.5" value="${draft.move}" aria-label="Price change to try"></label>
  <div class="fxStats">${cell('After charges',gain(result),color(result))}${cell('Of the account',pct(result/eq*100),color(result))}${cell('Loss at the stop',loss?gain(-loss):'No limit',loss?'neg':'warn')}</div>${draft.stop&&to<draft.stop?`<p class="fxSay">The stop is there to end this near ${ru(draft.stop)}. A sudden gap can still pass it.</p>`:''}`
 }
 function redrawOrder(all){
  if(all){const y=c.panel.scrollTop,why=$('#pWhy')?.value;if(why!=null)draft.why=why;show('order',draft.sym,true);c.panel.scrollTop=y;return}
  const out=$('#ordOut');if(!out)return
  if(document.activeElement?.id==='pMove'){const fresh=document.createElement('div');fresh.innerHTML=orderOut();const range=out.querySelector('#pMove');for(const el of [...fresh.children])if(el.matches('label'))range.previousElementSibling.innerHTML=el.querySelector('span').innerHTML;const a=[...out.children].filter(e=>!e.matches('label')),b=[...fresh.children].filter(e=>!e.matches('label'));b.forEach((e,i)=>a[i]?a[i].replaceWith(e):out.append(e));a.slice(b.length).forEach(e=>e.remove())}
  else out.innerHTML=orderOut()
  const go=$('.fxGo .primary');if(go)go.textContent=goLabel()
 }
 function trade(id){
  const p=acct?.open.find(x=>x.id===+id);if(!p)return '<p>This practice trade is no longer open.</p>'+btn('watchTab:Practice','Practice account','soft')
  const at=px(p.sym),g=(at-p.px)*p.qty-p.fee,risk=p.stop?(p.px-p.stop)*p.qty:null
  return `<div class="fxOrdHead">${symTitle(p.sym)}<span class="fxNow">${inlinePrice(p.sym)}</span></div><strong class="fxBig ${color(g)}">${gain(g)}</strong><p>${fin(at)?pct((at/p.px-1)*100)+' on the price'+(risk?' · '+sign(g/risk)+' R':'')+', after the charge to buy':'No price right now'}</p>${lane(p,at)}
  ${val('Bought',shares(p.qty)+' at '+ru(p.px))}${val('When',stamp(p.ts*1000)+(p.fillNote?' · '+p.fillNote.toLowerCase():''))}${p.gapped?'<p class="fxSay">The price had already opened past your stop, so the stop was dropped. This trade has no limit on its loss.</p>':''}${p.rebased?'<p class="fxSay">Past prices no longer match what you paid, which usually means a split or bonus. Radar will not settle this one by itself.</p>':''}
  ${p.why?`<h3>Why you bought</h3><p class="fxQuote">${esc(p.why)}</p>`:''}
  <div class="fxRow">${p.leaving?btn('pStay:'+id,'Keep it instead','soft'):btn('pSell:'+id,nextOpen()?'Sell at the next open':'Sell at '+ru(at),'primary')}${btn('stock:'+p.sym,'Open '+esc(p.sym),'soft')}</div><small class="fxFoot">${p.leaving?'Sells at the first trade after NSE opens '+(nextOpen()||'')+'.':'Stop and target are checked against every price Radar sees, and against daily closes for the days it was shut.'}</small>`
 }
 function result(id){
  const d=acct?.done.find(x=>x.id===+id);if(!d)return '<p>Result unavailable.</p>'
  if(!d.out)return `${symTitle(d.sym)}<h2>Not filled</h2><p>The first price after the open was too high for the cash left.</p>`
  const days=Math.max(0,Math.round((d.at-d.ts)/86400))
  return `<div class="fxOrdHead">${symTitle(d.sym)}</div><strong class="fxBig ${color(d.pnl)}">${gain(d.pnl)}</strong><p>${{Stop:'Your stop was reached.',Target:'Your target was reached.',Closed:'You sold.'}[d.how]} ${fin(d.r)?sign(d.r)+' R, where 1 R is what you chose to risk.':'There was no stop, so the risk was never set.'}</p>${lane(d,d.out)}
  ${val('In',ru(d.px)+' · '+date(d.ts*1000))}${val('Out',ru(d.out)+' · '+date(d.at*1000))}${val('Held',days+(days===1?' day':' days'))}${val('Charges',ru(d.fees))}
  ${d.how==='Stop'&&d.stop&&d.out<d.stop*.995?`<p class="fxSay">It sold ${fmt((1-d.out/d.stop)*100,1)}% below the stop. The price jumped past the level, which a stop cannot prevent.</p>`:''}
  ${d.why?`<h3>What you thought then</h3><p class="fxQuote">${esc(d.why)}</p>`:''}<h3>Since you sold</h3><p>${fin(px(d.sym))?esc(d.sym)+' has moved '+pct((px(d.sym)/d.out-1)*100)+' since.':'No price right now.'}</p><div class="fxRow">${btn('order:'+d.sym,'Practise it again','soft')}${btn('stock:'+d.sym,'Open '+esc(d.sym),'soft')}</div>`
 }

 /* Live prices reach the account here. Returns nothing; says what happened once. */
 function say(list){
  if(!list.length)return
  haptic(list.some(x=>x.kind==='Stop')?'warning':'success')
  toast(list.slice(0,2).map(x=>x.sym+({Filled:' bought at ',Stop:' hit its stop at ',Target:' reached its target at ',Closed:' sold at '})[x.kind]+ru(x.px)).join(' · ')+' · Practice',true)
  c.refresh()
 }
 function tick(){
  if(settling||!acct||!acct.open.length&&!acct.wait.length)return
  const r=P.live(acct,c.pack?.quotes),w=P.worth(r.state,px),m=c.clock().active||r.said.length?P.mark(r.state,c.clock().session,w.equity):r.state
  if(m!==acct&&(r.said.length||Date.now()-(tick.at||0)>60000)){tick.at=Date.now();keep(m)}
  say(r.said)
  const host=c.page==='watch'&&!c.panel.open&&$('[data-flow=practice]');if(host&&!r.said.length)swap(host,practice())
  const k=c.top()?.[0];if(k==='order'&&draft&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName))redrawOrder()
 }
 let settling=false // the days missed come before today's trades
 async function away(){
  const day=c.clock().active?c.prevSession:c.clock().session
  if(!acct||acct.checked===day||!acct.open.length&&!acct.wait.length)return
  const got=new Map()
  settling=true
  await Promise.all([...new Set([...acct.open,...acct.wait].map(p=>p.sym))].map(sym=>history(sym).then(h=>got.set(sym,h.daily),()=>{})))
  settling=false
  // The reader may have cancelled, sold or bought while these loaded: settle the account as it stands now, not as it was.
  if(!acct)return
  const {state:s,said}=P.settleAll(acct,got),missed=[...acct.open,...acct.wait].some(p=>!P.reaches(got.get(p.sym),day)),w=P.worth(s,px);keep({...P.mark(s,c.clock().session,w.equity),...(missed?{}:{checked:day})});say(said)
 }
 const histories=new Map()
 function history(s){
  if(!histories.has(s))histories.set(s,fetch('/api/history?s='+encodeURIComponent(s),{signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(j=>{if(j.symbol!==s||!j.daily?.length)throw Error();return j}).catch(e=>{histories.delete(s);throw e}))
  return histories.get(s)
 }
 function swap(el,html){if(el.innerHTML!==html)el.innerHTML=html}

 /* Chart replay */
 function replayView(s){return `<div class="fxGame" data-sym="${esc(s)}"><p class="fxLoad" role="status">Finding a stretch of past prices…</p></div>`}
 async function startReplay(s){
  stopReplay()
  const mystery=s==='?',box=$('.fxGame');if(!box)return
  const names=[...c.D.screen.rows].sort(c.capOrder).slice(0,160).map(x=>x.sym)
  for(let n=0;n<(mystery?4:1);n++){
   const sym=mystery?names[Math.floor(Math.random()*names.length)]:s
   try{
    const [h,{mountReplay}]=await Promise.all([history(sym),import('./replay.mjs')]),g=P.cut(h.daily)
    if(!box.isConnected)return
    if(!g)continue
    game={g,sym,mystery,open:false,fast:false,base:g.rows[g.first][1]};stage=null
    box.innerHTML=`<div class="fxGameTop"><span><small>${mystery?'Mystery company':esc(c.by.get(sym)?.name||sym)}</small><b class="fxBig" data-g="worth"></b></span><span class="fxDay"><small data-g="day"></small><b data-g="move"></b></span></div><div class="fxStage"><canvas aria-hidden="true"></canvas></div><div class="fxTrack" aria-hidden="true"><i data-g="bar"></i></div><p class="srOnly" aria-live="polite" data-g="say"></p><div class="fxPad" data-g="pad"></div><small class="fxFoot">Real closing prices, with the dates hidden until the end. You start with ${rupee(100000)} on paper. Charges included.</small>`
    stage=mountReplay(box.querySelector('canvas'),{still:c.reduced})
    drawGame();return
   }catch{}
  }
  if(box.isConnected)box.innerHTML=`<div class="empty"><h3>Past prices did not load</h3><p>Check the connection and try again.</p></div><div class="fxRow">${btn('replay:'+s,'Try again','primary')}</div>`
 }
 const level=(n)=>game.mystery&&!game.open?(n/game.base*100).toFixed(1):ru(n)
 function drawGame(){
  if(!game||!stage)return
  const {g}=game,set=(k,h)=>{const e=$('[data-g='+k+']');if(e&&e.innerHTML!==h)e.innerHTML=h},t=P.total(g),day=g.i-g.first,all=g.rows.length-1-g.first,prev=g.rows[g.i-1]?.[1],at=g.rows[g.i][1]
  set('worth',rupee(t));$('[data-g=worth]').className='fxBig '+color(Math.round(t)-100000)
  set('day','Day '+day+' of '+all);set('move',level(at)+' '+price((at/prev-1)*100));$('[data-g=bar]').style.width=day/all*100+'%'
  set('say',!P.over(g)&&game.timer?'':'Day '+day+', price '+level(at)+', account '+rupee(t))
  stage.draw(g,level)
  if(P.over(g))return finish()
  set('pad',`${btn(g.qty?'rSell':'rBuy',g.qty?'Sell':'Buy','fxDeal '+(g.qty?'sell':'buy'))}${btn('rNext','Next day','soft')}${btn('rPlay',game.timer?ic('CircleStop',18)+'Pause':'Play','soft')}`)
 }
 function finish(){
  stopReplay();const {g,sym}=game,r=P.score(g),first=!game.open
  if(first){game.open=true;replays=[{sym,you:r.you,hold:r.hold,at:Math.floor(Date.now()/1000)},...replays].slice(0,60);c.save('replays',replays);haptic(r.you>r.hold?'success':'light');stage.draw(g,level)}
  const max=Math.max(1,Math.abs(r.you),Math.abs(r.hold)),row=(n,v)=>`<div class="fxVs"><span>${n}</span><i class="${color(v)}" style="--w:${(Math.abs(v)/max*50).toFixed(1)}%"></i><b class="${color(v)}">${pct(v)}</b></div>`
  const d=Math.abs(r.you-r.hold)
  $('[data-g=pad]').outerHTML=`<div class="fxEndGame" data-g="pad"><h2>${esc(c.by.get(sym)?.name||sym)}</h2><small>${date(r.from*1000,true)} to ${date(r.to*1000,true)}</small>${row('You',r.you)}${row('Just holding',r.hold)}<p>${!g.trades.length?'You never bought, so nothing was gained or lost.':d<.3?'The two came out level.':r.you>r.hold?'You finished '+d.toFixed(1)+' points ahead of holding.':'Holding finished '+d.toFixed(1)+' points ahead of you.'} You were in for ${r.inDays} of ${r.days} days. The deepest fall along the way was ${Math.abs(r.fall).toFixed(1)}%.</p><p class="fxSay">One stretch of one company proves nothing about skill. Ten or more start to show a habit.</p><div class="fxRow">${btn('replay:?','Another mystery','primary')}${btn('stock:'+sym,'Open '+esc(sym),'soft')}</div></div>`
  c.panel.scrollTo({top:0})
 }
 function stopReplay(){clearInterval(game?.timer);if(game)game.timer=0}
 function step(){if(!game||!$('.fxGame'))return stopReplay();game.g=P.next(game.g);drawGame()}

 /* More, settings, reading */
 const rows=list=>`<div class="fxList">${list.filter(Boolean).map(([a,i,n,s])=>a.startsWith('http')||a.startsWith('/')?`<a href="${a}" ${a[0]==='/'?'data-plain':'target="_blank" rel="noopener"'}>${ic(i,19)}<span>${n}${s?`<small>${s}</small>`:''}</span>${arrow(-45,15)}</a>`:btn(a,`${ic(i,19)}<span>${n}${s?`<small>${s}</small>`:''}</span>${arrow(0,16)}`)).join('')}</div>`
 function more(){
  const f=c.D.flows.at(-1)
  return `<h2>More</h2>${rows([['quotes','Globe2','Global prices','Currencies, gold, oil and bitcoin'],['blend','Combine','Rankings','Momentum and nearness to highs'],['compare','Scale','Compare','Up to three companies'],['metric:2','Landmark','Institutional money','FII '+pnl(f.fii)+' Cr on '+date(f.date)],['pulse','Activity','Market pulse','How many shares are rising'],['journalQ','BookmarkCheck','Tracked scans',c.tracks.length+' saved']])}
  <h3>Radar</h3>${rows([['check','RefreshCw','Refresh now',c.status()],['shareToday','SquareArrowOutUpRight','Share today','As an image'],['tour','Radar','How to read Radar','Four short steps'],['settings','SlidersHorizontal','Settings','Theme, motion, alerts and your data'],['widgetToggle','Layers',c.widgetsOn?'Hide market widgets':'Show market widgets',''],c.widgetsOn?['stackEdit','Settings2','Edit widgets','']:null])}
  ${inApp?'':`<h3>The same family</h3>${rows([['https://alpha.askakshay.com/','Sparkles','Alpha','Research and scores behind these prices'],['https://tripwire.askakshay.com/','Zap','Tripwire','Three rules, checked at every close'],['https://lockedfree.askakshay.com/','Layers','Rulebook','A paper portfolio that keeps every loss'],['https://gitx.askakshay.com/','Grid2x2','All apps','Everything else from askakshay.com']])}`}`
 }
 function settings(){
  const {D}=c,s=D.screen,b=D.bar
  return `<h2>Settings</h2><h3>Theme</h3>${tabs(['Auto','Dark','Light'],'theme',c.themeChoice)}<h3>Motion</h3>${tabs(['Lively','Calm','Off'],'motion',c.mode==='off'?'Off':c.mode==='calm'?'Calm':'Lively')}
  ${c.guideToggle()}<h3>Your data</h3>${rows([['alerts','Bell','Price alerts',c.alerts.filter(a=>!a.hit).length+' set'],['researchBackup','Bookmark','Back up and restore',c.saved.size+' companies, '+Object.keys(c.notes).length+' notes'],['pSettings','Wallet','Practice account',acct?'Started with '+rupee(acct.start):'Not started']])}<p>Watchlist, notes, alerts and practice stay on this device. ${inApp?'Deleting the app removes them.':'Clearing site data removes them.'}</p>
  <h3>Prices and sources</h3>${rows([['clock','Clock3','Session monitor','When each price was last seen'],['health','Activity','Feed status',esc(c.feedStatus)]])}${val('Market screen',date(s.date,true))}${val('Market pulse',date(b.nifty_date,true))}${val('Latest headline',stamp(c.events[0].date))}${val('Tripwire selections',date(D.daily.date,true))}${val('Rulebook ledger',date(D.weekly.date,true))}<p>Quotes can lag. All times are in India.</p>
  <details><summary>Source files</summary>${Object.entries(c.sources).filter(([k])=>!['daily','weekly','gate'].includes(k)).map(([k,path])=>`<a target="_blank" rel="noopener" class="keyrow" href="https://raw.githubusercontent.com/caakshayk1-boop/${path}">${k} ${ic('ExternalLink',16)}</a>`).join('')}</details>
  <h3>About</h3>${rows([['guide','BookOpen','Glossary and method',''],['/privacy','Info','Privacy','What stays on your device'],['/support','Info','Help and contact',''],['/assets/credits.txt','Info','Credits','']])}<p>Radar is for learning and research. It does not trade, take money or give investment advice, and does not claim SEBI registration.</p>
  ${inApp||standalone()?'':`<h3>Keep Radar on your phone</h3><p>On iPhone, use Safari’s Share menu, then Add to Home Screen. On Android, open Chrome’s menu, then Install app.</p>`}`
 }
 function practiceSettings(){
  if(!acct)return '<h2>Practice account</h2><p>Not started yet.</p>'+btn('watchTab:Practice','Start practising','primary')
  return `<h2>Practice account</h2>${val('Started',date(acct.began,true)+' with '+rupee(acct.start))}${val('Closed trades',acct.done.length)}${val('Replays',replays.length)}<h3>Start again</h3><p>This clears every open trade and result. It cannot be undone.</p><div class="fxRow">${P.STARTS.map(n=>btn('pReset:'+n,'Restart with '+rupee(n),'soft')).join('')}</div><p class="fxSay" role="status" id="resetSay"></p>`
 }
 const steps=[
  ['Every dot is a company','<svg class="fxDemo" viewBox="0 0 240 160" aria-hidden="true"><circle cx="120" cy="80" r="70"/><circle class="hot" cx="120" cy="80" r="44"/><circle cx="120" cy="80" r="18"/><g class="up"><circle cx="171" cy="52" r="7"/><circle cx="92" cy="22" r="4"/><circle cx="62" cy="104" r="5"/></g><g class="down"><circle cx="128" cy="62" r="5"/><circle cx="104" cy="92" r="6"/><circle cx="141" cy="96" r="3.5"/></g><path class="beam" d="M120 80 120 10A70 70 0 0 1 169 30Z"/></svg>','Outside the bright ring, a share rose today. Inside, it fell. The further from the ring, the bigger the move. Tap a dot to open it.'],
  ['See why before you judge','<div class="fxDemo peers"><div class="fxPeers">'+[8,17,22,31,36,41,47,52,55,61,70].map(n=>`<i class="${n>50?'pos':'neg'}" style="left:${n}%"></i>`).join('')+'<em style="left:47%"></em><b class="pos" style="left:84%"></b></div></div>','Each company page sets the move against its sector and its own usual range, with the chart, the news and what the paper books did.'],
  ['Practise before you pay','<div class="fxDemo lane"></div>','Buy on paper with real delayed prices. Choose where you would get out first. Radar keeps every result, including the bad ones.'],
  ['Start with three companies','','Star the ones you know. They come first on Today.']]
 function tour(n=0){
  n=clamp(+n||0,0,3);const [h,art,p]=steps[n],drawn=n===2?`<div class="fxDemo lane">${lane({px:100,stop:94,target:112},107)}</div>`:art
  return `<div class="fxTour"><div class="fxDots" role="img" aria-label="Step ${n+1} of 4">${steps.map((_,i)=>`<i class="${i===n?'on':''}"></i>`).join('')}</div>${drawn}<h2>${h}</h2><p>${p}</p>${n===3?`<div class="fxStars">${[...c.D.screen.rows].sort(c.capOrder).slice(0,12).map(x=>btn('starPick:'+x.sym,(c.saved.has(x.sym)?ic('Check',15):ic('Plus',15))+esc(x.sym),c.saved.has(x.sym)?'active':'').replace('<button ','<button aria-pressed="'+c.saved.has(x.sym)+'" ')).join('')}</div>`:''}<div class="fxRow">${n<3?btn('tour:'+(n+1),'Next','primary'):btn('tourDone','Open Radar','primary')}${n<3?btn('tourDone','Skip','nightLink'):''}</div></div>`
 }
 function rulesAbout(){return `<h2>How selections work</h2><p>Tripwire runs three daily engines. Rulebook runs four weekly screens. Radar groups identical symbols for the same run date. The lab starts with two optional filters, a price above the 200-day average and return on capital of at least 20%. All selected filters must pass. Both requires one listing from each family on that date. An overlap means at least two rules listed a name.</p><p>A listing is a research observation. The paper book records entries separately. Radar excludes the experimental trailing variant and voided observations. More matches do not establish higher returns.</p>`}
 function explainQ(){
  const {pool,D}=c
  return `<h2>Inside the scans</h2>${c.guideToggle()}<p>${pool?pool.count+' of ':''}${D.screen.rows.length} companies passed the data and liquidity filters at the ${date(D.screen.date,true)} close. We use liquid names with at least ₹5 crore turnover and complete inputs.</p>
  <h3>What stands out on Today</h3><p>One company for each reason: the largest move against its own usual daily range, the best match in each scan, the largest company within 1.5% of its 52-week high, and the heaviest volume against its average. Companies under ₹2,000 crore are left out.</p>
  <h3>What fits?</h3><p>Each scan has its own rules. Every rule must pass. Four equally weighted factors score the strength of the match from 0 to 100. A company can appear in more than one scan.</p>
  <h3>How is it unusual?</h3><p>A 48-tree isolation forest runs on your device. It compares trend separation, distance to the 20-day average, daily and monthly moves, MACD histogram, RSI and volume across the eligible companies. Rarity is a percentile. A 95 means an unusually different pattern compared with roughly 95% of this close. At least 32 companies are needed.</p>
  <h3>What could go wrong?</h3><p>Open a match to see its weak point. A separate AI model ranks available evidence against a question specific to that scan. Raw comparisons are labelled when AI is unavailable.</p>
  <p>These are experimental screens with no verified backtest. Neither score predicts returns. Scans update on publication of a closing screen. Intraday quotes are shown separately.</p>`
 }
 function guide(){
  const g=c.guides
  return `<h2>Reading Radar</h2><p>Start with the scope and the count of rising and falling shares. Open a company to check its quote time and the evidence. Practise it on paper, then read the result.</p>
  <p>One-day prices are delayed. Scans use the dated close. Institutional flows and paper books have their own publication dates.</p>
  <h3>Glossary</h3><div class="termList">${Object.keys(c.terms).map(term).join('')}</div><h3>Reading the paper books</h3><dl class="plain">
  <dt>Market gate</dt><dd>${g.gate}</dd><dt>R</dt><dd>One unit of initial risk in a paper position. If the initial risk is ₹100, a gain of ₹50 equals +0.5 R before costs.</dd><dt>Coil</dt><dd>${g.coil}</dd>
  <dt>Tripwire</dt><dd>Daily paper rules. Results combine open and closed positions in R before costs.</dd><dt>Rulebook</dt><dd>Weekly paper screens. Results combine realised exits and open positions in rupees after recorded charges.</dd></dl>
  <p>Past simulated results cannot establish future performance. Open marks can change.</p>
  <div class="guideTools">${btn('gate','Gate checks','soft')}${btn('explainQ','Scan methods','soft')}${btn('book:d','Tripwire','soft')}${btn('book:w','Rulebook','soft')}${btn('health','Feed status','soft')}</div>`
 }
 const views={tools:more,settings,order,trade,result,replay:replayView,tour,aboutRules:rulesAbout,explainQ,guide,pSettings:practiceSettings}
 const view=(k,v)=>views[k]?.(v)
 function opened(k,v){if(k!=='replay')stopReplay();if(k==='replay')startReplay(v)}

 /* Actions */
 function act(k,v,el){
  const o=draft
  switch(k){
   case 'pStart':keep(P.fresh(+v));haptic('success');c.refresh();show('order','');break
   case 'pReset':if(el.dataset.sure!=='1'){for(const b of document.querySelectorAll('[data-sure]')){b.textContent=b.dataset.was;delete b.dataset.sure}el.dataset.was=el.textContent;el.dataset.sure='1';el.textContent='Tap again to clear everything';break}keep(P.fresh(+v));log='Open';haptic('warning');c.refresh();c.dismiss();toast('Practice account restarted with '+rupee(+v));break
   case 'pLog':log=v;c.refresh();break
   case 'pMult':o.mult=+v;o.qty=null;o.stop=o.mult?round(px(o.sym)*(1-o.mult*o.range/100)):null;retarget();redrawOrder(true);break
   case 'pRR':o.rr=+v;retarget();redrawOrder(true);break
   case 'pRisk':o.risk=parseFloat(v);o.qty=null;redrawOrder(true);break
   case 'pQty':{const n=size(),by=Math.max(1,Math.round(n/20));o.qty=Math.max(1,n+by*+v);haptic('light');redrawOrder();break}
   case 'pBuy':{
    o.why=$('#pWhy')?.value.trim()||''
    const r=P.place(account(),{sym:o.sym,qty:size(),px:px(o.sym),stop:o.stop,target:o.target,why:o.why},c.pack?.quotes?.[o.sym])
    if(r.error){$('#ordErr').textContent=r.error;haptic('warning');break}
    draft=null;if(!keep(r.state))break
    haptic('success');c.refresh();c.dismiss();toast(r.filled?o.sym+' bought on paper at '+ru(r.state.open[0].px):o.sym+' waits for NSE to open '+(nextOpen()||''));break}
   case 'pSell':{
    const p=acct?.open.find(x=>x.id===+v);if(!p)break
    const q=c.pack?.quotes?.[p.sym],s=c.clock().active&&q?.[2]>p.ts&&Date.now()/1000-q[2]<=1200?P.close(acct,p.id,q[0],q[2]):P.leave(acct,p.id)
    if(!keep(s))break
    haptic('success');c.refresh()
    if(s.open.some(x=>x.id===p.id)){show('trade',v,true);toast(p.sym+' sells at the next trade')}else show('result',v,true)
    break}
   case 'pStay':keep(P.leave(acct,+v,false));c.refresh();show('trade',v,true);break
   case 'pCancel':keep(P.cancel(acct,+v));c.refresh();toast('Order cancelled');break
   case 'rBuy':case 'rSell':if(game){game.g=P.act(game.g,k==='rBuy'?'buy':'sell');haptic('light');drawGame()}break
   case 'rNext':stopReplay();step();break
   case 'rPlay':if(!game)break;if(game.timer)stopReplay();else game.timer=setInterval(step,c.reduced()?900:520);drawGame();break
   case 'level':{const [s,n]=v.split(','),way=n>0?'Above':'Below',level=round(px(s)*(1+n/100));if(!c.panel.querySelector('[data-act="direction:'+way+'"].active'))c.act('direction',way);$('#target').value=level;haptic('light');break}
   case 'starPick':c.act('save',v);show('tour',3,true);break
   case 'tourDone':c.introduced();c.dismiss();break
   case 'tour':show('tour',v||0,c.top()?.[0]==='tour');break
   default:return false
  }
  return true
 }
 function retarget(){const o=draft,at=px(o.sym);if(!o.rr)o.target=null;else o.target=round(at+(at-(o.stop??at*(1-2*o.range/100)))*o.rr)}
 document.addEventListener('input',e=>{
  const id=e.target.id,n=e.target.value===''?null:+e.target.value
  if(!draft||!['pStop','pTarget','pMove'].includes(id))return
  if(id==='pStop'){draft.stop=n;draft.mult=-1;draft.qty=null}else if(id==='pTarget'){draft.target=n;draft.rr=-1}else draft.move=n
  redrawOrder()
 })
 // Pull down at the top to refresh, with the scope's sweep as the indicator. Only where the browser has no pull of its own.
 if(inApp||standalone())pull()
 function pull(){
  let y0=null,d=0;const el=document.createElement('div');el.className='fxPull';el.setAttribute('aria-hidden','true');el.innerHTML='<svg viewBox="0 0 44 44" width="40" height="40"><circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="9"/><path d="M22 22V4a18 18 0 0 1 12.7 5.3Z"/></svg>';document.body.append(el)
  const set=(n,go)=>{el.style.transition=go?'transform .32s cubic-bezier(.2,.8,.25,1),opacity .2s':'none';el.style.transform=`translate(-50%,${n}px) rotate(${n*3}deg)`;el.style.opacity=clamp(n/50,0,1)}
  document.addEventListener('touchstart',e=>{y0=scrollY<=0&&!c.panel.open&&e.touches.length===1&&!e.target.closest('input,.scope,.fxRail')?e.touches[0].clientY:null;d=0},{passive:true})
  document.addEventListener('touchmove',e=>{if(y0===null)return;const was=d;d=(e.touches[0].clientY-y0)*.42;if(d<=0||scrollY>0){if(was>0)set(0);d=0;return}d=Math.min(d,92);if(was<62&&d>=62)haptic('light');set(d)},{passive:true})
  document.addEventListener('touchend',()=>{if(y0===null||!d)return;const go=d>=62;y0=null;if(!go)return set(0,true);set(62,true);el.classList.add('on');c.act('check','');setTimeout(()=>{el.classList.remove('on');set(0,true)},900)},{passive:true})
 }
 // The iOS app keeps the list of alerts so it can check prices in the background and send a local notification.
 const sync=()=>native({type:'alerts',items:c.alerts.filter(a=>!a.hit).map(({id,sym,side,target,since})=>({id:String(id),sym,side,target,since}))})
 // Alerts the app found reached while Radar was shut arrive here and are shown as reached.
 if(inApp)globalThis.radarHits=list=>{c.hit(list);return true}
 return {desk,levels,worth:worthLook,news,end,peers,bar,practice,view,opened,act,tick,away,sync,has:k=>k in views,first:()=>{if(inApp&&!c.guided)show('tour',0)}}
}
