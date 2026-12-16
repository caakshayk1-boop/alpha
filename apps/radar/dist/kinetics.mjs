
// All animation is presentation only. Content and focus move synchronously.
export function motionBridge(panel,setting){
 let origin,drawer,indicator,priorTab
 const played=new Set()
 const calm=()=>setting()==='calm'
 const off=()=>setting()==='off'||!Element.prototype.animate
 const glide='cubic-bezier(.2,.78,.18,1)'
 const travel='cubic-bezier(.17,.84,.24,1.065)'
 const local=(e,s)=>e?.querySelector(s)
 const rect=el=>el?.getBoundingClientRect()
 document.addEventListener('click',event=>{
 const target=event.target.closest('[data-act]')
 const key=target?.dataset.act
 if(!key||off()){origin=null;return}
 const [type]=key.split(':')
 const anchor=local(target,type==='stock'?'.sym b, b':type==='quant'?'b':type==='book'?'h3':'.sym b')
 origin=anchor?{key,box:rect(anchor),at:performance.now()}:null
 },true)
 function draw(root){
 const line=local(root,'.spark polyline,.plot polyline')
 if(!line||off())return
 const length=line.getTotalLength()
 line.animate([{strokeDasharray:length,strokeDashoffset:length},{strokeDasharray:length,strokeDashoffset:0}],{duration:calm()?490:800,easing:glide})
 local(root,'.spark polygon')?.animate([{opacity:0},{opacity:.1}],{duration:450,easing:'ease-out'})
 }
 function tiles(box){
 if(!box||off())return
 const items=[...box.querySelectorAll('button')].slice(0,calm()?12:30)
 for(const [i,el] of items.entries()){
 el.animate([{opacity:.96,transform:calm()?'translateY(3px)':'translateY(9px) scale(.968)'},{opacity:1,transform:'none'}],{duration:calm()?175:260,delay:calm()?i*9:Math.min(i,14)*30,fill:'backwards',easing:glide})
 }
 }
 function panelIn(k,v,fresh,forward){
 if(off())return
 const body=local(panel,'.inside'),source=origin
 origin=null
 drawer?.cancel()
 const anchor=local(body,k==='stock'?'.hd .sym b':k==='quant'?'.researchQ h2':k==='book'?'.big':'.storytitle')
 const from=source?.box,to=rect(anchor)
 const shared=source?.key===k+':'+v&&from?.width&&to?.width&&performance.now()-source.at<500&&['stock','quant'].includes(k)
 const ms=calm()?245:415
 if(shared){
 const dx=from.left-to.left,dy=from.top-to.top,scale=Math.min(1.5,Math.max(.45,from.height/to.height))
 const clip=anchor.style.display
 anchor.style.display='inline-block'
 // Move the actual label from the source rect. The overlay belongs to the top-layer dialog.
 const flying=anchor.cloneNode(true)
 flying.textContent=k==='stock'?v:anchor.firstChild.textContent.trim()
 flying.setAttribute('aria-hidden','true')
 const css=getComputedStyle(anchor)
 Object.assign(flying.style,{position:'fixed',zIndex:'9',left:to.left+'px',top:to.top+'px',margin:0,font:css.font,letterSpacing:css.letterSpacing,lineHeight:css.lineHeight,color:css.color,transformOrigin:'0 0',pointerEvents:'none',whiteSpace:'nowrap'})
 panel.append(flying)
 const flight=flying.animate([{transform:`translate3d(${dx}px,${dy}px,0) scale(${scale})`,opacity:.9},{transform:'none',opacity:1}],{duration:ms,easing:calm()?glide:travel})
 anchor.animate([{opacity:0},{opacity:0,offset:.75},{opacity:1}],{duration:ms,easing:'linear'})
 flight.finished.catch(()=>{}).finally(()=>{flying.remove();anchor.style.display=clip})
 flying.classList.add('flight')
 }
 const sheet=shared||!fresh?body:panel
 const dist=calm()?10:fresh?60:24
 drawer=sheet.animate([{opacity:1,transform:`translate3d(${forward||fresh?dist:-dist}px,0,0)`},{opacity:1,transform:'translate3d(0,0,0)'}],{duration:ms,easing:calm()?glide:travel})
 if(k==='book'||k==='brief'||k==='instrument')draw(body)
 if(k==='heat')tiles(local(body,'.mosaic'))
 }
 function reveal(el){
 const key=el.dataset.intro
 if(played.has(key)||off())return
 played.add(key)
 if(el.classList.contains('deptCard'))draw(el)
 else if(key==='wall')tiles(el)
 else el.animate([{opacity:.94,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:calm()?195:350,easing:glide})
 }
 const observer='IntersectionObserver'in window?new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);reveal(e.target)}
 },{rootMargin:'0px 0px -5%'}):null
 function mount(){
 observer?.disconnect()
 if(off())return
 for(const el of document.querySelectorAll('main .deptCard,main .wall .mosaic,main .publisher,main .editions')){
 const key=el.dataset.act||(el.classList.contains('mosaic')?'wall':el.className)
 el.dataset.intro=key
 if(!played.has(key))observer?observer.observe(el):reveal(el)
 }
 }
 function beforeNav(){
 priorTab=rect([...document.querySelectorAll('nav [aria-current],.dock [aria-current]')].find(x=>x.offsetWidth))
 }
 function slide(forward){
 if(off())return
 const dest=rect([...document.querySelectorAll('nav [aria-current],.dock [aria-current]')].find(x=>x.offsetWidth))
 if(priorTab&&dest){
 indicator?.remove()
 const bar=document.createElement('div')
 indicator=bar;bar.className='tabTrail'
 Object.assign(bar.style,{width:dest.width+'px',top:(innerWidth<=760?dest.top:dest.bottom-2)+'px',left:dest.left+'px'})
 document.body.append(bar)
 bar.animate([{transform:`translateX(${priorTab.left-dest.left}px) scaleX(${priorTab.width/dest.width})`},{transform:'none'}],{duration:calm()?230:370,easing:glide}).finished.catch(()=>{}).finally(()=>bar.remove())
 }
 document.querySelector('main')?.animate([{transform:`translateX(${(forward?1:-1)*(calm()?7:22)}px)`},{transform:'none'}],{duration:calm()?195:325,easing:glide})
 }
 function clear(){
 drawer?.cancel()
 panel.querySelectorAll('.flight').forEach(e=>e.remove())
 }
 return {mount,draw,panelIn,beforeNav,slide,clear}
}
