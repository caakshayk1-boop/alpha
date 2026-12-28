// The scope: every priced company as one point on a radar. Loaded after the page has painted; the lists below it carry the same
// figures for anyone who cannot use it. Angle is the sector, distance is the one-day move (the bright ring is no change, outside
// it is up, inside it is down), size is market value. The beam is the clock: a fast turn while the market is open, a slow dim one
// when it is shut. A point flashes only when a new trade for that company arrives.
const TAU=Math.PI*2,TOP=-Math.PI/2,ZERO=.56,CORE=.1,EDGE=12
const SHORT={'Financial Services':'Financials','Consumer Cyclical':'Cyclical','Consumer Defensive':'Defensive','Communication Services':'Telecom & media','Basic Materials':'Materials','Real Estate':'Property'}
const UP=[[24,124,108],[62,230,168],[214,255,112]],DOWN=[[150,58,122],[255,92,134],[255,186,150]],FLAT=[134,170,178]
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
   out.push({sym:x.sym,name:x.name,sector:z.name,cap:x.mcap_cr||0,size:Math.sqrt((x.mcap_cr||0)/big),angle:z.from+pad+span*((i*.61803398875+.5)%1),pct:x.r1d,price:x.price})
  })
 }
 return {zones,blips:out}
}
const signed=p=>(p>0?'+':p<0?'−':'')+Math.abs(p).toFixed(2)+'%'

/** The companies under a fingertip, nearest first. Dots are 1 to 8 px across, so a tap needs a list, not a guess. */
export function nearby(points,x,y,reach=26,most=6){
 return points.map(p=>[Math.max(0,Math.hypot(p.x-x,p.y-y)-p.r),p.o]).filter(([d])=>d<=reach).sort((a,b)=>a[0]-b[0]).slice(0,most).map(([,o])=>o)
}

export function mountScope(host,{open,sector,price=v=>'₹'+v,paused=false,onPause=()=>{}}={}){
 host.className='scope'
 host.innerHTML='<canvas role="img"></canvas><button class="scopeTip" hidden></button><button class="scopePause"></button><p class="scopeHint">Tap a dot or sector</p><div class="scopePick" hidden><div class="scopeHead"><span><b></b><small></small></span><button class="scopeX" aria-label="Close">✕</button></div><ol></ol><button class="scopeMore" hidden></button></div>'
 const canvas=host.querySelector('canvas'),tip=host.querySelector('.scopeTip'),pause=host.querySelector('.scopePause'),card=host.querySelector('.scopePick'),list=card.querySelector('ol'),more=card.querySelector('.scopeMore')
 let pick=null,kind=matchMedia('(pointer:coarse)').matches?'touch':'mouse'
 const c=canvas.getContext('2d'),base=document.createElement('canvas'),b=base.getContext('2d')
 let S=0,H=0,R=0,cx=0,cy=0,dpr=1,zones=[],blips=[],by=new Map(),live=false,still=false,stars=new Set()
 let hover=null,zone=null,seen=true,frame=0,last=0,beam=0,reveal=0,labels=[]
 const xy=(a,d)=>[cx+Math.cos(a+TOP)*d*R,cy+Math.sin(a+TOP)*d*R]
 const text=()=>{pause.textContent=paused?'Resume sweep':'Pause sweep';pause.hidden=still}
 function ground(){
  base.width=canvas.width;base.height=canvas.height;b.setTransform(dpr,0,0,dpr,0,0);b.clearRect(0,0,S,H)
  const g=b.createRadialGradient(cx,cy,0,cx,cy,R)
  g.addColorStop(0,'#0a2a33');g.addColorStop(ZERO,'#0b3039');g.addColorStop(1,'#071d24')
  b.fillStyle=g;b.beginPath();b.arc(cx,cy,R,0,TAU);b.fill()
  b.textAlign='center';b.textBaseline='middle'
  for(const z of zones){
   b.strokeStyle='#ffffff12';b.lineWidth=1;b.beginPath();b.moveTo(...xy(z.from,CORE));b.lineTo(...xy(z.from,1));b.stroke()
   const mid=(z.from+z.to)/2,on=zone===z.name,low=Math.sin(mid+TOP)>.05,room=(z.to-z.from)*R
   if(on){b.fillStyle='#5cc8ff1c';b.beginPath();b.arc(cx,cy,R,z.from+TOP,z.to+TOP);b.arc(cx,cy,R*CORE,z.to+TOP,z.from+TOP,true);b.fill()}
   b.font=`600 ${S<460?10.5:12}px "Inter Tight",Arial,sans-serif`
   let label=SHORT[z.name]||z.name
   if(b.measureText(label).width>room-4)label=label.split(/[ &]/)[0]
   if(b.measureText(label).width>room+8)continue
   b.save();b.translate(...xy(mid,1+(S<460?10:14)/R));b.rotate(mid+(low?Math.PI:0))
   b.fillStyle=on?'#effaf8':'#a9c4c9';b.fillText(label,0,0);b.restore()
  }
  for(const p of [10,5,2,-2,-5,-10]){
   b.strokeStyle='#ffffff14';b.lineWidth=1;b.beginPath();b.arc(cx,cy,distance(p)*R,0,TAU);b.stroke()
  }
  b.strokeStyle='#effaf87a';b.lineWidth=1.25;b.beginPath();b.arc(cx,cy,ZERO*R,0,TAU);b.stroke()
  b.strokeStyle='#ffffff30';b.lineWidth=1;b.beginPath();b.arc(cx,cy,R,0,TAU);b.stroke()
  for(let i=0;i<72;i++){const a=i*TAU/72;b.strokeStyle=i%6?'#ffffff26':'#ffffff55';b.beginPath();b.moveTo(...xy(a,1));b.lineTo(...xy(a,1-(i%6?5:9)/R));b.stroke()}
 }
 function scale(){
  c.font=`600 ${S<460?9.5:10.5}px "Inter Tight",Arial,sans-serif`;c.textAlign='center';c.textBaseline='middle'
  for(const p of [10,5,2,0,-5]){
   const [x,y]=xy(0,distance(p)),t=p?(p>0?'+':'−')+Math.abs(p)+'%':'0%',w=c.measureText(t).width+8
   c.fillStyle='#082229d9';c.beginPath();c.roundRect(x-w/2,y-7,w,14,7);c.fill();c.fillStyle=p?'#a9c4c9':'#effaf8';c.fillText(t,x,y+.5)
  }
 }
 // Direct labels: the widest moves among the 120 largest companies, never one on top of another.
 function choose(){
  const large=[...blips].sort((a,b)=>b.cap-a.cap).slice(0,120).sort((a,b)=>b.pct-a.pct),n=S<460?2:4
  const want=[...large.slice(0,n),...large.slice(-n),...blips.filter(o=>stars.has(o.sym)).slice(0,4)]
  const boxes=[[cx-24,cy-R,cx+24,cy-R*(distance(-5)-.05)]];labels=[]
  c.font='650 11px "Inter Tight",Arial,sans-serif'
  for(const o of new Set(want)){
   const [x,y]=xy(o.angle,distance(o.pct)),w=c.measureText(o.sym).width,r=dot(o)+5
   for(const side of x>cx?[-1,1]:[1,-1]){
    const x0=side>0?x+r:x-r-w,box=[x0-3,y-8,x0+w+3,y+8]
    if(box[0]<4||box[2]>S-4||boxes.some(z=>box[0]<z[2]&&box[2]>z[0]&&box[1]<z[3]&&box[3]>z[1]))continue
    boxes.push(box);labels.push([o,x0,y]);break
   }
  }
 }
 const dot=o=>(1.35+o.size*7)*clamp(S/560,.72,1.15)
 function draw(now){
  const dt=Math.min(80,now-last);last=now
  const turning=!still&&!paused
  if(reveal<1)reveal=still?1:Math.min(1,reveal+dt/1500)
  else if(turning)beam=(beam+TAU*dt/(live?6000:22000))%TAU
  const angle=reveal<1?reveal*TAU:beam,power=reveal<1?1:live?.95:.5
  let moving=reveal<1
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,S,H);c.drawImage(base,0,0,S,H)
  if(!still&&c.createConicGradient){
   const g=c.createConicGradient(angle+TOP-TAU*.16,cx,cy),a=Math.round(power*88).toString(16).padStart(2,'0')
   g.addColorStop(0,'#5cc8ff00');g.addColorStop(.16,'#5cc8ff'+a);g.addColorStop(.1601,'#5cc8ff00');g.addColorStop(1,'#5cc8ff00')
   c.fillStyle=g;c.beginPath();c.arc(cx,cy,R,0,TAU);c.fill()
   c.strokeStyle='#bfeaff'+Math.round(power*230).toString(16).padStart(2,'0');c.lineWidth=1.5;c.beginPath();c.moveTo(cx,cy);c.lineTo(...xy(angle,1));c.stroke()
  }
  for(const o of blips){
   if(reveal<1&&o.angle>angle)continue
   const goal=distance(o.pct)
   if(o.at==null||still)o.at=goal
   else if(Math.abs(goal-o.at)>.0004){o.at+=(goal-o.at)*Math.min(1,dt/90);moving=true}
   const behind=((angle-o.angle)%TAU+TAU)%TAU,lit=still?.35:Math.exp(-behind/.75)*power,dim=zone&&zone!==o.sector
   const [x,y]=xy(o.angle,o.at),r=dot(o),rgb=tint(o.pct).join(',')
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
  if(reveal>=1&&!hover&&!pick){c.font='650 11px "Inter Tight",Arial,sans-serif';c.textAlign='left';c.textBaseline='middle';c.lineWidth=3;c.lineJoin='round'
   for(const [o,x,y] of labels){if(zone&&zone!==o.sector)continue;c.strokeStyle='#07222ae0';c.strokeText(o.sym,x,y);c.fillStyle='#effaf8';c.fillText(o.sym,x,y)}}
  scale()
  if(pick?.near)pick.rows.forEach((o,i)=>{const [x,y]=xy(o.angle,o.at??distance(o.pct));c.strokeStyle=i?'#effaf8a0':'#effaf8';c.lineWidth=i?1.2:2;c.beginPath();c.arc(x,y,dot(o)+(i?3:5),0,TAU);c.stroke()})
  if(hover){
   const [x,y]=xy(hover.angle,hover.at??distance(hover.pct));c.strokeStyle='#effaf8';c.lineWidth=1.5
   c.beginPath();c.arc(x,y,dot(hover)+5,0,TAU);c.stroke();c.setLineDash([2,4]);c.beginPath();c.moveTo(cx,cy);c.lineTo(x,y);c.stroke();c.setLineDash([])
  }
  return moving||turning
 }
 function loop(now){
  frame=0
  if(!seen||document.hidden||!host.isConnected||!S)return
  // Thirty frames a second is enough for a slow beam; pings and the first sweep run at full rate.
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
  const [x,y]=xy(o.angle,distance(o.pct))
  tip.innerHTML='<b></b><small></small><span></span><em></em>'
  const [a,n,p,e]=tip.children;a.textContent=o.sym;n.textContent=o.name;p.textContent=price(o.price);e.textContent=signed(o.pct);e.className=o.pct>0?'pos':o.pct<0?'neg':''
  tip.dataset.sym=o.sym;tip.setAttribute('aria-label','Open '+o.sym+', '+price(o.price)+', '+signed(o.pct));tip.hidden=false
  const w=tip.offsetWidth,h=tip.offsetHeight
  tip.style.transform=`translate(${clamp(x-w/2,4,S-w-4)}px,${y>h+24?y-h-14:y+16}px)`
  wake()
 }
 function find(e){
  const box=canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top,touch=kind!=='mouse'
  let best=null,near=touch?30:16
  for(const o of blips){const [a,d]=xy(o.angle,distance(o.pct)),q=Math.hypot(a-x,d-y)-dot(o);if(q<near){near=q;best=o}}
  const d=Math.hypot(x-cx,y-cy)/R,t=((Math.atan2(y-cy,x-cx)-TOP)%TAU+TAU)%TAU
  // A finger reads the sector names from just outside the ring to the edge of the box; a mouse keeps the thin band.
  const rim=(touch?d>1+2/R:d>.985)&&d<(touch?1.4:1.16)?zones.find(z=>t>=z.from&&t<z.to)?.name||null:null
  return {best,rim,x,y}
 }
 const focus=name=>{if(zone!==name){zone=name;ground();wake()}}
 const move=o=>`<em class="${o.pct>0?'pos':o.pct<0?'neg':''}">${signed(o.pct)}</em>`
 function rowHTML(o){
  const li=document.createElement('li'),bt=document.createElement('button')
  bt.dataset.sym=o.sym;bt.innerHTML='<b></b><span class="m"></span><small></small><span class="p"></span>'
  bt.children[0].textContent=o.sym;bt.children[2].textContent=(o.name||'')+(pick.near?' · '+(SHORT[o.sector]||o.sector):'')
  li.append(bt);return li
 }
 function fill(){
  for(const bt of list.querySelectorAll('button')){const o=by.get(bt.dataset.sym);if(!o)continue;bt.children[1].innerHTML=move(o);bt.children[3].textContent=price(o.price)
   bt.setAttribute('aria-label',`Open ${o.sym}, ${o.name||''}, ${price(o.price)}, ${signed(o.pct)}`)}
  if(!pick.near){const rows=blips.filter(o=>o.sector===pick.name),up=rows.filter(o=>o.pct>.05).length,dn=rows.filter(o=>o.pct<-.05).length
   card.querySelector('.scopeHead small').textContent=`${rows.length} companies · ${up} up · ${dn} down`}
 }
 // One card for both ways in: the companies nearest a tap, or a whole sector by move. It sits on the half away from the tap.
 function present(next,y){
  pick=next;show(null)
  if(!next){card.hidden=true;hint();return wake()}
  card.querySelector('.scopeHead b').textContent=next.near?(next.rows.length>1?next.rows.length+' companies here':'Company here'):next.name
  card.querySelector('.scopeHead small').textContent=next.near?'Tap one to open it':''
  list.replaceChildren(...next.rows.map(rowHTML))
  more.hidden=next.near||!sector;more.textContent='See '+(SHORT[next.name]||next.name)+' in Markets'
  fill();card.classList.toggle('low',y<H/2);card.classList.toggle('all',!next.near);card.hidden=false;list.scrollTop=0;hint();wake()
 }
 const sectorPick=(name,y)=>{focus(name);present({name,rows:blips.filter(o=>o.sector===name).sort((a,b)=>b.pct-a.pct)},y)}
 const close=()=>{if(pick){focus(null);present(null)}}
 const hint=()=>{host.querySelector('.scopeHint').hidden=kind==='mouse'||!!pick||still}
 canvas.addEventListener('pointerdown',e=>{kind=e.pointerType||'mouse';hint()})
 canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;kind='mouse';const {best,rim}=find(e);if(!pick)focus(rim);canvas.style.cursor=best||rim?'pointer':'';if(best!==hover&&!pick)show(best)})
 host.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!pick){focus(null);show(null)}})
 canvas.addEventListener('click',e=>{
  const {best,rim,x,y}=find(e)
  if(rim)return pick&&!pick.near&&pick.name===rim?close():sectorPick(rim,y)
  if(kind==='mouse')return best?open?.(best.sym):close()
  const rows=nearby(blips.map(o=>{const [a,b]=xy(o.angle,o.at??distance(o.pct));return {x:a,y:b,r:dot(o),o}}),x,y)
  if(!rows.length)return close()
  focus(null);present({near:true,rows},y)
 })
 list.addEventListener('click',e=>{const bt=e.target.closest('button');if(bt)open?.(bt.dataset.sym)})
 card.querySelector('.scopeX').addEventListener('click',close)
 more.addEventListener('click',()=>sector?.(pick.name))
 host.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
 tip.addEventListener('click',()=>open?.(tip.dataset.sym))
 pause.addEventListener('click',()=>{paused=!paused;onPause(paused);text();wake()})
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
   if(pick){pick.rows=pick.rows.map(o=>by.get(o.sym)).filter(Boolean);if(pick.rows.length)fill();else close()}
   if(!S)size();else{if(fresh)ground();choose();if(hover)show(by.get(hover.sym)||null);wake()}
  },
  destroy(){watch.disconnect();view.disconnect();document.removeEventListener('visibilitychange',wake);cancelAnimationFrame(frame)}
 }
}
