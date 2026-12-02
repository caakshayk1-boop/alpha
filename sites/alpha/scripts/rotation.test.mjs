import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRotation, explainRotation, ordered, pp, phase, quickRotationGroup, rotationReading, trail } from '../src/lib/rotation.ts';

const date = (n) => new Date(Date.UTC(2026, 6, 3 + n * 7)).toISOString().slice(0, 10);
const feed = () => {
  const dates = Array.from({length:22}, (_v, i) => date(i));
  const nifty = dates.map((_d,i) => 100+i);
  return {
    dates, nifty, generated: `${dates[21]}T05:00:00`,
    groups: {
      'Nifty example': { real_index: true, members: ['x'], close: dates.map((_d,i) => 100+i*2) },
      'Other (alpha group index)': { real_index: false, members: ['y','y','z'], close: dates.map((_d,i) => 100-i) },
      'Invalid series': { real_index: false, close: dates.map(() => null) },
    },
  };
};

test('excludes same-day and future weekly buckets by publication cutoff, including later builds', () => {
  const file = feed(), m = buildRotation(file, '2026-12-01');
  assert.equal(m.frames[0].date, date(20));
  assert.deepEqual(m.withheld, [date(21)]);
  assert.equal(m.frames[0].from4, date(16));
  assert.equal(m.frames[0].from13, date(7));
  assert.equal(m.frames[0].n4, 3.45);
  assert.deepEqual(m.frames[0].points[0], [2.61, 10.66, 6.06, 22.81]);
  assert.equal(m.frames[0].points[2], null);
  assert.deepEqual(m.groups[1], {name:'Other',source:'alpha',size:2});
  assert.deepEqual(ordered(m,m.frames[0],'short'),[0,1,2]);
  assert.equal(phase(m.frames[0].points[0]), 'Ahead on both');
});

test('bounds require exact same week endpoints with positive finite levels and an ordered Friday date axis', () => {
  const file = feed();
  file.groups['Nifty example'].close[16] = 0;
  assert.equal(buildRotation(file, '2026-12-01').frames[0].points[0],null);
  const idx = 16;
  file.dates.splice(idx,1); file.nifty.splice(idx,1);
  for(const g of Object.values(file.groups)) g.close.splice(idx,1);
  assert.notEqual(buildRotation(file, '2026-12-01').frames[0].date, date(20)); // A missing 4w bench endpoint, not a 5w substitution.
  [file.dates[0],file.dates[1]] = [file.dates[1],file.dates[0]];
  assert.equal(buildRotation(file, '2026-12-01').frames.length,0);
  assert.equal(buildRotation(null,'2026-12-01').frames.length,0);
  assert.equal(buildRotation(feed(),'2026-08-01').frames.length,0);
});

test('trail draws only contiguous weekly marks, and displayed zero gets neutral phase', () => {
  const file = feed();
  const group = file.groups['Nifty example'];
  group.close[19] = null;
  const m = buildRotation(file, '2026-12-01');
  assert.deepEqual(trail(m,0,0).map(r=>r.date),[date(20)]);
  assert.equal(pp(-0.02), '0.0 pp');
  assert.equal(phase([0.02,0.14,0,0]),'Even on one or both spans');
});

test('plain reading distinguishes positive price changes from underperformance', () => {
  assert.equal(explainRotation([-10.6, -1.2, 0.5, 4.7], 11.1),
    'Over 4 weeks, this group rose 0.5% while the Nifty 50 rose 11.1%. Over 13 weeks, it finished 1.2 percentage points behind the Nifty 50.');
  assert.match(explainRotation([0, 3.2, 0, 3.2], 0), /was roughly flat.*finished 3.2 percentage points ahead/);
  assert.match(explainRotation(null, 11.1), /no like-for-like comparison/);
});
test('quick picks find a comparable leader or actual mixed spans without inventing one', () => {
  const model = buildRotation(feed(), '2026-12-01'), frame = model.frames[0];
  assert.equal(quickRotationGroup(model, frame, 'leader'), 0);
  assert.equal(quickRotationGroup(model, frame, 'mixed'), null);
  assert.equal(quickRotationGroup(model, { ...frame, points: [null,[4,-3,0,0],[3,5,0,0]] }, 'mixed'), 1);
});


test('a plain-language directional clue only uses the immediately prior comparable Friday',()=>{
  const base=buildRotation(feed(),'2026-12-01');
  const m={...base,frames:[
    {...base.frames[0],points:[[4,-3,0,0],[-4,3,0,0],[5,2,0,0],[-2,-3,0,0],[0.02,1,0,0],null]},
    {...base.frames[1],points:[[1,-1,0,0],[-2,1,0,0],null,null,null,null]},
  ]};
  const read=i=>rotationReading(m,0,i);
  assert.deepEqual([0,1,2,3,4,5].map(i=>read(i).label),['Improving','Weakening','Leading','Lagging','Even on a span','Not comparable']);
  assert.match(read(0).clue,/gained 3.0 pp vs prior week/);
  assert.match(read(1).clue,/lost 2.0 pp vs prior week/);
  assert.equal(rotationReading({...m,frames:[m.frames[0],{...m.frames[1],date:base.frames[2].date}]},0,0).label,'Mixed horizons');
  assert.equal(rotationReading({...m,frames:[m.frames[0]]},0,0).label,'Mixed horizons');
  assert.equal(rotationReading({...m,frames:[m.frames[0],{...m.frames[1],points:[[4.02,-3,0,0],[-5,3,0,0]]}]},0,0).label,'Mixed horizons');
  assert.equal(rotationReading({...m,frames:[m.frames[0],{...m.frames[1],points:[[4.02,-3,0,0],[-5,3,0,0]]}]},0,1).label,'Mixed horizons');
});
