import {cp,readdir,readFile,writeFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url), src=new URL('src/',root), dist=new URL('dist/',root);
await rm(dist,{recursive:true,force:true}); await cp(src,dist,{recursive:true});
for(const p of ['launch.js','launch.css','pricing.js','assets/strength.jpg','assets/recovery.jpg']) await rm(new URL(p,dist),{force:true});
async function walk(dir,prefix=''){let out=[];for(const e of await readdir(dir,{withFileTypes:true}))out.push(...(e.isDirectory()?await walk(new URL(e.name+'/',dir),prefix+e.name+'/'):[prefix+e.name]));return out.sort()}
const files=(await walk(dist)).filter(p=>p!=='sw.js'&&!p.startsWith('_')); const h=createHash('sha256');for(const p of files)h.update(await readFile(new URL(p,dist)));
const version='tempo-'+h.digest('hex').slice(0,12);let sw=await readFile(new URL('sw.js',src),'utf8');await writeFile(new URL('sw.js',dist),sw.replace('__VERSION__',version).replace('__SHELL__',JSON.stringify(['/',...files.map(p=>'/'+p)])));console.log('Built '+version);
