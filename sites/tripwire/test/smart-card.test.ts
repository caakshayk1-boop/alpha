/* Wave A (family purpose programme): the Barometer becomes a SmartCard — the gate's verdict line in
 * the head, its checks behind the fold — and the live gate runtime (scripts/gate-live.ts) must keep
 * working against it: the data-gate-region / data-gate-date attributes are its contract, and the
 * markup it injects on a newer generation must be the card's own anatomy, not the retired panel's. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const baro = readFileSync(new URL('../src/components/Barometer.astro', import.meta.url), 'utf8');
const live = readFileSync(new URL('../src/scripts/gate-live.ts', import.meta.url), 'utf8');

test('barometer: renders as a SmartCard with the gate attributes verbatim on its root', () => {
  assert.match(baro, /SmartCard/, 'the barometer renders through the shared SmartCard');
  assert.match(baro, /'data-gate-region': 'barometer'/, 'data-gate-region survives verbatim');
  assert.match(baro, /'data-gate-date': b\.date/, 'data-gate-date carries the gate\u2019s own date');
  assert.match(baro, /'data-gate-date': ''/, 'the unpublished state carries an empty gate date, as before');
});

test('barometer: the head carries the verdict line; the checks stand in the body', () => {
  assert.match(baro, /line=\{`Gate \$\{b\.on \? 'on' : 'off'\} · /, 'the head line is gate word + passed count + close date');
  assert.match(baro, /baro-checks/, 'the four checks render inside the card (the fold\u2019s body)');
  assert.match(baro, /class="baro-bar"/, 'the segmented bar renders inside the card');
  assert.match(baro, /source="the Swing feed"/, 'the foot\u2019s source stands as before (rendered as \u201cSource: the Swing feed\u201d)');
});

test('gate-live: a newer generation restates the card in the card\u2019s own anatomy', () => {
  assert.match(live, /smart-card-head/, 'the injected head is the SmartCard head');
  assert.match(live, /<summary/, 'the injected toggle is the card\u2019s summary');
  assert.match(live, /smart-card-foot/, 'the injected foot is the card foot');
  assert.doesNotMatch(live, /baro-head/, 'the retired panel header is gone from the runtime template');
});
