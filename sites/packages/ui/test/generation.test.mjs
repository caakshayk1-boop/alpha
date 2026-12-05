// The family freshness rule (sites/DESIGN.md, "Freshness: live, or dated and self-aware"): a surface either shows
// live data, or shows its date and knows how old it is. generation.mjs is the shared decision every site's
// generation-live runtime makes: which generation — the page's baked one or the probe's live one — is newer,
// and what the designed superseded note says. Pure; the DOM and fetch live in generation-live.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isoDay, pickGeneration, extractGeneration, extractGenerationFromText, longDay, supersededNote } from '../src/generation.mjs';
import { rejudgePills } from '../src/generation-live.mjs';

/** A pill as the DOM presents it to the runtime: dataset, child text nodes, and a closest() that answers only
 *  the footer question. Enough of the surface for the re-judgement contract. */
const fakePill = ({ fresh, asof, text, inFooter = false }) => ({
  dataset: { fresh, asof },
  childNodes: [{ nodeType: 3, textContent: text }],
  closest: (sel) => (inFooter && sel === '.site-status-line' ? {} : null),
});
const fakeRoot = (pills) => ({ querySelectorAll: () => pills });

test('rejudgePills ages a pill by the visitor calendar, keeping its basis tail', () => {
  const pill = fakePill({ fresh: 'fresh', asof: '2026-12-01', text: 'Fresh · Nightly edition · close of 1 Dec 2026 · Alpha screen' });
  rejudgePills(fakeRoot([pill]), new Date('2026-12-06T00:00:00Z'));   // five days on: stale, by the family rule
  assert.equal(pill.dataset.fresh, 'stale');
  assert.equal(pill.childNodes[0].textContent, 'Stale · Nightly edition · close of 1 Dec 2026 · Alpha screen');
});

test('rejudgePills never upgrades a pill a stricter script already downgraded', () => {
  const pill = fakePill({ fresh: 'stale', asof: '2026-12-04', text: 'Stale · Ledger' });
  rejudgePills(fakeRoot([pill]), new Date('2026-12-05T00:00:00Z'));   // calendar alone would say Fresh
  assert.equal(pill.dataset.fresh, 'stale');
  assert.equal(pill.childNodes[0].textContent, 'Stale · Ledger');
});

test('rejudgePills leaves live pills and undated pills alone, and words the footer by its own vocabulary', () => {
  const live = fakePill({ fresh: 'live', asof: '2026-12-01', text: 'Live' });
  const foot = fakePill({ fresh: 'fresh', asof: '2026-12-01', text: 'Current', inFooter: true });
  rejudgePills(fakeRoot([live, foot]), new Date('2026-12-20T00:00:00Z'));
  assert.equal(live.dataset.fresh, 'live');
  assert.equal(foot.dataset.fresh, 'degraded');
  assert.equal(foot.childNodes[0].textContent, 'Held');
});

test('isoDay keeps a plain date, slices a timestamp, and refuses everything else', () => {
  assert.equal(isoDay('2026-12-03'), '2026-12-03');
  assert.equal(isoDay('2026-12-03T18:34:58Z'), '2026-12-03');
  assert.equal(isoDay(' 2026-12-03 '), '2026-12-03');
  assert.equal(isoDay('2026-13-03'), null);          // no such month
  assert.equal(isoDay('2026-02-30'), null);          // no such day
  assert.equal(isoDay('3 Dec 2026'), null);
  assert.equal(isoDay(''), null);
  assert.equal(isoDay(null), null);
  assert.equal(isoDay(undefined), null);
  assert.equal(isoDay(20261203), null);
});

test('pickGeneration: a later live date wins, an equal or older one leaves the build standing', () => {
  assert.equal(pickGeneration('2026-12-03', '2026-12-04'), 'live');
  assert.equal(pickGeneration('2026-12-03', '2026-12-03'), 'build');
  assert.equal(pickGeneration('2026-12-04', '2026-12-03'), 'build');
  assert.equal(pickGeneration('2026-12-03', '2026-12-04T00:42:12Z'), 'live');   // timestamps compare by their day
  assert.equal(pickGeneration(null, '2026-12-04'), null);
  assert.equal(pickGeneration('2026-12-03', null), null);
  assert.equal(pickGeneration('junk', '2026-12-04'), null);
});

test('extractGeneration walks dot paths, including the last element of an array', () => {
  assert.equal(extractGeneration({ date: '2026-12-04' }, 'date'), '2026-12-04');
  assert.equal(extractGeneration({ gate: { date: '2026-12-03' } }, 'gate.date'), '2026-12-03');
  assert.equal(extractGeneration({ days: [{ day: '2026-12-01' }, { day: '2026-12-02' }] }, 'days[-1].day'), '2026-12-02');
  assert.equal(extractGeneration({ days: [] }, 'days[-1].day'), null);
  assert.equal(extractGeneration({ days: [{ day: '2026-12-02' }] }, 'days[0].day'), '2026-12-02');
  assert.equal(extractGeneration({ a: 1 }, 'missing.path'), null);
  assert.equal(extractGeneration(null, 'date'), null);
  assert.equal(extractGeneration({ date: 'not a date' }, 'date'), null);
  assert.equal(extractGeneration({ date: '2026-12-04' }, ''), null);
});

test('extractGenerationFromText reads the first dated field from a file head, in key order', () => {
  const head = '{\n "schema": "rulebook-ledger/1",\n "as_of": "2026-12-01",\n "built_on": "2026-12-02T09:20:58.320Z",';
  assert.deepEqual(extractGenerationFromText(head, ['as_of']), { key: 'as_of', date: '2026-12-01' });
  assert.deepEqual(extractGenerationFromText(head, ['missing', 'built_on']), { key: 'built_on', date: '2026-12-02' });
  assert.equal(extractGenerationFromText(head, ['missing']), null);
  assert.equal(extractGenerationFromText('{"as_of":"2026-12-03"}', ['as_of']).date, '2026-12-03');   // compact JSON too
  assert.equal(extractGenerationFromText('{"as_of": 42}', ['as_of']), null);                          // a non-string is not a date
  assert.equal(extractGenerationFromText('', ['as_of']), null);
  assert.equal(extractGenerationFromText(null, ['as_of']), null);
});

test('longDay formats the family way and refuses undated input', () => {
  assert.equal(longDay('2026-12-03'), '3 Dec 2026');
  assert.equal(longDay('2026-01-30'), '30 Jan 2026');
  assert.equal(longDay(null), null);
  assert.equal(longDay('junk'), null);
});

test('supersededNote states both generations and nothing else', () => {
  assert.equal(
    supersededNote('screen edition', '2026-12-03', '2026-12-04'),
    'A newer screen edition was published for the close of 4 Dec 2026. This page still shows the 3 Dec 2026 edition.');
  assert.equal(supersededNote('ledger night', null, '2026-12-04'), null);
  assert.equal(supersededNote('ledger night', '2026-12-03', null), null);
});
