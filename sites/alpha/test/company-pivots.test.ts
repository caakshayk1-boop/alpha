import test from 'node:test';
import assert from 'node:assert/strict';
import { classicPivotLevels, companyPivots } from '../src/lib/company-pivots.ts';
import type { ChartFeed } from '../src/lib/chart-periods.ts';

const day = (d: string) => Date.parse(d+'T03:45:00Z') / 1000;
const feed = (at='2026-12-02T09:50:00Z'): ChartFeed => ({interval:'1d', fetched_at:at, t:[day('2026-12-01'),day('2026-12-02')], o:[100,105], h:[110,150], l:[90,90], c:[100,130]});
const now = (d: string) => Date.parse(d);

test('classic daily anchors are reproducible from H/L/C and reject bad prices', () => {
  assert.deepEqual(classicPivotLevels(110, 90, 100), {s1:90,r1:110,s2:80,r2:120});
  assert.equal(classicPivotLevels(90, 110, 100), null);
  assert.equal(classicPivotLevels(110, 90, NaN), null);
});
test('a same-day forming bar is not a completed pivot anchor', () => {
  const d = feed();
  assert.deepEqual(companyPivots(d,'2026-12-01',now('2026-12-02T09:55:00Z')), {status:'ready',day:'2026-12-01',levels:{s1:90,r1:110,s2:80,r2:120}});
  const a = companyPivots(d,'2026-12-01',now('2026-12-02T11:00:00Z'));
  assert.deepEqual(a, {status:'stale',day:'2026-12-01',expected:'2026-12-02'});
  const b = companyPivots(feed('2026-12-02T10:40:00Z'),'2026-12-01',now('2026-12-02T11:00:00Z'));
  assert.equal(b.status,'ready'); assert.equal(b.day,'2026-12-02');
});
test('missing, malformed or stale OHLC cannot fall back to yesterday’s numbers', () => {
  const d = feed('2026-12-02T10:40:00Z');
  assert.equal(companyPivots({...d,h:[110,null]},'2026-12-01',now('2026-12-02T11:00:00Z')).status,'incomplete');
  assert.equal(companyPivots({...d,fetched_at:null},'2026-12-01',now('2026-12-02T11:00:00Z')).status,'unverified');
  assert.equal(companyPivots({...d,interval:'1wk'},'2026-12-01',now('2026-12-02T11:00:00Z')).status,'unverified');
  assert.equal(companyPivots({...d,fetched_at:'2026-12-02T11:30:00Z'},'2026-12-01',now('2026-12-02T11:00:00Z')).status,'unverified');
  const stale: ChartFeed = {...d,t:[d.t[0]], c:[100]};
  assert.equal(companyPivots(stale,'2026-12-01',now('2026-12-02T11:00:00Z')).status,'stale');
});
test('weekend retains the last completed market session without rolling a date', () => {
  const d = { ...feed('2026-12-04T10:45:00Z'), t:[day('2026-12-03'),day('2026-12-04')] };
  const p = companyPivots(d,'2026-12-04',now('2026-12-05T13:00:00Z'));
  assert.equal(p.status,'ready'); assert.equal(p.day,'2026-12-04');
});
