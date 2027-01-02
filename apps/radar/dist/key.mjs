// The colour key under Radar's session bar (2 Jan 2027): the same words, order and colours as the other three askakshay
// sites (sites/packages/ui/src/components/ColourKey.tsx). Added once the app has drawn its session bar, and again if it redraws.
const KEY=[['gain','Gain'],['loss','Loss'],['flat','Flat or closed'],['open','Open'],['wait','Needs a look'],['paper','Paper or test']]
const html=`<p class="aa-key" aria-label="Colour key"><span class="aa-key-t">Colour key</span>${KEY.map(([k,l])=>`<span><i data-k="${k}" aria-hidden="true"></i>${l}</span>`).join('')}</p>`
function place(){
 const bar=document.querySelector('.sessionbar')
 if(!bar||bar.nextElementSibling?.classList.contains('aa-key-wrap'))return
 const w=document.createElement('div');w.className='wrap aa-key-wrap';w.innerHTML=html;bar.after(w)
}
place()
new MutationObserver(place).observe(document.getElementById('app')||document.body,{childList:true,subtree:true})

// Motion and effects (2 Jan 2027, the full revamp), the same set as the other three sites (sites/packages/ui/src/pro/effects.mjs).
// Decoration only, kept out of the CSS budget because it loads after the page. Nothing runs with reduced motion on, and the
// live pulse only shows on the dot Radar itself marks live, so it stops at the NSE close. On a phone, Today leads with its
// answer (the breadth sentence) and the rose and fell bar, then the Nifty and the wheel.
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const css=`@keyframes fx-pulse{0%{box-shadow:0 0 0 0 rgba(61,220,151,.55)}70%{box-shadow:0 0 0 9px rgba(61,220,151,0)}100%{box-shadow:0 0 0 0 rgba(61,220,151,0)}}
html:root .pro-dot.active.live{background:var(--up);animation:fx-pulse 1.8s ease-out infinite}
html:root .dock{background:rgba(18,19,22,.8);-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5)}
html[data-theme=light]:root .dock{background:rgba(255,255,255,.82)}
html:root :is(.card,.stockrow,button,.dock a){transition:transform .18s cubic-bezier(.16,1,.3,1)}
html:root :is(.card,.stockrow,button,.dock a):active{transform:scale(.97)}
@keyframes fx-rise{from{opacity:0;transform:translateY(18px) scale(.98)}}
html:root .fx-in{animation:fx-rise .55s cubic-bezier(.16,1,.3,1) both;animation-delay:calc(var(--fx-i,0)*55ms)}
@media (hover:hover) and (pointer:fine){html:root .card:hover{border-color:rgba(184,239,67,.35)}}
@media (max-width:900px){html:root .scopeCard .say{order:-3;margin:0 0 2px;font:700 clamp(19px,5.4vw,23px)/1.25 var(--title);letter-spacing:-.02em;color:var(--text)}html:root .scopeCard .count{order:-2}html:root .scopeCard .indexTile{order:-1}}
@media (prefers-reduced-motion:reduce){html:root *{animation:none!important;transition:none!important}}`
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st)
const seen=new WeakSet()
const io='IntersectionObserver' in window?new IntersectionObserver(list=>{for(const e of list)if(e.isIntersecting){io.unobserve(e.target);draw(e.target)}},{rootMargin:'0px 0px -8% 0px'}):null
function draw(el){
 const cs=getComputedStyle(el);if(cs.stroke==='none'||cs.strokeDasharray!=='none')return
 let L=0;try{L=Math.ceil(el.getTotalLength())}catch{return}
 if(L<60||parseFloat(cs.strokeWidth)>6)return
 el.animate([{strokeDasharray:`${L} ${L}`,strokeDashoffset:L},{strokeDasharray:`${L} ${L}`,strokeDashoffset:0}],{duration:900,easing:'cubic-bezier(0.16,1,0.3,1)'})
}
let lastView=null
function fx(){
 if(still())return
 if(io)for(const el of document.querySelectorAll('#app svg :is(path,polyline)'))if(!seen.has(el)){seen.add(el);io.observe(el)}
 const view=location.pathname+location.hash+'|'+(document.querySelector('#app main > *')?.className||'')
 if(view===lastView)return
 lastView=view
 let i=0
 for(const el of document.querySelectorAll('#app main > * > *')){if(el.getBoundingClientRect().top>innerHeight)continue;el.classList.remove('fx-in');void el.offsetWidth;el.style.setProperty('--fx-i',String(Math.min(i++,9)));el.classList.add('fx-in')}
}
let q=false
new MutationObserver(()=>{if(q)return;q=true;requestAnimationFrame(()=>{q=false;fx()})}).observe(document.getElementById('app')||document.body,{childList:true,subtree:true})
fx()
