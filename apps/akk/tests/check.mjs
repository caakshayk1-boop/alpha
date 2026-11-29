import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {projects,tools,books,essays,groups,catalogCount} from '../src/data.js';
const html=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
const catalog=[...projects,...tools,...books];
assert.equal(new Set(catalog.map(p=>p.id)).size,catalog.length,'catalog IDs are unique');
assert.equal(groups.reduce((sum,g)=>sum+g.count,0),catalogCount,'chart reconciles to catalog');
assert.equal(catalogCount,15);
for(const p of catalog){assert.ok(html.includes(p.url),`${p.name} has a server-rendered link`);assert.equal(new URL(p.url).protocol,'https:')}
assert.equal(essays.length,12);
assert.ok(html.includes('marginnotes.beehiiv.com/subscribe'));
assert.ok(!html.includes('<!--ssr-outlet-->'));
assert.ok(html.includes('name="email"')&&html.includes('type="email"'));
for(const p of ['privacy/index.html','terms/index.html','404.html'])assert.ok((await readFile(new URL('../dist/'+p,import.meta.url),'utf8')).includes('href="/"'));
console.log('PASS: catalog consistency, all 15 server-rendered destinations, 12 essays, newsletter semantics, and utility pages.');
