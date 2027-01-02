// Fingers on the panel (2 Jan 2027): drag a page right from its left edge to go back, or pull a sheet down to put it away. The
// panel tracks the finger one to one, can be caught again in flight, and leaves on speed or distance. Phones only.
export function attachLeaf(panel,{dismiss,under,phone,reduced}){
 let g=null
 const now=()=>performance.now(),put=(d,w)=>{panel.style.transform=g.kind==='page'?`translateX(${d}px)`:`translateY(${d}px)`;panel.style.setProperty('--dim',String(Math.max(0,1-d/w)));if(g.kind==='page')under.style.transform=`translateX(${-24+24*Math.min(1,d/w)}%)`}
 panel.addEventListener('touchstart',e=>{
  g=null
  if(!phone.matches||!panel.open||e.touches.length!==1)return
  const t=e.touches[0],kind=panel.dataset.kind
  if(kind==='page'?t.clientX>26:panel.scrollTop>0&&!e.target.closest('.grab,.modalhead')||e.target.closest('input,textarea,select,canvas'))return
  g={kind,x:t.clientX,y:t.clientY,d:0,at:now(),v:0,on:false}
 },{passive:true})
 panel.addEventListener('touchmove',e=>{
  if(!g)return
  const t=e.touches[0],dx=t.clientX-g.x,dy=t.clientY-g.y,d=g.kind==='page'?dx:dy,across=g.kind==='page'?dy:dx
  if(!g.on){if(Math.abs(across)>Math.abs(d)||d<-4){g=null;return}if(d<7)return;g.on=true;panel.getAnimations().forEach(a=>a.cancel())}
  e.preventDefault()
  const time=now(),next=Math.max(0,d);g.v=.7*((next-g.d)/Math.max(1,time-g.at))+.3*g.v;g.d=next;g.at=time
  put(next,g.kind==='page'?innerWidth:panel.offsetHeight)
 },{passive:false})
 const end=()=>{
  if(!g?.on){g=null;return}
  const {kind,d,v}=g,w=kind==='page'?innerWidth:panel.offsetHeight,go=v>.45||d>w*.38&&v>-.2;g=null
  const to=go?kind==='page'?'translateX(100%)':'translateY(100%)':'none',ms=reduced()?1:go?Math.max(120,Math.min(260,(w-d)/Math.max(.9,v))):260
  const a=panel.animate([{transform:panel.style.transform},{transform:to}],{duration:ms,easing:go?'cubic-bezier(.3,.7,.4,1)':'cubic-bezier(.2,.9,.25,1)',fill:'forwards'})
  const done=()=>{if(go)dismiss(true);else{panel.style.transform='';panel.style.removeProperty('--dim')}a.cancel();under.style.transform=''}
  a.finished.then(done,()=>{})
 }
 panel.addEventListener('touchend',end,{passive:true});panel.addEventListener('touchcancel',end,{passive:true})
}
// A watchlist row follows the finger and shows what letting go will do.
export function attachRows(root,{alert,remove,reduced,haptic}){
 let r=null
 root.addEventListener('touchstart',e=>{const el=e.target.closest('.watchItem');r=el&&e.touches.length===1?{el,x:e.touches[0].clientX,y:e.touches[0].clientY,d:0,on:false,armed:false}:null},{passive:true})
 root.addEventListener('touchmove',e=>{
  if(!r)return
  const dx=e.touches[0].clientX-r.x,dy=e.touches[0].clientY-r.y
  if(!r.on){if(Math.abs(dy)>Math.abs(dx)){r=null;return}if(Math.abs(dx)<10)return;r.on=true;r.el.classList.add('swiping')}
  e.preventDefault()
  r.d=Math.sign(dx)*Math.min(Math.abs(dx),104+Math.max(0,Math.abs(dx)-104)*.25)
  const armed=Math.abs(r.d)>=88;if(armed!==r.armed){r.armed=armed;haptic('light')}
  r.el.dataset.side=dx>0?'alert':'remove';r.el.classList.toggle('armed',armed);r.el.style.setProperty('--x',r.d+'px')
 },{passive:false})
 const end=()=>{
  if(!r?.on){r=null;return}
  const {el,d,armed}=r,sym=el.dataset.symbol;r=null
  el.classList.remove('swiping','armed');el.style.setProperty('--x',armed&&d<0?'-100%':'0px')
  setTimeout(()=>{if(armed)(d>0?alert:remove)(sym);if(el.isConnected){el.style.removeProperty('--x');delete el.dataset.side}},armed&&d<0&&!reduced()?190:0)
 }
 root.addEventListener('touchend',end,{passive:true});root.addEventListener('touchcancel',end,{passive:true})
}
