// Preview-only harness: drives the real scope.mjs with synthetic taps and pinches so a headless screenshot can show the result.
import {mountScope} from './scope.mjs'
const q=new URLSearchParams(location.search),log=t=>document.getElementById('log').textContent+=t+'\n'
document.documentElement.dataset.theme=q.get('theme')||'dark'
const opened=[],S=ms=>new Promise(r=>setTimeout(r,ms))
const ed=await (await fetch('/edition.json')).json()
const host=document.createElement('div');document.querySelector('.scopeSlot').append(host)
const v=mountScope(host,{open:s=>{opened.push(s);log('OPEN '+s)},sector:n=>log('MARKETS '+n),price:x=>'₹'+x})
const stars=new Set(q.get('stars')?[...ed.screen.rows].sort((a,b)=>b.mcap_cr-a.mcap_cr).slice(0,+q.get('stars')).map(x=>x.sym):[])
v.update(ed.screen.rows,{still:false,stars})
const cv=host.querySelector('canvas'),card=host.querySelector('.scopePick'),bar=host.querySelector('.scopeBar')
let id=1
const ev=(t,x,y,type='touch',pid=1)=>{const b=cv.getBoundingClientRect();cv.dispatchEvent(new PointerEvent(t,{pointerType:type,pointerId:pid,isPrimary:pid===1,clientX:b.left+x,clientY:b.top+y,bubbles:true,buttons:t==='pointerup'?0:1}))}
const tapPx=(x,y,type='touch')=>{const b=cv.getBoundingClientRect();ev('pointerdown',x,y,type);ev('pointerup',x,y,type);cv.dispatchEvent(new MouseEvent('click',{clientX:b.left+x,clientY:b.top+y,bubbles:true}))}
const at=(fx,fy,type)=>{const b=cv.getBoundingClientRect();tapPx(b.width*fx,b.height*fy,type)}
const state=()=>log(`card ${card.hidden?'hidden':'shown'} | ${card.querySelector('.scopeHead b').textContent} | rows ${card.querySelectorAll('li').length} | bar ${bar.hidden?'hidden':bar.querySelector('b').textContent+' / '+bar.querySelector('small').textContent} | labels ${v.labels.length}: ${v.labels.map(l=>l.sym).join(' ')}`)
async function pinch(cx,cy,from,to,n=8){ev('pointerdown',cx-from,cy,'touch',1);ev('pointerdown',cx+from,cy,'touch',2);for(let i=1;i<=n;i++){const d=from+(to-from)*i/n;ev('pointermove',cx-d,cy,'touch',1);ev('pointermove',cx+d,cy,'touch',2);await S(16)}ev('pointerup',cx-to,cy,'touch',1);ev('pointerup',cx+to,cy,'touch',2)}
const run={
 async label(){const l=v.labels[0];log('labels '+v.labels.map(l=>l.sym).join(' '));tapPx(l.x+l.w/2,l.y);await S(300);state();log('opened '+opened)},
 async labelEdge(){const l=v.labels.at(-1);tapPx(l.x-6,l.y+12);await S(300);log('edge tap opened '+(opened[0]||'none')+' (label '+l.sym+')')},
 async zoom(){at(+q.get('x')||.5,.017);await S(900);state()},
 async zoomlabel(){at(.5,.017);await S(900);state();const l=v.labels[2]||v.labels[0];tapPx(l.x+l.w/2,l.y);await S(200);log('opened '+opened+' (tapped '+l.sym+')')},
 async zoomlist(){at(.5,.017);await S(900);host.querySelector('.sbName').click();await S(300);state()},
 async zoomnext(){at(.5,.017);await S(900);host.querySelector('.sbNext').click();await S(900);state()},
 async zoomnear(){at(.5,.017);await S(900);at(.5,.55);await S(300);state();log([...card.querySelectorAll('li button b')].map(b=>b.textContent).join(' '))},
 async zoomout(){at(.5,.017);await S(900);host.querySelector('.sbOut').click();await S(900);state()},
 async pinch(){const b=cv.getBoundingClientRect();await pinch(b.width*.62,b.height*.55,30,90);await S(400);state();const t=getComputedStyle(cv).touchAction;log('touchAction '+t)},
 async pinchout(){const b=cv.getBoundingClientRect();await pinch(b.width*.5,b.height*.5,30,90);await S(300);await pinch(b.width*.5,b.height*.5,90,20);await S(500);state()},
 async pan(){const b=cv.getBoundingClientRect();at(.5,.017);await S(900);const before=v.labels.map(l=>l.sym).join(' ');ev('pointerdown',200,200);for(let i=1;i<=6;i++){ev('pointermove',200+i*12,200+i*6);await S(16)}ev('pointerup',272,236);cv.dispatchEvent(new MouseEvent('click',{clientX:b.left+272,clientY:b.top+236,bubbles:true}));await S(500);state();log('click after drag opened '+opened.length+' | card '+(card.hidden?'hidden':'shown'))},
 async near(){at(+q.get('x')||.35,+q.get('y')||.62);await S(300);state()},
 async mouse(){const l=v.labels[0];tapPx(l.x+l.w/2,l.y,'mouse');await S(200);log('mouse label opened '+opened)},
 async mine(){const b=host.querySelector('.scopeMine');log('button '+b.textContent+' hidden '+b.hidden);if(q.get('click')!=='0')b.click();await S(500);state();log('button now '+b.textContent)},
 async week(){at(+q.get('x')||.5,.017);await S(900);host.querySelector('[data-p="'+(q.get('p')||'1W')+'"]').click();await S(900);state()},
 async weeklist(){at(+q.get('x')||.5,.017);await S(900);host.querySelector('[data-p="'+(q.get('p')||'1W')+'"]').click();await S(900);host.querySelector('.sbName').click();await S(300);state();log([...card.querySelectorAll('li button')].slice(0,5).map(b=>b.textContent).join(' | '))},
 async idle(){state()}
}
await S(1700);await (run[q.get('s')]||run.idle)();log('done')
