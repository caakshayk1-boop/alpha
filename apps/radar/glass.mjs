
import {writeFile} from 'node:fs/promises'
// Render layered fluted glass once at build time. No WebGL or per-frame shading on phones.
const {sin,cos,PI,pow,abs,sign}=Math
const round=n=>+n.toFixed(2)
const sq=x=>sign(x)*pow(abs(x),.41)
const grad=(id,colors,angle=0)=>`<linearGradient id="${id}" gradientTransform="rotate(${round(angle)} .5 .5)">${colors.map((c,i)=>`<stop offset="${round(i/(colors.length-1))}" stop-color="#${c}"/>`).join('')}</linearGradient>`
const surface=['b1f4ff','323b90','171835','33378f','7876ff','c5e9ff','4946c4','1e1560','131932','325498','8aabff']
const edge=['e9faff','adc5ff','727fff','2a399b','8583ff','fffaff','a4dcff','515bec','a482ff','f7d2ff','616cff']
let defs='',body=''
for(let i=0;i<53;i++){
 const u=i/52,theta=.12+3.95*u,x=88+320*u,y=199+30*sin(PI*2*u-.9)
 const r=99+11*sin(u*PI*2+.3)
 let path=''
 for(let j=0;j<64;j++){
 const a=PI*2*j/64,p=r*sq(cos(a)),q=r*sq(sin(a))
 path+=(j?'L':'M')+round(x+.49*(p*cos(theta)-q*sin(theta)))+' '+round(y+p*sin(theta)+q*cos(theta))
 }
 const angle=95-46*sin(u*PI*2.2)-15*u
 defs+=grad('s'+i,surface,angle)+grad('e'+i,edge,angle-21)
 body+=`<path d="${path}Z" fill="url(#s${i})" stroke="url(#e${i})" stroke-width="3" stroke-linejoin="round"/>`
}
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1050" height="840" viewBox="0 0 500 400"><defs>${defs}</defs><g transform="rotate(-27 250 200)">${body}</g></svg>`
await writeFile(new URL('./dist/assets/prism.svg',import.meta.url),svg)
