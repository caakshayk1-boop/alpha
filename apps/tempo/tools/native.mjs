import {build} from 'esbuild';
import {cp,readFile,writeFile,rm} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
await rm(new URL('dist-native/',root),{recursive:true,force:true});
await cp(new URL('dist/',root),new URL('dist-native/',root),{recursive:true});
await build({entryPoints:[new URL('tools/native-entry.js',root).pathname],bundle:true,format:'iife',outfile:new URL('dist-native/native.js',root).pathname,minify:true});
const file=new URL('dist-native/index.html',root);await writeFile(file,(await readFile(file,'utf8')).replace('</body>','<script src="native.js"></script></body>'));
