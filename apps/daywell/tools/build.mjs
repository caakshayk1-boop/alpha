import { execFileSync } from 'node:child_process';
import { cp, readdir, readFile, writeFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), src = new URL('src/', root), dist = new URL('dist/', root);
async function files(dir, prefix = '') {
  const list = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const path = prefix + e.name;
    if (e.isDirectory()) list.push(...await files(new URL(e.name+'/', dir), path+'/'));
    else list.push(path);
  }
  return list.sort();
}
for (const p of (await files(src)).filter(p => p.endsWith('.js') && p !== 'sw.js')) execFileSync(process.execPath, ['--check', new URL(p, src).pathname]);
await rm(dist, { recursive: true, force: true }); await cp(src, dist, { recursive: true });
const paths = (await files(src)).filter(p => p !== 'sw.js' && !p.startsWith('_'));
const hash = createHash('sha256');
for (const p of await files(src)) { hash.update(p); hash.update(await readFile(new URL(p, src))); }
const version = 'daywell-3-' + hash.digest('hex').slice(0, 12);
const sw = (await readFile(new URL('sw.js', src), 'utf8')).replace('__VERSION__', version).replace('__SHELL__', JSON.stringify(['/', ...paths.map(p => '/'+p)]));
await writeFile(new URL('sw.js', dist), sw);
console.log(`Built ${version}: ${paths.length} offline assets`);
