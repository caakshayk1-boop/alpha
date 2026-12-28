// Preview-only harness: drives the real scope.mjs with synthetic taps so a headless screenshot can show the result.
import {mountScope} from './scope.mjs'
const q=new URLSearchParams(location.search),log=t=>document.getElementById('log').textContent+=t+'\n'
document.documentElement.dataset.theme=q.get('theme')||'dark'
const opened=[],S=ms=>new Promise(r=>setTimeout(r,ms))
const ed=await (await fetch('/edition.json')).json()
const host=document.createElement('div');document.querySelector('.scopeSlot').append(host)
const v=mountScope(host,{open:s=>{opened.push(s);log('OPEN '+s)},sector:n=>log('MARKETS '+n),price:x=>'₹'+x})
v.update(ed.screen.rows,{still:false})
const cv=host.querySelector('canvas'),card=host.querySelector('.scopePick')
const at=(fx,fy,type='touch')=>{const b=cv.getBoundingClientRect(),x=b.left+b.width*fx,y=b.top+b.height*fy
 cv.dispatchEvent(new PointerEvent('pointerdown',{pointerType:type,clientX:x,clientY:y,bubbles:true}))
 cv.dispatchEvent(new MouseEvent('click',{clientX:x,clientY:y,bubbles:true}))}
const state=()=>log(`card ${card.hidden?'hidden':'shown'} | ${card.querySelector('.scopeHead b').textContent} | ${card.querySelector('.scopeHead small').textContent} | rows ${card.querySelectorAll('li').length} | ${card.classList.contains('low')?'bottom':'top'} | hint ${host.querySelector('.scopeHint').hidden?'hidden':'shown'}`)
const run={
 async near(){at(+q.get('x')||.35,+q.get('y')||.62);await S(300);state();log([...card.querySelectorAll('li button')].map(b=>b.textContent).join('\n'))},
 async open(){at(.35,.62);await S(300);card.querySelector('li button').click();state();log('opened '+opened)},
 async sector(){at(+q.get('x')||.5,.017);await S(300);state()},
 async close(){at(.35,.62);await S(300);card.querySelector('.scopeX').click();await S(200);state()},
 async empty(){at(.02,.98);await S(300);state();log('opened '+opened.length)},
 async mouse(){at(.5,.008,'mouse');await S(300);state();at(.35,.62,'mouse');await S(200);log('mouse click opened '+opened)},
 async idle(){state()}
}
await S(1700);await (run[q.get('s')]||run.idle)();log('done')
