import {build,transform} from 'esbuild';import fs from 'node:fs/promises';import path from 'node:path';
const root=path.resolve('apps/apexpro'),pub=root+'/public';
const cssSource=root+'/src/app.css';try{await fs.access(cssSource);}catch{await fs.copyFile(pub+'/app.css',cssSource);}await fs.writeFile(pub+'/app.css','/* Hallmark custom: ApexPro Research Edition; source in src/app.css. */\n'+(await transform((await fs.readFile(cssSource,'utf8'))+'\n'+(await fs.readFile(root+'/src/canvas.css','utf8'))+'\n'+(await fs.readFile(root+'/src/modern.css','utf8')),{loader:'css',minify:true})).code);
for(const file of await fs.readdir(pub))if(file.endsWith('.js')&&file!=='sw.js')await fs.unlink(pub+'/'+file);
await build({entryPoints:['app.js','reel.js','share-card.js'].map(f=>root+'/src/'+f),outdir:pub,bundle:true,splitting:true,minify:true,format:'esm',target:['es2022'],external:['./vendor/*'],legalComments:'eof',chunkNames:'shared-[hash]'});
const sw=await fs.readFile(pub+'/sw.js','utf8'),files=['/','/index.html','/tokens.css','/app.css','/app.js','/reel.js','/share-card.js','/vendor/motion.js','/vendor/gsap.min.js','/fonts/inter-var.woff2','/fonts/fraunces.woff2','/fonts/fraunces-ext.woff2','/icons.svg','/icon.svg','/icon-192.png','/icon-512.png','/mono.woff2','/manifest.webmanifest'];files.push(...(await fs.readdir(pub)).filter(f=>f.startsWith('shared-')&&f.endsWith('.js')).map(f=>'/'+f));await fs.writeFile(pub+'/sw.js',sw.replace(/const SHELL = .*?;/,'const SHELL = '+JSON.stringify(files)+';'));
// 28 Nov 2026: the askakshay family bar and footer line, written from configs/family.json (the one list every site reads). CI's
// fresh-build diff fails if index.html drifts from the list.
const fam=JSON.parse(await fs.readFile(path.resolve('configs/family.json'),'utf8')).products,href=p=>p.id==='apexpro'?'/':`https://${p.host}/`;
const bar='<nav class="famibar" aria-label="askakshay products"><span class="famibar-k" aria-hidden="true">askakshay</span><ul>'+fam.map(p=>`<li><a href="${href(p)}"${p.id==='apexpro'?' aria-current="true"':''}>${p.name}</a></li>`).join('')+'</ul></nav>';
const foot='<span class="footer-family">The askakshay family: '+fam.map(p=>p.id==='apexpro'?p.name:`<a href="${href(p)}">${p.name}</a>`).join(' · ')+'</span>';
const idx=await fs.readFile(pub+'/index.html','utf8'),next=idx.replace(/<nav class="famibar"[\s\S]*?<\/nav>/,bar).replace(/<span class="footer-family">[\s\S]*?<\/span>/,foot);
if(!next.includes(bar)||!next.includes(foot))throw new Error('index.html: the family bar or footer line was not found to replace');
await fs.writeFile(pub+'/index.html',next);
console.log('ApexPro vanilla modules bundled; cache shell synchronized.');
