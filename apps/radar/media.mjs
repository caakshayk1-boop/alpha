import './engrave.mjs'
import {pressArt} from './press-art.mjs'
// Bundle the same variable typefaces used by Alpha and rasterise the app mark for installable icons.
import {execFileSync} from 'node:child_process'
import {mkdtempSync,copyFileSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
const output=join(dirname(fileURLToPath(import.meta.url)),'dist/assets')
const temp=mkdtempSync(join(tmpdir(),'radar-media-'))
try{
 const fonts={'bricolage-grotesque':'standard','instrument-sans':'wght'}
 execFileSync('npm',['install','--ignore-scripts','--no-audit','--no-fund','--no-save','--prefix',temp,'@resvg/resvg-js@2.6.2',...Object.keys(fonts).map(f=>'@fontsource-variable/'+f+'@5.3.0')],{stdio:'inherit',cwd:temp,timeout:90000})
 const {Resvg}=createRequire(join(temp,'package.json'))('@resvg/resvg-js')
 pressArt(Resvg,output)
 for(const [f,axis] of Object.entries(fonts)){
 const base=join(temp,'node_modules','@fontsource-variable',f)
 copyFileSync(join(base,'files',f+'-latin-'+axis+'-normal.woff2'),join(output,f+'.woff2'))
 copyFileSync(join(base,'LICENSE'),join(output,f+'-license.txt'))
 }
 for(const w of [192,512]){
 const logo=new Resvg(readFileSync(join(output,'radar.svg')),{fitTo:{mode:'width',value:w}})
 writeFileSync(join(output,'icon-'+w+'.png'),logo.render().asPng())
 }
 const art=readFileSync(join(output,'radar.svg'),'utf8').replace('<svg ','<svg x="80" y="80" width="352" height="352" ')
 const badge=new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#0c1210"/>'+art+'</svg>')
 writeFileSync(join(output,'maskable.png'),badge.render().asPng())
 console.log('Radar fonts and installation icons built')
}finally{rmSync(temp,{recursive:true,force:true})}

// The two variable webfonts come from Fontshare, else from Radar's own live copy (21 Dec 2026: a Fontshare
// outage used to crash this step before the edition data was written, so tests and the deploy failed).
// If neither answers, the build goes on and the page uses the fonts' listed fallbacks.
async function webfont(file,urls){
 for(const url of urls){
  try{
   const r=await fetch(url,{signal:AbortSignal.timeout(18000)})
   const data=Buffer.from(await r.arrayBuffer())
   if(!r.ok||data.subarray(0,4).toString()!=='wOF2')throw Error('HTTP '+r.status+', not a WOFF2 file')
   writeFileSync(join(output,file+'.woff2'),data)
   return
  }catch(err){console.warn('Radar font '+file+': '+new URL(url).host+' failed ('+err.message+')')}
 }
 console.warn('Radar font '+file+': no source answered; the page uses the fallback font')
}
await webfont('clash',['https://cdn.fontshare.com/wf/DK2FOA46SRWJ5HXWWU5TK4N4CMHYD236/FPEAXZZSH5L2K5MTJFRIWD2MC32IJMN3/THOOS4VOCKT7H2XEB27NQDYM2NYS4AAR.woff2','https://radar.askakshay.com/assets/clash.woff2'])
await webfont('satoshi',['https://cdn.fontshare.com/wf/NWBQYJIM7GCZ5XWD7D26ARB3VDY55ZRT/K63EV2KZIGKLE7RANQ2U42S6SVHU5RJ7/X6XYTKIVDUW7GZTZPZNN4EUM5KH54KHF.woff2','https://radar.askakshay.com/assets/satoshi.woff2'])
