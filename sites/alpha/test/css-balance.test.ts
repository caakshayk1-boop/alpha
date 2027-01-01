// 1 Jan 2027: a missing } in app-hub/hero.css put every stylesheet bundled after it inside a desktop-only @media block, so the
// phone saw none of the design layers. Every stylesheet Alpha loads must close each block it opens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const here = new URL('..', import.meta.url).pathname;
const dirs = [join(here, 'src/app-hub'), join(here, 'src/styles'), join(here, '../packages/ui/src'), join(here, '../packages/ui/src/look'),
  join(here, '../packages/ui/src/pro'), join(here, '../packages/ui/src/app-kit'), join(here, '../packages/ui/src/components')];

for (const dir of dirs) for (const f of readdirSync(dir).filter((n) => n.endsWith('.css'))) {
  test(`braces balance in ${f}`, () => {
    const s = readFileSync(join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
    let d = 0;
    for (const c of s) { if (c === '{') d++; else if (c === '}') { d--; assert.ok(d >= 0, `extra } in ${f}`); } }
    assert.equal(d, 0, `${d} unclosed { in ${f}`);
  });
}
