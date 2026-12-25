
import {writeFile} from 'node:fs/promises'
// A folded ribbon engraved in ink over a single spot colour.
const ink='#0c1210',accent='#c0f655'
const n=x=>Math.round(x*10)/10
let grid='',wire='',grain=''
let seed=1234
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<4500;i++)grain+=`M${n(rand()*200)} ${n(rand()*200)}h.5`
for(let i=0;i<50;i++)grid+=`M${i*14} 0v430`
for(let i=0;i<34;i++)grid+=`M0 ${i*14}h700`
for(let i=0;i<=106;i++){
 const f=i/106
 let d=`M${n(-28+155*f)} ${n(235+162*f)} C${n(165+170*f)} ${n(350-205*f)} ${n(114+192*f)} ${n(-90+363*f)} ${n(292+143*f)} ${n(138+170*f)} S${n(481+117*f)} ${n(-130+390*f)} 700 ${n(19+160*f)}`
 wire+=`<path d="${d}" stroke-width="${n(.82+.78*(Math.sin(f*15)**2))}"/>`
}
const cross=(x,y)=>`<path d="M${x-8} ${y}h16m-8 -8v16" stroke-width="1.25"/>`
const art=`<svg width="700" height="430" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 430"><defs><linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".22" stop-color="white"/></linearGradient><mask id="mask"><path fill="url(#fade)" d="M0 0h700v430H0z"/></mask></defs><g mask="url(#mask)"><circle cx="390" cy="207" r="179" fill="${accent}"/><g fill="none" stroke="${ink}"><path d="${grid}" opacity=".17" stroke-dasharray="1 13" stroke-width="1.6"/>${cross(168,56)}${cross(602,357)}${cross(605,56)}${wire}</g></g></svg>`
const grainSVG=`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><path d="${grain}" stroke="#15200d" fill="none" opacity=".25" stroke-width=".85"/></svg>`
for(const [name,data] of [['fold',art],['grain',grainSVG]])await writeFile(new URL(`./dist/assets/${name}.svg`,import.meta.url),data)
