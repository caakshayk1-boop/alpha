
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
// Bake the cover and a small type atlas once. The edge sets changing figures in the atlas.
export function pressArt(Resvg,dir){
 const svg=(w,h,c)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${c}</svg>`
 const image=s=>new Resvg(s,{font:{loadSystemFonts:true,defaultFontFamily:'DejaVu Sans'}}).render().pixels
 const inner=name=>readFileSync(join(dir,name+'.svg'),'utf8').replace(/^<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'')
 const cover=image(svg(1200,630,`<rect width="1200" height="630" fill="#f7f3ea"/>
 <g transform="translate(645,30) scale(1.05)">${inner('fold')}</g>
 <path d="M0 472H1200V630H0Z" fill="#0c1210"/>
 <g fill="none" transform="translate(56,50) scale(.85)">${inner('radar')}</g>
 <text x="122" y="96" font-size="51" font-family="DejaVu Sans" letter-spacing="-3" font-weight="bold" fill="#0c1210">Radar</text>
 <path d="M56 146H637" stroke="#8a8d80"/><path d="M823 505V597" stroke="#525952"/>`))
 const palette=[[12,18,16],[247,243,234],[192,246,85],[255,138,124]]
 for(let i=0;i<63;i++)for(const [a,b] of [[0,1],[0,2],[0,3],[1,2]])palette.push(palette[a].map((c,k)=>Math.round(c+(palette[b][k]-c)*i/62)))
 const rgb=Buffer.from(palette.flat()),sheet=Buffer.alloc(1201*630)
 const cache=new Map()
 for(let i=0;i<1200*630;i++){
 const r=cover[i*4],g=cover[i*4+1],b=cover[i*4+2],code=r*65536+g*256+b
 if(!cache.has(code)){
 let best=Infinity,key=0
 for(let j=0;j<256;j++){
 const [x,y,z]=palette[j],delta=(x-r)**2+(y-g)**2+(z-b)**2
 if(delta<best){key=j;best=delta}
 }
 cache.set(code,key)
 }
 sheet[i+1+Math.floor(i/1200)]=cache.get(code)
 }
 const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 &%+-./,|₹:()'
 const masks=[]
 for(const c of chars){
 const pix=image(svg(124,130,`<text x="5" y="103" font-family="DejaVu Sans" font-size="100" font-weight="bold" fill="black">${c==='&'?'&amp;':c}</text>`))
 let left=124,right=0
 for(let i=0;i<pix.length;i+=4)if(pix[i+3]){const x=(i/4)%124;left=Math.min(x,left);right=Math.max(x,right)}
 const w=c===' '?29:right-left+1
 if(w<=0)throw Error('Missing character '+c)
 const gray=Buffer.alloc(w*130)
 if(c!==' ')for(let i=0;i<gray.length;i++)gray[i]=pix[4*(Math.floor(i/w)*124+left+i%w)+3]
 masks.push(Buffer.from([c.codePointAt(0)>>8,c.codePointAt(0)&255,w]),gray)
 }
 writeFileSync(join(dir,'press.bin'),Buffer.concat([rgb,sheet,...masks]))
}
