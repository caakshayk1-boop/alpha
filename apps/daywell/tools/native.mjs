import{build}from'esbuild';import{cp,rm,readFile,writeFile}from'node:fs/promises';
const root=new URL('../',import.meta.url);await rm(new URL('dist-native/',root),{recursive:true,force:true});await cp(new URL('dist/',root),new URL('dist-native/',root),{recursive:true});
await build({entryPoints:[new URL('tools/native-entry.js',root).pathname],bundle:true,format:'iife',outfile:new URL('dist-native/native.js',root).pathname,minify:true});
const html=(await readFile(new URL('dist-native/index.html',root),'utf8')).replace('<script src="planner-core.js">','<script src="native.js"></script><script src="planner-core.js">');await writeFile(new URL('dist-native/index.html',root),html);
console.log('Bundled native app prepared.');
