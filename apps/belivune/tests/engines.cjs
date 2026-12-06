/* Engine regression suite — same assertions as v11 numerology.cjs, astro.cjs and story.cjs, pointed at dist/engine. */
const assert = require('node:assert/strict'), path = require('path');
const R = p => require(path.join(__dirname, '../dist/engine', p));
const n = R('numerology.js'), D = R('numerology-depth.js'), E = R('astro-engine.js'), S = R('astro-story.js'), G = R('growth-model.js'), B = R('becoming-model.js'), I = R('inspiration-data.js');
let r = n.calculate('1991-07-28', '2026-10-13'); assert.deepEqual([r.life.value, r.birthday.value, r.year.value, r.month.value, r.day.value], [1, 1, 9, 1, 5]);
assert.equal(n.calculate('2000-01-08', '2026-10-13').life.value, 11); assert.equal(n.calculate('1990-01-02', '2026-10-13').life.value, 22); assert.equal(n.calculate('1990-09-05', '2026-10-13').life.value, 33);
for (const d of ['1900-02-29', '2025-02-29', '2000-04-31', '1991-7-28', '1800-01-01', '<script>']) assert.throws(() => n.calculate(d, '2026-10-13'));
assert.throws(() => n.calculate('2027-01-01', '2026-10-13'));
assert.equal(D.names('Jane Doe', 1).expression.value, 9); assert.equal(D.names('Rhythm', 1).soul, null); assert.throws(() => D.names('Élodie', 1));
console.log('PASS numerology: hand-worked profile, master numbers, invalid/future dates, name rules');
assert.equal(E.utcFromLocal('1992-07-28', '04:30', 'Asia/Kolkata').toISOString(), '1992-07-27T23:00:00.000Z');
assert.throws(() => E.utcFromLocal('2020-03-08', '02:30', 'America/New_York'), /did not occur/);
assert.throws(() => E.utcFromLocal('2020-11-01', '01:30', 'America/New_York'), /twice/);
assert.equal(E.utcFromLocal('2020-11-01', '01:30', 'America/New_York', '-04:00').toISOString(), '2020-11-01T05:30:00.000Z');
const fx = require('./astro-fixtures.json');
for (const f of fx.cases) { const c = E.chart(f.input); c.planets.forEach((p, i) => assert.ok(Math.abs(E.delta(p.longitude, f.longitude[i])) < 0.03)); assert.ok(Math.abs(E.delta(c.asc, f.asc)) < 0.03); }
const unk = E.chart({ birth: '2000-01-01', time: '12:00', known: false, zone: 'UTC', lat: '0', lon: '0' }); assert.equal(unk.asc, null); assert.equal(unk.aspects.length, 0);
console.log('PASS astrology: DST gap/fold, offsets, 5 Swiss Ephemeris reference charts within 0.03°, unknown-time withholding');
const ch = E.chart({ birth: '1991-07-28', time: '04:30', zone: 'Asia/Kolkata', lat: '22.573', lon: '88.364', known: true }), st = S.build(ch);
assert.match(st.headline, /Leo Sun. Aquarius Moon/); assert.ok(st.tensions.some(t => t.a === 'Sun' && t.b === 'Saturn')); assert.equal(st.prompts.length, 7);
for (const f of fx.cases) { const c = E.chart(f.input), s = S.build(c); for (const a of [...s.tensions, ...s.supportive]) assert.ok(c.aspects.some(x => x.a === a.a && x.b === a.b && x.name === a.name)); }
console.log('PASS story: grounded aspects, headline, seven prompts');
assert.equal(G.deck.length, 22); assert.equal(G.journey.length, 7);
const counts = new Array(22).fill(0), wc = require('node:crypto').webcrypto;
for (let i = 0; i < 22000; i++) counts[G.draw(wc)]++; assert.ok(counts.every(c => c > 700 && c < 1300));
assert.equal(Object.keys(B.goals).length, 4); assert.equal(I.moments.length, 32); assert.equal(I.faqs.length, 22);
console.log('PASS growth/becoming/inspiration models and uniform tarot draw');

// Independent Swiss Ephemeris 2.10.03 reference: 1990-06-15 01:30 UTC.
const kl=E.chart({birth:'1990-06-15',time:'09:30',zone:'Asia/Kuala_Lumpur',lat:3.14,lon:101.69,known:true});
assert.equal(kl.date,'1990-06-15T01:30:00.000Z');
assert.ok(Math.abs(E.delta(kl.asc,116.4498372570427))<0.001);
assert.equal(E.signs[Math.floor(kl.asc/30)],'Cancer');
assert.ok(Math.abs(E.delta(kl.planets[0].longitude,83.71169991622521))<0.03);
assert.ok(Math.abs(E.delta(kl.planets[1].longitude,339.54575132018266))<0.03);
assert.equal(new Set(S.build(kl).avoid).size,S.build(kl).avoid.length);
console.log('PASS Kuala Lumpur regression: Cancer 26.44984°, independent Swiss reference; unique cautions');
