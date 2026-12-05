import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRotation, dotLabel, gapDelta, plotPos, rotationNames, verdictText, xy, type Rotation, type Seg } from '../src/lib/rotation.ts';

const text = (segs: Seg[] | null) => (segs ?? []).map(s => s.t).join('');

/* A two-frame model by hand: frame 0 is the week ending Fri 27 Nov 2026, frame 1 the week before.
   Points are [4w gap, 13w gap, 4w price, 13w price]; only the gaps drive the new layers. */
const mk = (points0: ([number, number, number, number] | null)[], points1?: ([number, number, number, number] | null)[], members: string[][] = []): Rotation => ({
  publicationDay: '2026-12-04', withheld: [], limit: 25, coreLimit: 25,
  groups: [
    { name: 'Alpha', source: 'nse', size: members[0]?.length ?? 0 },
    { name: 'Beta', source: 'alpha', size: members[1]?.length ?? 0 },
    { name: 'Gamma', source: 'alpha', size: members[2]?.length ?? 0 },
    { name: 'Delta', source: 'alpha', size: members[3]?.length ?? 0 },
  ],
  members,
  frames: [
    { date: '2026-11-27', from4: '2026-10-30', from13: '2026-08-28', n4: 11.1, n13: 5.9, points: points0 },
    ...(points1 ? [{ date: '2026-11-20', from4: '2026-10-23', from13: '2026-08-21', n4: 14.2, n13: 6.4, points: points1 }] : []),
  ],
});
const A: [number, number, number, number] = [6.5, 9.2, 17.6, 15.1];
const B: [number, number, number, number] = [4.2, 3.7, 15.3, 9.6];
const G: [number, number, number, number] = [-13.8, -14.0, -2.7, -8.1];
const D: [number, number, number, number] = [1.0, -2.0, 12.1, 3.9];
const model = mk([A, B, G, D], [
  [0.7, 5.0, 0, 0], [4.9, 3.0, 0, 0], [-13.3, -10.0, 0, 0], [-0.5, -3.0, 0, 0],
]);

test('buildRotation carries the published member lists, deduplicated, beside the groups', () => {
  const date = (n: number) => new Date(Date.UTC(2026, 6, 3 + n * 7)).toISOString().slice(0, 10);
  const dates = Array.from({ length: 22 }, (_v, i) => date(i));
  const feed = {
    dates, nifty: dates.map((_d, i) => 100 + i), generated: `${dates[21]}T05:00:00`,
    groups: {
      'Nifty example': { real_index: true, members: ['x'], close: dates.map((_d, i) => 100 + i * 2) },
      'Other (alpha group index)': { real_index: false, members: ['y', 'y', 'z'], close: dates.map((_d, i) => 100 - i) },
    },
  };
  const m = buildRotation(feed, '2026-12-01');
  assert.deepEqual(m.members, [['x'], ['y', 'z']]);
  assert.equal(m.groups[1].size, 2);
});

test('gapDelta reads the 4-week gap against the immediately prior Friday only', () => {
  assert.deepEqual(gapDelta(model, 0, 0), { delta: 5.8, arrow: '▲', word: 'widening' });   // lead grew
  assert.deepEqual(gapDelta(model, 0, 1), { delta: -0.7, arrow: '▼', word: 'narrowing' });  // lead shrank
  assert.deepEqual(gapDelta(model, 0, 2), { delta: -0.5, arrow: '▼', word: 'widening' });   // deficit grew
  assert.deepEqual(gapDelta(model, 0, 3), { delta: 1.5, arrow: '▲', word: 'widening' });    // crossed into a lead
  const stale = mk([A, B, G, D]);
  stale.frames.push({ ...stale.frames[0], date: '2026-11-13', points: [[0.7, 5, 0, 0], null, null, null] });
  assert.equal(gapDelta(stale, 0, 0), null);            // prior frame is two weeks old, not one
  assert.equal(gapDelta(mk([A, B, G, D]), 0, 0), null); // no prior frame at all
  assert.equal(gapDelta(mk([null, B, G, D], [[0.7, 5, 0, 0], null, null, null]), 0, 0), null);
});

test('the verdict names the top two ahead and the one furthest behind, with their published gaps', () => {
  const v = verdictText(model, 0)!;
  assert.equal(text(v.headline), 'Prices are rotating toward Alpha and Beta; away from Gamma.');
  assert.equal(text(v.detail), 'Over the last 4 weeks Alpha beat the Nifty by +6.5 pp and Beta by +4.2 pp; Gamma fell −13.8 pp behind.');
  assert.equal(text(v.movement), "Alpha's lead is widening (was +0.7 pp last week). Beta's lead is fading (was +4.9 pp last week). Gamma's deficit is deepening (was −13.3 pp last week).");
});

test('the verdict omits every clause the data cannot carry', () => {
  const noPrior = verdictText(mk([A, B, G, D]), 0)!;
  assert.equal(noPrior.movement, null);                       // no last week, no movement sentence
  assert.match(text(noPrior.detail), /beat the Nifty by/);
  const noneAhead = verdictText(mk([[-1, -2, 0, 0], [-3, -4, 0, 0], G, null]), 0)!;
  assert.equal(text(noneAhead.headline), 'No group is ahead of the Nifty over the last 4 weeks; prices are rotating away from Gamma.');
  assert.match(text(noneAhead.detail), /no group beat the Nifty/);
  const allEven = verdictText(mk([[0.04, 1, 0, 0], [-0.04, -1, 0, 0], null, null]), 0)!;
  assert.match(text(allEven.headline), /every gap rounds to even/);
  assert.equal(allEven.detail, null);
  assert.equal(verdictText(mk([null, null, null, null]), 0), null);
});

test('a lead that was behind last week is called new, in price language only', () => {
  const v = verdictText(mk([D, B, G, null], [[-0.5, -3, 0, 0], [4.9, 3, 0, 0], [-13.3, -10, 0, 0], null]), 0)!;
  assert.match(text(v.movement), /Alpha's lead is new \(was −0\.5 pp last week\)/);
  const all = [v.headline, v.detail, v.movement].map(text).join(' ');
  assert.doesNotMatch(all, /money|inflow|outflow|flow of|buying|selling/i);
});

test('plotPos clamps an out-of-scale group to the edge it crosses, with its direction out', () => {
  const inside = plotPos([5, 5, 0, 0], 25);
  assert.equal(inside.outside, false);
  assert.deepEqual([inside.x, inside.y], xy([5, 5, 0, 0], 25));
  const east = plotPos([0, 50.3, 0, 0], 25);
  assert.equal(east.outside, true);
  assert.equal(east.x, 595);            // the right edge of the plot
  assert.equal(east.angle, 0);          // pointing straight out, east
  const north = plotPos([50, 0, 0, 0], 25);
  assert.equal(north.outside, true);
  assert.equal(north.y, 28);            // the top edge
  assert.equal(north.angle, -90);
});

test('dotLabel flips inward at the edges and never sits on its dot', () => {
  assert.equal(dotLabel(590, 100).anchor, 'end');
  assert.equal(dotLabel(40, 100).anchor, 'start');
  assert.equal(dotLabel(313, 100).anchor, 'middle');
  assert.ok(dotLabel(313, 30).y > 30);   // near the top edge, the name goes below the dot
  assert.ok(dotLabel(313, 340).y < 340); // near the bottom edge, above it
});

test('rotationNames joins Desk follows to their one group and buckets them by the reading', () => {
  const m = mk(
    [[3, 2, 0, 0], [-3, -2, 0, 0], [2, -1, 0, 0], null],
    [[1, 1, 0, 0], [-1, -1, 0, 0], [2, -1, 0, 0], null],
    [['AAA', 'BBB'], ['CCC'], ['DDD'], ['EEE']],
  );
  const r = rotationNames(m, 0, ['AAA', 'CCC', 'DDD', 'EEE', 'ZZZ', 'AAA']);
  assert.deepEqual(r.counts, { in: 1, out: 1, flat: 1 });
  assert.equal(r.unmatched, 2);          // EEE's group has no reading this week; ZZZ is in no group
  assert.deepEqual(r.matched.map(x => x.sym), ['AAA', 'CCC', 'DDD']);
  assert.deepEqual(rotationNames(m, 0, []).counts, { in: 0, out: 0, flat: 0 });
});
