import {readdir,readFile}from'node:fs/promises';import{execFileSync}from'node:child_process';
const root=new URL('../',import.meta.url);
for(const dir of ['src/js/','src/engine/','tools/'])for(const f of await readdir(new URL(dir,root))){if(/\.(?:m?js)$/.test(f))execFileSync(process.execPath,['--check',new URL(dir+f,root).pathname]);}
const app=await readFile(new URL('src/app.html',root),'utf8');for(const m of app.matchAll(/<script[^>]+src="([^"]+)"/g))await readFile(new URL('src/'+m[1],root));
for(const dir of ['src/js/'])for(const f of await readdir(new URL(dir,root))){const text=await readFile(new URL(dir+f,root),'utf8');if(/\son(?:click|submit|change|error)=\"/.test(text))throw Error('Inline event handler violates CSP: '+f);}
console.log('PASS JavaScript syntax and app script references');
