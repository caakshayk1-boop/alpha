import {marketActiveNow} from './calendar.mjs'
// The scope: every priced company as one point on a radar. Loaded after the page has painted; the lists below it carry the same
// figures for anyone who cannot use it. Angle is the sector, distance is the one-day move (the bright ring is no change, outside
// it is up, inside it is down), size is market value. The beam is the clock: a fast turn while the market is open, a slow dim one
// when it is shut. A point flashes only when a new trade for that company arrives.
const TAU=Math.PI*2,TOP=-Math.PI/2,ZERO=.56,CORE=.1,EDGE=12
const SHORT={'Financial Services':'Financials','Consumer Cyclical':'Cyclical','Consumer Defensive':'Defensive','Communication Services':'Telecom & media','Basic Materials':'Materials','Real Estate':'Property'}
// 2 Jan 2027: the askakshay.com colours, the same gain and loss as the colour key on every site
const UP=[[22,110,76],[61,220,151],[184,239,67]],DOWN=[[140,40,40],[255,92,92],[255,170,160]],FLAT=[138,144,153]
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const reach=p=>Math.log1p(Math.min(Math.abs(p),EDGE)/.8)/Math.log1p(EDGE/.8)
/** Distance from the centre, 0 to 1. No change sits on the ring at ZERO. */
export const distance=p=>p>=0?ZERO+(1-ZERO)*reach(p):ZERO-(ZERO-CORE)*reach(p)
export function tint(p){
 if(!(Math.abs(p)>.05))return FLAT
 const ramp=p>0?UP:DOWN,t=clamp(Math.abs(p)/6,0,1)*2,i=t>=1?1:0
 return ramp[i].map((v,k)=>Math.round(v+(ramp[i+1][k]-v)*(t-i)))
}
/** Sector wedges, in name order so a sector never moves between days. Small sectors get enough room for their name. */
export function wedges(rows){
 const n=new Map()
 for(const x of rows)if(x.sector)n.set(x.sector,(n.get(x.sector)||0)+1)
 const list=[...n].filter(([,c])=>c>=5).sort((a,b)=>a[0].localeCompare(b[0]))
 const total=list.reduce((s,[,c])=>s+c**.55,0)
 let at=0
 return list.map(([name,count])=>{const from=at;at+=TAU*count**.55/total;return {name,count,from,to:at}})
}
export function place(rows){
 const zones=wedges(rows),big=Math.max(1,...rows.map(x=>x.mcap_cr||0)),out=[]
 for(const z of zones){
  const pad=Math.min(.035,(z.to-z.from)*.08),span=z.to-z.from-pad*2
  rows.filter(x=>x.sector===z.name).sort((a,b)=>a.sym.localeCompare(b.sym)).forEach((x,i)=>{
   if(!Number.isFinite(x.r1d))return
   out.push({sym:x.sym,name:x.name,sector:z.name,cap:x.mcap_cr||0,size:Math.sqrt((x.mcap_cr||0)/big),angle:z.from+pad+span*((i*.61803398875+.5)%1),pct:x.r1d,price:x.price,w:x.r1w,m:x.r1m})
  })
 }
 return {zones,blips:out}
}
const signed=p=>Number.isFinite(p)?(p>0?'+':p<0?'−':'')+Math.abs(p).toFixed(2)+'%':'—'
// The sector strip can show the week or the month (28 Dec 2026). Wider moves need a wider scale: [stretch, grid lines].
export const PERIODS={'1D':[1,[10,5,2,0,-2,-5,-10]],'1W':[20/12,[20,10,5,0,-5,-10,-20]],'1M':[3,[30,15,5,0,-5,-15,-30]]}

/** The companies under a fingertip, nearest first. Dots are 1 to 8 px across, so a tap needs a list, not a guess. */
export function nearby(points,x,y,reach=26,most=6){
 return points.map(p=>[Math.max(0,Math.hypot(p.x-x,p.y-y)-p.r),p.o]).filter(([d])=>d<=reach).sort((a,b)=>a[0]-b[0]).slice(0,most).map(([,o])=>o)
}

/** The company whose name is under the point, if any. A label is [company, left x, middle y, width]. */
export function labelAt(labels,x,y,pad=10){
 return labels.find(([,x0,y0,w])=>x>=x0-pad&&x<=x0+w+pad&&Math.abs(y-y0)<=8+pad)?.[0]||null
}

export function mountScope(host,{open,sector,price=v=>'₹'+v,paused=false,onPause=()=>{}}={}){
 host.className='scope'
 host.innerHTML='<canvas role="img"></canvas><button class="scopeTip" hidden></button><button class="scopePause"></button><p class="scopeHint">Tap a name, dot or sector</p><button class="scopeMine" hidden aria-pressed="false"></button>'+
  '<div class="scopePer" role="group" aria-label="Move over" hidden>'+Object.keys(PERIODS).map(k=>`<button data-p="${k}" aria-pressed="${k==='1D'}">${k}</button>`).join('')+'</div>'+
  '<div class="scopeBar" hidden><button class="sbPrev" aria-label="Previous sector">‹</button><button class="sbName"><b></b><small></small></button><button class="sbNext" aria-label="Next sector">›</button><button class="sbOut">All</button></div>'+
  '<div class="scopePick" hidden><div class="scopeHead"><span><b></b><small></small></span><button class="scopeX" aria-label="Close">✕</button></div><ol></ol><button class="scopeMore" hidden></button></div>'
 const $=s=>host.querySelector(s),canvas=$('canvas'),tip=$('.scopeTip'),pause=$('.scopePause'),card=$('.scopePick'),list=card.querySelector('ol'),more=$('.scopeMore'),bar=$('.scopeBar'),mineBt=$('.scopeMine'),perBox=$('.scopePer')
 let pick=null,kind=matchMedia('(pointer:coarse)').matches?'touch':'mouse'
 const c=canvas.getContext('2d'),base=document.createElement('canvas'),b=base.getContext('2d')
 let S=0,H=0,R=0,cx=0,cy=0,dpr=1,zones=[],blips=[],by=new Map(),live=false,still=false,stars=new Set()
 let hover=null,zone=null,seen=true,frame=0,last=0,beam=0,reveal=0,labels=[]
 // The view: zoom k and the pan of the centre. A sector tap or a pinch moves `goal`; each frame eases `V` toward it.
 const V={k:1,x:0,y:0},goal={k:1,x:0,y:0}
 // A sector tap unrolls that sector into a strip: left to right by market value, up and down by the day's move. T blends to it.
 let focusZone=null,dragged=0,T=0,tT=0,rank=new Map(),per='1D',mine=false
 // val: the move shown, in %: the day's, or in the strip the chosen week or month. sv scales it onto the radar's one scale.
 const val=o=>focusZone&&per!=='1D'?(per==='1W'?o.w:o.m):o.pct,sv=o=>val(o)/(focusZone?PERIODS[per][0]:1),dd=o=>distance(sv(o))
 const ok=o=>Number.isFinite(sv(o)),only=()=>mine&&!focusZone,starred=()=>blips.filter(o=>stars.has(o.sym))
 const X=()=>cx+V.x,Y=()=>cy+V.y,RK=()=>R*V.k,free=()=>goal.k>1.05,zoomed=()=>free()||!!focusZone
 const E=()=>T*T*(3-2*T),L0=46,TOPY=58,botY=()=>H-50
 const stripY=d=>TOPY+(1-d)/(1-CORE)*(botY()-TOPY)
 function pos(o,d=dd(o)){
  const p=xy(o.angle,d),i=rank.get(o.sym)
  if(!T||i==null)return p
  const n=rank.size,x=n>1?L0+(S-14-L0)*i/(n-1):(L0+S-14)/2,y=stripY(d),e=E()
  return [p[0]+(x-p[0])*e,p[1]+(y-p[1])*e]
 }
 const xy=(a,d)=>[X()+Math.cos(a+TOP)*d*RK(),Y()+Math.sin(a+TOP)*d*RK()]
 // The beam is the market clock: it turns only while NSE is open, and stands still before 9:15, after the close, on weekends and holidays.
 let trading=marketActiveNow()
 const text=()=>{pause.textContent=!trading?'Market closed':paused?'Resume sweep':'Pause sweep';pause.disabled=!trading;pause.classList.toggle('shut',!trading);pause.hidden=still||zoomed()
  const n=starred().length;mineBt.hidden=!n||zoomed();mineBt.textContent=mine?'Show all':'Watchlist ('+n+')';mineBt.setAttribute('aria-pressed',mine)
  perBox.hidden=!focusZone}
 const shift=setInterval(()=>{const o=marketActiveNow();if(o!==trading){trading=o;text();wake()}},30000)
 function ground(){
  base.width=canvas.width;base.height=canvas.height;b.setTransform(dpr,0,0,dpr,0,0);b.clearRect(0,0,S,H)
  b.globalAlpha=1-E()
  const x0=X(),y0=Y(),rk=RK(),g=b.createRadialGradient(x0,y0,0,x0,y0,rk)
  g.addColorStop(0,'#17181C');g.addColorStop(ZERO,'#1B1C21');g.addColorStop(1,'#0B0C0E')
  b.fillStyle=g;b.beginPath();b.arc(x0,y0,rk,0,TAU);b.fill()
  b.textAlign='center';b.textBaseline='middle'
  for(const z of zones){
   b.strokeStyle='#ffffff12';b.lineWidth=1;b.beginPath();b.moveTo(...xy(z.from,CORE));b.lineTo(...xy(z.from,1));b.stroke()
   const mid=(z.from+z.to)/2,on=zone===z.name,low=Math.sin(mid+TOP)>.05,room=(z.to-z.from)*rk
   if(on){b.fillStyle='#b8ef431c';b.beginPath();b.arc(x0,y0,rk,z.from+TOP,z.to+TOP);b.arc(x0,y0,rk*CORE,z.to+TOP,z.from+TOP,true);b.fill()}
   b.font=`600 ${S<460?10.5:12}px "Inter Tight",Arial,sans-serif`
   let label=SHORT[z.name]||z.name
   if(b.measureText(label).width>room-4)label=label.split(/[ &]/)[0]
   if(b.measureText(label).width>room+8)continue
   b.save();b.translate(...xy(mid,1+(S<460?10:14)/rk));b.rotate(mid+(low?Math.PI:0))
   b.fillStyle=on?'#effaf8':'#a9c4c9';b.fillText(label,0,0);b.restore()
  }
  for(const p of [10,5,2,-2,-5,-10]){
   b.strokeStyle='#ffffff14';b.lineWidth=1;b.beginPath();b.arc(x0,y0,distance(p)*rk,0,TAU);b.stroke()
  }
  b.strokeStyle='#effaf87a';b.lineWidth=1.25;b.beginPath();b.arc(x0,y0,ZERO*rk,0,TAU);b.stroke()
  b.strokeStyle='#ffffff30';b.lineWidth=1;b.beginPath();b.arc(x0,y0,rk,0,TAU);b.stroke()
  for(let i=0;i<72;i++){const a=i*TAU/72;b.strokeStyle=i%6?'#ffffff26':'#ffffff55';b.beginPath();b.moveTo(...xy(a,1));b.lineTo(...xy(a,1-(i%6?5:9)/rk));b.stroke()}
  b.globalAlpha=1
  if(!T)return
  b.globalAlpha=E();b.fillStyle='#17181C';b.beginPath();b.roundRect(4,TOPY-12,S-8,botY()-TOPY+24,12);b.fill()
  b.font=`600 ${S<460?10:11}px "Inter Tight",Arial,sans-serif`;b.textAlign='right';b.textBaseline='middle'
  const [f,grid]=PERIODS[per]
  for(const p of grid){
   const y=stripY(distance(p/f));b.strokeStyle=p?'#ffffff16':'#effaf87a';b.lineWidth=p?1:1.25;b.beginPath();b.moveTo(L0-4,y);b.lineTo(S-10,y);b.stroke()
   b.fillStyle=p?'#a9c4c9':'#effaf8';b.fillText(p?(p>0?'+':'−')+Math.abs(p)+'%':'0%',L0-8,y)
  }
  b.textAlign='left';b.fillStyle='#8fadb3';b.fillText('Largest on the left',L0-6,H-20)
  b.globalAlpha=1
 }
 // The move scale runs up the edge of the sector in view, or straight up when the whole radar shows.
 const scaleAt=()=>{const z=zoomed()&&zones.find(z=>z.name===focusZone);return z?z.from+Math.min(.06,(z.to-z.from)*.12):0}
 function scale(){
  c.font=`600 ${S<460?9.5:10.5}px "Inter Tight",Arial,sans-serif`;c.textAlign='center';c.textBaseline='middle'
  for(const p of [10,5,2,0,-5]){
   const [x,y]=xy(scaleAt(),distance(p)),t=p?(p>0?'+':'−')+Math.abs(p)+'%':'0%',w=c.measureText(t).width+8
   c.fillStyle='#121316d9';c.beginPath();c.roundRect(x-w/2,y-7,w,14,7);c.fill();c.fillStyle=p?'#a9c4c9':'#effaf8';c.fillText(t,x,y+.5)
  }
 }
 // Direct labels, never one on top of another. Whole radar: the widest moves among the 120 largest companies.
 // Zoomed into a sector: that sector's widest moves, as many as fit. Each label is also a tap target for its company.
 function choose(){
  let want
  // Watchlist names come first; with My companies on, they are the only names.
  const mineRows=starred().filter(o=>ok(o)&&(!focusZone||o.sector===focusZone)).sort((a,b)=>Math.abs(sv(b))-Math.abs(sv(a)))
  if(only())want=mineRows
  else if(zoomed())want=[...mineRows.slice(0,6),...blips.filter(o=>ok(o)&&(focusZone?o.sector===focusZone:inView(o))).sort((a,b)=>Math.abs(sv(b))*(1+b.size)-Math.abs(sv(a))*(1+a.size)).slice(0,60)]
  else{const large=[...blips].sort((a,b)=>b.cap-a.cap).slice(0,120).sort((a,b)=>b.pct-a.pct),n=S<460?2:4;want=[...mineRows.slice(0,4),...large.slice(0,n),...large.slice(-n)]}
  const [sx,sy]=xy(scaleAt(),1),[ex,ey]=xy(scaleAt(),distance(-5)-.05),boxes=zoomed()?[[0,0,S,48],[0,0,focusZone?L0:0,H],[0,focusZone?H-42:H-20,S,H]]:[[Math.min(sx,ex)-24,Math.min(sy,ey)-8,Math.max(sx,ex)+24,Math.max(sy,ey)+8]];labels=[]
  c.font='650 11px "Inter Tight",Arial,sans-serif'
  const most=zoomed()?14:99
  for(const o of new Set(want)){
   if(labels.length>=most)break
   const [x,y]=pos(o),w=c.measureText(o.sym).width,r=dot(o)+5
   if(x<0||x>S||y<0||y>H)continue
   for(const side of x>(focusZone?S/2:X())?[-1,1]:[1,-1]){
    const x0=side>0?x+r:x-r-w,box=[x0-3,y-8,x0+w+3,y+8]
    if(box[0]<4||box[2]>S-4||box[1]<2||box[3]>H-2||boxes.some(z=>box[0]<z[2]&&box[2]>z[0]&&box[1]<z[3]&&box[3]>z[1]))continue
    boxes.push(box);labels.push([o,x0,y,w,x,side]);break
   }
  }
 }
 const inView=o=>{const [x,y]=pos(o);return x>8&&x<S-8&&y>48&&y<H-8}
 const dot=o=>(1.35+o.size*7)*clamp(S/560,.72,1.15)*(1+(V.k-1)*.28)
 function draw(now){
  const raw=Math.max(0,now-last),dt=Math.min(80,raw);last=now
  const turning=!still&&!paused&&!zoomed()&&trading
  if(reveal<1)reveal=still||!trading?1:Math.min(1,reveal+dt/1500)
  else if(turning)beam=(beam+TAU*dt/(live?6000:22000))%TAU
  const angle=reveal<1?reveal*TAU:beam,power=reveal<1?1:live?.95:.5
  let moving=reveal<1
  // Ease the view; the background is drawn again only while it moves.
  const f=still?1:Math.min(1,Math.min(raw,400)/110),gap=Math.abs(goal.k-V.k)+Math.abs(goal.x-V.x)/50+Math.abs(goal.y-V.y)/50
  if(gap>.002){V.k+=(goal.k-V.k)*f;V.x+=(goal.x-V.x)*f;V.y+=(goal.y-V.y)*f;moving=true;ground();if(gap<.03){Object.assign(V,goal);ground();choose()}}
  if(T!==tT){T=still?tT:clamp(T+(tT>T?1:-1)*Math.min(raw,400)/380,0,1);if(Math.abs(T-tT)<.001)T=tT;moving=true;if(!T&&!tT)rank=new Map();ground();if(T===tT)choose()}
  const settled=gap<=.002&&T===tT
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,S,H);c.drawImage(base,0,0,S,H)
  if(!still&&trading&&c.createConicGradient&&V.k<1.05&&!T){
   const g=c.createConicGradient(angle+TOP-TAU*.16,X(),Y()),a=Math.round(power*88).toString(16).padStart(2,'0')
   g.addColorStop(0,'#b8ef4300');g.addColorStop(.16,'#b8ef43'+a);g.addColorStop(.1601,'#b8ef4300');g.addColorStop(1,'#b8ef4300')
   c.fillStyle=g;c.beginPath();c.arc(X(),Y(),RK(),0,TAU);c.fill()
   c.strokeStyle='#e3f8b0'+Math.round(power*230).toString(16).padStart(2,'0');c.lineWidth=1.5;c.beginPath();c.moveTo(X(),Y());c.lineTo(...xy(angle,1));c.stroke()
  }
  const calm=V.k>1.05||T>0||!trading
  for(const o of blips){
   if(reveal<1&&o.angle>angle)continue
   const goalD=dd(o)
   if(!Number.isFinite(goalD))continue
   if(o.at==null||still)o.at=goalD
   else if(Math.abs(goalD-o.at)>.0004){o.at+=(goalD-o.at)*Math.min(1,dt/90);moving=true}
   const behind=((angle-o.angle)%TAU+TAU)%TAU,lit=still||calm?.35:Math.exp(-behind/.75)*power,dim=zone&&zone!==o.sector||only()&&!stars.has(o.sym)
   if(dim&&T>.6)continue
   const [x,y]=pos(o,o.at),r=dot(o)
   if(x<-20||x>S+20||y<-20||y>H+20)continue
   const rgb=tint(sv(o)).join(',')
   c.fillStyle=`rgba(${rgb},${dim?.12:.68+.32*lit})`
   if(lit>.25&&!dim){c.fillStyle=`rgba(${rgb},${.24*lit})`;c.beginPath();c.arc(x,y,r*2.3+1,0,TAU);c.fill();c.fillStyle=`rgba(${rgb},1)`}
   c.beginPath();c.arc(x,y,r+lit*.7,0,TAU);c.fill()
   if(stars.has(o.sym)){c.strokeStyle='#effaf8';c.lineWidth=1.2;c.beginPath();c.arc(x,y,r+3.5,0,TAU);c.stroke()}
   if(o.ping){
    const t=(now-o.ping)/620
    if(t>=1)o.ping=0
    else if(t<0)moving=true
    else{moving=true;c.strokeStyle=`rgba(${rgb},${(1-t)*.9})`;c.lineWidth=1.6;c.beginPath();c.arc(x,y,r+3+t*15,0,TAU);c.stroke()}
   }
  }
  if(!T)scale()
  if(reveal>=1&&!hover&&!pick&&settled){c.font='650 11px "Inter Tight",Arial,sans-serif';c.textAlign='left';c.textBaseline='middle';c.lineWidth=3;c.lineJoin='round'
   for(const [o,x,y,w,dx,side] of labels){
    if(zone&&zone!==o.sector)continue
    // A short tick from the label to its own dot, so a name is never read as the dot beside it.
    c.strokeStyle='#effaf866';c.lineWidth=1;c.beginPath();c.moveTo(dx+side*(dot(o)+1),y);c.lineTo(side>0?x-1:x+w+1,y);c.stroke()
    c.lineWidth=3;c.strokeStyle='#07222ae0';c.strokeText(o.sym,x,y);c.fillStyle='#effaf8';c.fillText(o.sym,x,y)}}
  if(pick?.near)pick.rows.forEach((o,i)=>{const [x,y]=pos(o,o.at??dd(o));c.strokeStyle=i?'#effaf8a0':'#effaf8';c.lineWidth=i?1.2:2;c.beginPath();c.arc(x,y,dot(o)+(i?3:5),0,TAU);c.stroke()})
  if(hover){
   const [x,y]=pos(hover,hover.at??dd(hover));c.strokeStyle='#effaf8';c.lineWidth=1.5
   c.beginPath();c.arc(x,y,dot(hover)+5,0,TAU);c.stroke();if(!T){c.setLineDash([2,4]);c.beginPath();c.moveTo(X(),Y());c.lineTo(x,y);c.stroke();c.setLineDash([])}
  }
  return moving||turning
 }
 function loop(now){
  frame=0
  if(!seen||document.hidden||!host.isConnected||!S)return
  // Thirty frames a second is enough for a slow beam; pings, zooms and the first sweep run at full rate.
  if(reveal>=1&&now-last<30){frame=requestAnimationFrame(loop);return}
  if(draw(now))frame=requestAnimationFrame(loop)
 }
 const wake=()=>{if(!frame){last=performance.now()-31;frame=requestAnimationFrame(loop)}}
 function size(){
  const w=host.clientWidth,h=host.clientHeight
  if(!w||!h||w===S&&h===H&&dpr===Math.min(2,devicePixelRatio||1))return
  S=w;H=h;dpr=Math.min(2,devicePixelRatio||1);canvas.width=S*dpr;canvas.height=H*dpr
  R=Math.min(S,H)/2-(S<460?20:26);cx=S/2;cy=H/2
  ground();choose();wake()
 }
 function show(o){
  hover=o
  if(!o){tip.hidden=true;return wake()}
  const [x,y]=pos(o)
  tip.innerHTML='<b></b><small></small><span></span><em></em>'
  const [a,n,p,e]=tip.children;a.textContent=o.sym;n.textContent=o.name;p.textContent=price(o.price);e.textContent=signed(val(o));e.className=val(o)>0?'pos':val(o)<0?'neg':''
  tip.dataset.sym=o.sym;tip.setAttribute('aria-label','Open '+o.sym+', '+price(o.price)+', '+signed(val(o)));tip.hidden=false
  const w=tip.offsetWidth,h=tip.offsetHeight
  tip.style.transform=`translate(${clamp(x-w/2,4,S-w-4)}px,${y>h+24?y-h-14:y+16}px)`
  wake()
 }
 const at=e=>{const box=canvas.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top]}
 function find(e){
  const [x,y]=at(e),touch=kind!=='mouse',pad=touch?10:3
  // A name on the radar opens its own company, before any dot near the finger.
  const named=!pick&&reveal>=1&&labelAt(labels.filter(([o])=>!zone||zone===o.sector),x,y,pad)
  let best=null,near=touch?30:16
  for(const o of blips){if(focusZone&&o.sector!==focusZone||!ok(o)||only()&&!stars.has(o.sym))continue;const [a,d]=pos(o),q=Math.hypot(a-x,d-y)-dot(o);if(q<near){near=q;best=o}}
  const d=Math.hypot(x-X(),y-Y())/RK(),t=((Math.atan2(y-Y(),x-X())-TOP)%TAU+TAU)%TAU
  // A finger reads the sector names from just outside the ring to the edge of the box; a mouse keeps the thin band.
  const rim=!zoomed()&&(touch?d>1+2/R:d>.985)&&d<(touch?1.4:1.16)?zones.find(z=>t>=z.from&&t<z.to)?.name||null:null
  return {named,best,rim,x,y}
 }
 const focus=name=>{if(zone!==name){zone=name;ground();wake()}}
 function zoomTo(name){
  if(!name){focusZone=null;tT=0;bar.hidden=true;focus(null)}
  else{
   if(focusZone&&focusZone!==name){T=0}
   focusZone=name;tT=1;Object.assign(goal,{k:1,x:0,y:0});Object.assign(V,goal)
   rank=new Map(blips.filter(o=>o.sector===name).sort((a,b)=>b.cap-a.cap||a.sym.localeCompare(b.sym)).map((o,i)=>[o.sym,i]))
   focus(name);barText()
  }
  labels=[];canvas.style.touchAction=free()?'none':'pan-y';ground();text();hint();wake()
 }
 function barText(){
  bar.hidden=false;for(const k of ['.sbPrev','.sbNext'])$(k).hidden=!focusZone
  if(!focusZone){bar.querySelector('b').textContent='Zoomed in';bar.querySelector('small').textContent='Drag to move · pinch out';return}
  const rows=blips.filter(o=>o.sector===focusZone),up=rows.filter(o=>val(o)>.05).length,dn=rows.filter(o=>val(o)<-.05).length
  bar.querySelector('b').textContent=SHORT[focusZone]||focusZone;bar.querySelector('small').textContent=`${per==='1D'?rows.length:per==='1W'?'Week':'Month'} · ${up} up · ${dn} down · List`;bar.hidden=false
 }
 const step=n=>{const i=zones.findIndex(z=>z.name===focusZone);close();zoomTo(zones[(i+n+zones.length)%zones.length].name)}
 const move=o=>{const v=val(o);return `<em class="${v>0?'pos':v<0?'neg':''}">${signed(v)}</em>`}
 function rowHTML(o){
  const li=document.createElement('li'),bt=document.createElement('button')
  bt.dataset.sym=o.sym;bt.innerHTML='<b></b><span class="m"></span><small></small><span class="p"></span>'
  bt.children[0].textContent=o.sym;bt.children[2].textContent=(o.name||'')+(pick.near?' · '+(SHORT[o.sector]||o.sector):'')
  // A star beside each row saves the company to the Watchlist; Radar's own star handler does the saving.
  const st=document.createElement('button');st.className='ib star'+(stars.has(o.sym)?' chosen':'');st.dataset.act='save:'+o.sym
  st.setAttribute('aria-label',(stars.has(o.sym)?'Remove ':'Add ')+o.sym+(stars.has(o.sym)?' from':' to')+' Watchlist')
  st.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>'
  li.append(bt,st);return li
 }
 function fill(){
  for(const bt of list.querySelectorAll('button')){const o=by.get(bt.dataset.sym);if(!o)continue;bt.children[1].innerHTML=move(o);bt.children[3].textContent=price(o.price)
   bt.setAttribute('aria-label',`Open ${o.sym}, ${o.name||''}, ${price(o.price)}, ${signed(val(o))}`)}
  if(!pick.near){const rows=blips.filter(o=>o.sector===pick.name),up=rows.filter(o=>val(o)>.05).length,dn=rows.filter(o=>val(o)<-.05).length
   card.querySelector('.scopeHead small').textContent=`${per==='1D'||!focusZone?'Today':per==='1W'?'Past week':'Past month'} · ${rows.length} · ${up} up · ${dn} down`}
 }
 // One card for both lists: the companies nearest a tap, or a whole sector by move. It sits on the half away from the tap.
 function present(next,y){
  pick=next;show(null)
  if(!next){card.hidden=true;hint();return wake()}
  card.querySelector('.scopeHead b').textContent=next.near?(next.rows.length>1?next.rows.length+' companies here':'Company here'):next.name
  card.querySelector('.scopeHead small').textContent=next.near?'Tap one to open it':''
  list.replaceChildren(...next.rows.map(rowHTML))
  more.hidden=next.near||!sector;more.textContent='See '+(SHORT[next.name]||next.name)+' in Markets'
  fill();card.classList.toggle('low',y<H/2);card.classList.toggle('all',!next.near);card.hidden=false;list.scrollTop=0;hint();wake()
 }
 const rankBy=o=>Number.isFinite(val(o))?val(o):-1e9,sectorList=name=>present({name,rows:blips.filter(o=>o.sector===name).sort((a,b)=>rankBy(b)-rankBy(a))},0)
 const close=()=>{if(pick)present(null)}
 const hint=()=>{$('.scopeHint').hidden=kind==='mouse'||!!pick||still||zoomed()}
 // Gestures: pinch zooms about the fingers, one finger pans once zoomed. Neither counts as a tap.
 const touches=new Map();let start=null
 canvas.addEventListener('pointerdown',e=>{
  kind=e.pointerType||'mouse';hint();if(focusZone)return;touches.set(e.pointerId,at(e))
  const p=[...touches.values()]
  start={k:goal.k,x:goal.x,y:goal.y,p:p.map(v=>[...v]),d:p.length>1?Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]):0}
 })
 canvas.addEventListener('pointermove',e=>{
  if(touches.has(e.pointerId)&&start){
   touches.set(e.pointerId,at(e));const p=[...touches.values()]
   if(p.length>1&&start.d){
    const d=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]),k=clamp(start.k*d/start.d,1,6),mx=(p[0][0]+p[1][0])/2,my=(p[0][1]+p[1][1])/2
    const ox=(start.p[0][0]+start.p[1][0])/2,oy=(start.p[0][1]+start.p[1][1])/2,wx=(ox-cx-start.x)/start.k,wy=(oy-cy-start.y)/start.k
    Object.assign(goal,{k,x:mx-cx-wx*k,y:my-cy-wy*k});dragged=performance.now()
   }else if(p.length===1&&start.k>1.05&&(e.pointerType!=='mouse'||e.buttons)){
    const dx=p[0][0]-start.p[0][0],dy=p[0][1]-start.p[0][1]
    if(Math.hypot(dx,dy)>6){Object.assign(goal,{x:start.x+dx,y:start.y+dy});dragged=performance.now()}
   }
   if(dragged&&performance.now()-dragged<50){const lim=R*(goal.k-1)+30;goal.x=clamp(goal.x,-lim,lim);goal.y=clamp(goal.y,-lim,lim);if(pick)close();labels=[];Object.assign(V,goal);ground();wake();return}
  }
  if(e.pointerType!=='mouse')return
  kind='mouse';const {named,best,rim}=find(e);if(!pick)focus(rim||focusZone);canvas.style.cursor=named||best||rim?'pointer':'';const h=named?null:best;if(h!==hover&&!pick)show(h)
 })
 const lift=e=>{
  if(!touches.has(e.pointerId))return;touches.delete(e.pointerId);start=touches.size?{k:goal.k,x:goal.x,y:goal.y,p:[...touches.values()].map(v=>[...v]),d:0}:null
  if(!touches.size&&dragged){if(goal.k<1.12)zoomTo(null);else{canvas.style.touchAction='none';if(!focusZone)focus(null);barText();text();hint();choose();wake()}}
 }
 canvas.addEventListener('pointerup',lift);canvas.addEventListener('pointercancel',lift)
 host.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!pick){focus(focusZone);show(null)}})
 canvas.addEventListener('click',e=>{
  if(dragged&&performance.now()-dragged<350)return
  dragged=0
  const {named,best,rim,x,y}=find(e)
  if(named)return open?.(named.sym)
  if(rim)return zoomTo(rim)
  if(kind==='mouse')return best?open?.(best.sym):close()
  const rows=nearby(blips.filter(o=>(!focusZone||o.sector===focusZone)&&ok(o)&&(!only()||stars.has(o.sym))).map(o=>{const [a,b]=pos(o,o.at??dd(o));return {x:a,y:b,r:dot(o),o}}),x,y)
  if(!rows.length)return close()
  present({near:true,rows},y)
 })
 list.addEventListener('click',e=>{const bt=e.target.closest('button');if(bt)open?.(bt.dataset.sym)})
 $('.scopeX').addEventListener('click',close)
 more.addEventListener('click',()=>sector?.(pick.name))
 $('.sbPrev').addEventListener('click',()=>step(-1));$('.sbNext').addEventListener('click',()=>step(1))
 $('.sbName').addEventListener('click',()=>{if(focusZone)pick&&!pick.near?close():sectorList(focusZone)})
 $('.sbOut').addEventListener('click',()=>{close();zoomTo(null)})
 host.addEventListener('keydown',e=>{if(e.key==='Escape')pick?close():zoomTo(null)})
 tip.addEventListener('click',()=>open?.(tip.dataset.sym))
 pause.addEventListener('click',()=>{paused=!paused;onPause(paused);text();wake()})
 mineBt.addEventListener('click',()=>{mine=!mine;close();text();ground();choose();wake()})
 perBox.addEventListener('click',e=>{
  const p=e.target.closest('button')?.dataset.p;if(!p||p===per)return
  per=p;for(const b of perBox.children)b.setAttribute('aria-pressed',b.dataset.p===p)
  labels=[];ground();choose();barText();if(pick&&!pick.near)sectorList(pick.name);else if(pick)fill();wake()
 })
 const watch=new ResizeObserver(size),view=new IntersectionObserver(([e])=>{seen=e.isIntersecting;if(seen)wake()})
 watch.observe(host);view.observe(host);document.addEventListener('visibilitychange',wake)
 document.fonts?.ready.then(()=>{if(S){ground();choose();wake()}})
 return {
  host,
  /** A new set of rows. Points keep their place and travel to their new distance. */
  update(rows,state={}){
   live=!!state.live;still=!!state.still;stars=state.stars||stars
   const next=place(rows),fresh=JSON.stringify(next.zones)!==JSON.stringify(zones)
   for(const o of next.blips){const was=by.get(o.sym);if(!was)continue;o.at=was.at;o.ping=was.ping;if(live&&!still&&was.price!==o.price)o.ping=performance.now()+Math.random()*250}
   zones=next.zones;blips=next.blips;by=new Map(blips.map(o=>[o.sym,o]))
   const up=blips.filter(o=>o.pct>.05).length,down=blips.filter(o=>o.pct<-.05).length
   canvas.setAttribute('aria-label',`Radar of ${blips.length} companies by sector and one-day move: ${up} up, ${down} down. The same companies are listed below.`)
   text();hint()
   if(focusZone){if(zones.some(z=>z.name===focusZone)){rank=new Map(blips.filter(o=>o.sector===focusZone).sort((a,b)=>b.cap-a.cap||a.sym.localeCompare(b.sym)).map((o,i)=>[o.sym,i]));barText()}else zoomTo(null)}
   if(pick){pick.rows=pick.rows.map(o=>by.get(o.sym)).filter(Boolean);if(pick.rows.length)fill();else close()}
   if(!S)size();else{if(fresh)ground();choose();if(hover)show(by.get(hover.sym)||null);wake()}
  },
  /** The names drawn on the radar now, in canvas pixels: what a tap on a name would open. */
  get labels(){return labels.map(([o,x,y,w])=>({sym:o.sym,x,y,w}))},
  destroy(){clearInterval(shift);watch.disconnect();view.disconnect();document.removeEventListener('visibilitychange',wake);cancelAnimationFrame(frame)}
 }
}
