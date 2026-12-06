import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { REVEAL_SPEC, armDecision, gainAt, sheenAngleAt, stripGainAt } from '../src/motion.mjs';

/* The motion kit (DESIGN.md §13.6, AOTP-Clean Wave 1): the reveal's shape is a constant, the
   arming decision is a table, and the scroll maths clamp. The non-negotiables are pinned as
   source contracts: no storage (the once-only set is memory), no CSS anywhere hides a
   [data-reveal] section, and the glide exists only where motion is allowed. */

test('the reveal’s shape is the §13.6.2 constant: 8px, 300ms, 15%, the ease-out curve', () => {
  assert.equal(REVEAL_SPEC.distancePx, 8);
  assert.equal(REVEAL_SPEC.durationMs, 300);
  assert.ok(REVEAL_SPEC.durationMs <= 300, 'inside the §5 cap');
  assert.equal(REVEAL_SPEC.threshold, 0.15);
  assert.equal(REVEAL_SPEC.easing, 'cubic-bezier(0.16, 1, 0.3, 1)');
});

test('the reveal’s easing is the family’s --ease-out, not a second curve', () => {
  const playbook = readFileSync(new URL('../src/playbook.css', import.meta.url), 'utf8');
  assert.match(playbook, new RegExp(`--ease-enter: ${REVEAL_SPEC.easing.replace(/[()]/g, '\\$&')};`),
    'playbook.css --ease-enter (aliased to --ease-out in tokens.css) carries the same curve');
});

test('arming: only an unseen, below-fold section, with motion allowed and an observer live', () => {
  assert.equal(armDecision({ reducedMotion: false, hasObserver: true, inView: false }), 'arm');
  assert.equal(armDecision({ reducedMotion: true, hasObserver: true, inView: false }), 'static', 'reduced motion never arms');
  assert.equal(armDecision({ reducedMotion: false, hasObserver: false, inView: false }), 'static', 'no observer, no arming — the section simply stands');
  assert.equal(armDecision({ reducedMotion: false, hasObserver: true, inView: true }), 'static', 'a section already in view never animates');
  assert.equal(armDecision({}), 'static', 'the defaults are the safe ones');
});

test('the header gain: 0 at the cover’s top, 1 as it leaves, clamped and gradual', () => {
  assert.equal(gainAt(0, 600), 0);
  assert.equal(gainAt(300, 600), 0.5);
  assert.equal(gainAt(600, 600), 1);
  assert.equal(gainAt(1200, 600), 1, 'past the cover the gain rests at 1');
  assert.equal(gainAt(-20, 600), 0, 'overscroll never makes it negative');
  assert.equal(gainAt(10, 0), 1, 'no cover: the separated state is the resting state');
  assert.equal(gainAt(0, 0), 0);
});

test('the sheen angle: half a turn across the hero’s own height, then it rests', () => {
  assert.equal(sheenAngleAt(0, 800), 0);
  assert.equal(sheenAngleAt(400, 800), 90);
  assert.equal(sheenAngleAt(800, 800), 180);
  assert.equal(sheenAngleAt(2400, 800), 180, 'the light never loops');
  assert.equal(sheenAngleAt(10, 0), 0);
});

test('the strip condense: 0 in flow, 1 a strip-height past the pin, clamped', () => {
  assert.equal(stripGainAt(100, 200, 44), 0, 'before the pin the strip is in flow');
  assert.equal(stripGainAt(200, 200, 44), 0, 'at the pin the gain is just beginning');
  assert.equal(stripGainAt(222, 200, 44), 0.5);
  assert.equal(stripGainAt(244, 200, 44), 1, 'one strip-height past the pin the condense rests');
  assert.equal(stripGainAt(900, 200, 44), 1, 'and stays there');
  assert.equal(stripGainAt(300, 200, 0), 1, 'a zero-height strip condenses instantly past its pin');
});

const motion = readFileSync(new URL('../src/motion.mjs', import.meta.url), 'utf8');

test('the strip rides the one driver — no second scroll listener', () => {
  assert.match(motion, /data-hero-strip/, 'the driver feeds [data-hero-strip] elements');
  assert.match(motion, /--strip-gain/, 'the driver writes --strip-gain');
  assert.equal((motion.match(/addEventListener\('scroll'/g) || []).length, 1, 'exactly one scroll listener exists in the motion kit');
});
const motionCss = readFileSync(new URL('../src/components/motion.css', import.meta.url), 'utf8');
const base = readFileSync(new URL('../src/base.css', import.meta.url), 'utf8');

test('the once-only set is memory only — no storage key exists for the reveal', () => {
  assert.match(motion, /new WeakSet\(\)/, 'the seen set is an in-memory WeakSet');
  assert.ok(!/localStorage|sessionStorage|indexedDB/.test(motion), 'no storage is touched, so no key is needed or renamed');
});

test('no CSS hides a reveal section: the animation is script-applied or nothing', () => {
  const rulesOnly = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/\[data-reveal\]/.test(rulesOnly(motionCss)), 'motion.css never selects [data-reveal]');
  assert.ok(!/\[data-reveal\]/.test(rulesOnly(base)), 'base.css never selects [data-reveal]');
  assert.match(motion, /el\.animate\(/, 'the reveal animates through WAAPI, leaving the resting DOM the server’s own');
  assert.match(motion, /prefers-reduced-motion: reduce/, 'the init reads the reader’s motion setting before arming anything');
});

test('the sheen freezes under reduced motion — a static gradient, never a moving one', () => {
  assert.match(motion, /freezeSheen/, 'the driver names the reduced-motion freeze');
  assert.match(motion, /!freezeSheen\) for \(const el of sheens\)/, 'the angle is written only when motion is allowed');
});

test('header gain: an opt-in layer, armed only once the driver writes the property', () => {
  assert.match(motionCss, /\[data-header-gain\]\[style\*="--hdr-gain"\]/, 'the layer arms on the driver’s written property — no JS, no change');
  assert.match(motionCss, /opacity: var\(--hdr-gain\)/, 'only the layer’s opacity moves — the header’s box never changes (CLS 0)');
  assert.match(motion, /--hdr-gain/, 'the driver writes --hdr-gain');
  assert.match(motion, /--sheen-angle/, 'the sheen rides the same driver — no second scroll listener');
});

test('anchor glides: smooth only where motion is allowed, nowhere else', () => {
  const media = motionCss.indexOf('prefers-reduced-motion: no-preference');
  const smooth = motionCss.indexOf('scroll-behavior: smooth');
  assert.ok(media > -1 && smooth > media, 'the smooth rule lives inside the no-preference query');
  assert.match(motionCss, /html\[data-glides\]/, 'glides are a document opt-in');
});

test('base.css ships the motion layer to every site (inert until adopted)', () => {
  assert.match(base, /@import '\.\/components\/motion\.css';/, 'base.css imports motion.css');
});

test('DESIGN.md §13 writes the Clean Standard down where Wave 2 will read it', () => {
  const design = readFileSync(new URL('../../../DESIGN.md', import.meta.url), 'utf8');
  for (const clause of ['## 13. The Clean Standard', '### 13.1 Eyebrow wayfinding', '### 13.2 Hairline over box',
    '### 13.3 Surface and shadow discipline', '### 13.4 One job per screen', '### 13.5 Chrome budgets',
    '### 13.6 The motion system', '### 13.7 The hero shape kit', '### 13.8 Colour with purpose']) {
    assert.ok(design.includes(clause), `DESIGN.md carries ${clause}`);
  }
  assert.match(design, /8px rise \+ fade/, 'the reveal’s shape is written in the standard');
  assert.match(design, /never\*\* hidden in CSS/, 'the no-hidden-content rule is written in the standard');
  assert.match(design, /120px/, 'Alpha’s chrome budget is written in the standard');
});
