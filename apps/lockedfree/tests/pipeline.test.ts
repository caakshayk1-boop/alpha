import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
// The CLI is exercised end to end against a throwaway copy of the folder layout.
import { cpSync } from 'node:fs';
const here = new URL('..', import.meta.url).pathname;
function sandbox(bars: object) {
  const d = mkdtempSync(join(tmpdir(), 'rb-')); cpSync(join(here, 'src'), join(d, 'src'), { recursive: true }); cpSync(join(here, 'tools'), join(d, 'tools'), { recursive: true });
  mkdirSync(join(d, 'ledger')); writeFileSync(join(d, 'ledger', 'bars.json'), JSON.stringify({ fetched_at: '2026-11-18T11:10:00Z', ...bars })); writeFileSync(join(d, 'package.json'), '{"type":"module"}'); return d;
}
const run = (d: string) => spawnSync('node', ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', join(d, 'tools', 'build-ledger.ts')], { encoding: 'utf8' });
test('first night with no screens: writes an empty-book ledger with one book day and a snapshot', () => {
  const d = sandbox({ benchmark: { '2026-11-17': 100, '2026-11-18': 101 }, bars: {}, missing: [] });
  const r = run(d); assert.equal(r.status, 0, r.stderr);
  const original = readFileSync(join(d, 'ledger', 'ledger.json'), 'utf8');
  const L = JSON.parse(original); assert.equal(L.as_of, '2026-11-18'); assert.equal(L.book_days.some((b: any) => b.screen_id === 'all' && b.benchmark_close === 101), true);
  assert.equal(existsSync(join(d, 'ledger', 'snapshots', '2026-11-18.json')), true);
  assert.equal(run(d).status, 0, 'a second run the same day is a no-op, not a failure');
  assert.equal(readFileSync(join(d, 'ledger', 'ledger.json'), 'utf8'), original);
});
test('a benchmark on a non-session day, or too few fresh bars, writes nothing and exits 1', () => {
  let d = sandbox({ benchmark: { '2026-11-14': 100 }, bars: {}, missing: [] }); let r = run(d); assert.equal(r.status, 1); assert.match(r.stderr, /not an NSE session/); assert.equal(existsSync(join(d, 'ledger', 'ledger.json')), false);
  const bar = { o: 1, h: 1, l: 1, c: 1 };
  d = sandbox({ benchmark: { '2026-11-18': 100 }, bars: { A: { '2026-11-18': bar }, B: { '2026-11-17': bar }, C: { '2026-11-17': bar } }, missing: [] }); r = run(d);
  assert.equal(r.status, 1); assert.match(r.stderr, /need 85%/);
});

test('a later healthy date does not write snapshots, prices, marks or ledger if an earlier date is thin', () => {
  const d = sandbox({ benchmark: { '2026-11-16': 100, '2026-11-17': 101 }, bars:{}, missing:[] });
  assert.equal(run(d).status,0);
  const ledger = join(d,'ledger','ledger.json');
  const snap = join(d,'ledger','snapshots','2026-11-17.json');
  const marks = join(d,'ledger','marks.json');
  const original = [ledger,snap,marks].map(p=>readFileSync(p,'utf8'));
  const B = {o:10,h:10,l:10,c:10};
  writeFileSync(join(d,'ledger','bars.json'),JSON.stringify({
    fetched_at:'2026-11-19T11:30:00Z',benchmark:{'2026-11-17':101,'2026-11-18':102,'2026-11-19':103},missing:[],
    bars:{A:{'2026-11-18':B,'2026-11-19':B},B:{'2026-11-19':B},C:{'2026-11-19':B}}
  }));
  const r=run(d);
  assert.equal(r.status,1);
  assert.match(r.stderr,/2026-11-18.*need 85%/);
  assert.deepEqual([ledger,snap,marks].map(p=>readFileSync(p,'utf8')),original);
  assert.ok(!existsSync(join(d,'ledger','snapshots','2026-11-18.json')));
  assert.ok(!existsSync(join(d,'ledger','snapshots','2026-11-19.json')));
  assert.ok(!existsSync(join(d,'ledger','prices','A.json')));
});
