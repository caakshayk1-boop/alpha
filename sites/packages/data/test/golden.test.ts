/* Golden parity (the owner chose to rebuild the data layer too, 1 Dec 2026): the new derived figures must equal what the code they replace
 * produces on the same input, field for field. Two inputs: the frozen snapshot the visual tests use (tests/visual/fixtures.json.gz) and,
 * when GOLDEN_LIVE=1, today's screen from the data repository. A difference fails the test and is reported, never silently accepted. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { summarise as oldSummarise } from '../../../../worker/index.js';
import { field, parseFeed, summarise, universe, FEEDS, type Screen } from '../src/index.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const fixtures = JSON.parse(gunzipSync(readFileSync(join(ROOT, 'tests/visual/fixtures.json.gz'))).toString()).responses as Record<string, { body: string }>;

/* the replaced build step (scripts/shard.mjs, field.json and universe.json), verbatim in logic */
const SYM = /^[A-Za-z0-9&-]{1,20}$/;
function oldField(screen: any) {
  const fsec = [...new Set(screen.rows.map((r: any) => r.sector).filter(Boolean))].sort();
  const fnum = (v: any, d: number) => (Number.isFinite(v) ? Math.round(v * 10 ** d) / 10 ** d : null);
  const frows = screen.rows.filter((r: any) => SYM.test(r.sym) && r.sector).map((r: any) => [r.sym, fsec.indexOf(r.sector), fnum(r.mcap_cr, 0), fnum(r.r1d, 2)]);
  return { built_on: screen.built_on, as_of: screen.breadth?.as_of ?? null, sectors: fsec, rows: frows };
}
function oldUniverse(screen: any) {
  const uni = screen.rows.filter((r: any) => SYM.test(r.sym)).map((r: any) => [r.sym, r.sector ?? '', r.name ?? r.sym, Number.isFinite(r.sma200) ? r.sma200 : null, Number.isFinite(r.high52) ? r.high52 : null]).sort((a: any, b: any) => (a[0] < b[0] ? -1 : 1));
  return { built_on: screen.built_on, built_at: screen.built_at ?? null, as_of: screen.breadth?.as_of ?? null, count: uni.length, rows: uni };
}

function compare(text: string, label: string) {
  const screen = parseFeed<Screen>(text);

  // Deliberate semantic correction: use the old arithmetic on exactly dated rows, not its mixed-date eligibility.
  const dated = screen.rows.filter(r => !!screen.breadth?.as_of && r.last_date === screen.breadth.as_of && r.stale !== true);
  const a = oldSummarise(JSON.stringify({...screen,rows:dated})), b = summarise(screen);
  const emptyOrMissing = dated.filter(r => !Number.isFinite(r.r1d)).length;
  assert.equal(b.as_of, a.as_of, `${label}: as_of`); assert.equal(b.built_on, a.built_on, `${label}: built_on`);
  assert.equal(b.count, screen.rows.length, `${label}: universe size remains unchanged`);
  assert.deepEqual(b.day, {...a.day,excludedDate:screen.rows.length-dated.length,excludedChange:emptyOrMissing}, `${label}: the exact day's breadth`);
  assert.deepEqual(b.above200, a.above200, `${label}: above the 200-day average`);
  assert.deepEqual(b.sectors, a.sectors, `${label}: sector medians and their order`);
  const valid = new Set(dated.map(r=>r.sym));
  const legacyField = oldField(screen);
  assert.deepEqual(field(screen), {...legacyField,rows:legacyField.rows.map((r:any[])=>valid.has(r[0])?r:[...r.slice(0,3),null])}, `${label}: field.json dated moves`);
  const current = universe(screen), legacy = oldUniverse(screen);
  assert.deepEqual({...current,rows:current.rows.map(r=>r.slice(0,5))},legacy,`${label}: universe.json legacy offsets`);
  return b;
}

test('summary and field use exact-session eligibility; legacy universe offsets agree on the frozen snapshot', () => {
  const b = compare(fixtures['/data/screen.json'].body, 'snapshot');
  assert.ok(b.count > 500, 'the snapshot is a full screen');
});

test('summary and field use exact-session eligibility; legacy universe offsets agree on today\'s screen (GOLDEN_LIVE=1)', { skip: process.env.GOLDEN_LIVE !== '1' }, async () => {
  const r = await fetch(FEEDS.screen, { signal: AbortSignal.timeout(60000) });
  assert.ok(r.ok, `screen answered ${r.status}`);
  compare(await r.text(), 'live');
});
