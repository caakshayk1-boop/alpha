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
 const fonts={'bricolage-grotesque':'opsz','instrument-sans':'wght'}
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

// 21 Dec 2026: Radar's type is Bricolage Grotesque (display, bundled above) and Inter Tight (text, in the repo), both under
// the SIL Open Font License. The Fontshare download for Clash Display and Satoshi is gone: it was a release-time dependency
// on a third-party CDN, and the files could not be previewed or kept in this public repository.
