import assert from 'node:assert/strict';
import { test } from 'node:test';
import { confirmedSkyPrior, loadSkyHistory, skyHistoricalCoverage, skyObservation } from '../src/lib/sky-history.ts';

const ts = (day: string) => Date.parse(day + 'T04:00:00Z') / 1000;
const closeOf = (dates: string[], c: number[], fetched_at = '2026-12-03T09:00:00Z') =>
  loadSkyHistory({t:dates.map(ts),c,fetched_at}, Date.parse('2026-12-03T10:50:00Z'))!;
const selected = '2026-12-02';

test('use exact close and exact same-series prior session, never a recent close, a missing session or a forming bar', () => {
  const earlier = closeOf(['2026-11-27','2026-11-30','2026-12-01'],[70,80,90]);
  const missed = closeOf(['2026-11-30','2026-12-02'],[100,200]);
  const complete = closeOf(['2026-11-30','2026-12-01','2026-12-02','2026-12-03'],[90,100,110,999]);
  const prior = confirmedSkyPrior(selected);
  assert.equal(prior,'2026-12-01');
  assert.equal(skyObservation(earlier,selected,prior),null, 'an earlier exact bar is not a reading for today');
  assert.equal(skyObservation(missed,selected,prior)?.close,200);
  assert.equal(skyObservation(missed,selected,prior)?.change,null, 'cannot jump across a missing session');
  assert.ok(Math.abs(skyObservation(complete,selected,prior)!.change! - 10)<1e-8);
  assert.equal(skyObservation(complete,'2026-12-03',selected),null,'cached morning bar cannot turn into a close on reload');
  assert.deepEqual(complete.dates,['2026-11-30','2026-12-01','2026-12-02']);
});
test('allow calendar-verified weekend and official holiday gaps, not uncovered years or unmodeled Sunday sessions', () => {
  assert.equal(confirmedSkyPrior('2026-11-30'),'2026-11-27');
  assert.equal(confirmedSkyPrior('2026-11-25'),'2026-11-23');
  // NSE/CMTR/78111 covers 2027: across the year end, and across Republic Day.
  assert.equal(confirmedSkyPrior('2027-01-01'),'2026-12-31');
  assert.equal(confirmedSkyPrior('2027-01-04'),'2027-01-01');
  assert.equal(confirmedSkyPrior('2027-01-27'),'2027-01-25');
  for (const d of ['2025-12-26','2026-01-01','2026-02-01','2026-02-02','2026-02-30','2026-11-08','2026-11-09','2026-11-24','2027-01-26','2027-11-01','2028-01-03']) {
    assert.equal(confirmedSkyPrior(d),null,d);
  }
  const exact2025 = closeOf(['2025-12-23','2025-12-24'],[12,14]);
  assert.deepEqual(skyObservation(exact2025,'2025-12-24',confirmedSkyPrior('2025-12-24')),
    {close:14,change:null,rsi:null,fromAvg:null});
});
test('distinguish exact date coverage from measured moves, with unchanged among comparable names only', () => {
  const t='2026-12-01';
  const series = new Map([
    ['A',closeOf([t,selected],[100,110])], ['B',closeOf([t],[37])], ['C',closeOf([selected],[23])],
    ['D',closeOf([t,selected],[55,55])], ['OUT',closeOf([t,selected],[19,3])],
  ]);
  assert.deepEqual(skyHistoricalCoverage(['A','B','C','D','FAILED'],series,selected,confirmedSkyPrior(selected)),
    {cohort:5,closes:3,compared:2,up:1,down:0,flat:1});
  assert.deepEqual(skyHistoricalCoverage(['A','B','C','D','FAILED'],series,selected,null),
    {cohort:5,closes:3,compared:0,up:0,down:0,flat:0});
});
