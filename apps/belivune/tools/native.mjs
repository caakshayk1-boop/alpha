import { build } from 'esbuild';
import { readFile, writeFile, cp, rm } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
await rm(new URL('dist-native/',root), {recursive:true,force:true});
await cp(new URL('dist/',root),new URL('dist-native/',root),{recursive:true});
await build({entryPoints:[new URL('tools/native-entry.js',root).pathname],bundle:true,format:'iife',outfile:new URL('dist-native/js/native.js',root).pathname,minify:true});
const app=(await readFile(new URL('dist-native/app.html',root),'utf8')).replace('</body>','<script defer src="js/native.js"></script></body>');
await writeFile(new URL('dist-native/index.html',root),app);
console.log('Native app bundle ready. Run cap sync ios.');
