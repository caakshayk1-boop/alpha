import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { clampFraction, ringGeometry, RING_BOX, RING_R } from '../src/hero-shapes.mjs';

/* The hero shape kit (DESIGN.md §13.2 (d), §13.6): geometry first — a ring's arc is a
   published proportion or it is nothing. A missing fraction draws no arc; the surface names
   the absence in words. These tests pin the math and the components' anatomy. */

test('ring geometry: the arc is the fraction of the circumference', () => {
  const g = ringGeometry(0.466);
  const c = 2 * Math.PI * RING_R;
  assert.ok(Math.abs(g.circumference - Math.round(c * 1000) / 1000) < 1e-9);
  assert.ok(Math.abs(g.arc - Math.round(0.466 * c * 1000) / 1000) < 1e-9);
  assert.equal(g.dasharray, `${g.arc} ${g.circumference}`);
  assert.equal(g.settleFrom, `0 ${g.circumference}`);
  assert.equal(g.fraction, 0.466);
});

test('ring geometry: a full share is the whole circle, an empty share none of it', () => {
  assert.equal(ringGeometry(1).arc, ringGeometry(1).circumference);
  assert.equal(ringGeometry(0).arc, 0);
});

test('ring geometry: out-of-range shares clamp, never overshoot the circle', () => {
  assert.equal(ringGeometry(2.5).fraction, 1);
  assert.equal(ringGeometry(-0.4).fraction, 0);
});

test('ring geometry: a missing or non-numeric fraction draws no arc', () => {
  for (const bad of [null, undefined, NaN, Infinity, '0.5', {}, []]) {
    assert.equal(clampFraction(bad), null, `${String(bad)} is not a share`);
    assert.equal(ringGeometry(bad), null, `${String(bad)} draws nothing`);
  }
});

test('the ring box is one geometry for the family', () => {
  assert.equal(RING_BOX, 120);
  assert.ok(RING_R < RING_BOX / 2, 'the stroke, centred on the radius, never clips');
});

const ring = readFileSync(new URL('../src/components/HeroRing.astro', import.meta.url), 'utf8');
const circle = readFileSync(new URL('../src/components/HeroCircle.astro', import.meta.url), 'utf8');
const tile = readFileSync(new URL('../src/components/HeroTile.astro', import.meta.url), 'utf8');
const strip = readFileSync(new URL('../src/components/FreshStrip.astro', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/components/hero-shapes.css', import.meta.url), 'utf8');

test('hero ring: geometry comes from the pure module, data from props only', () => {
  assert.match(ring, /from '\.\.\/hero-shapes\.mjs'/, 'the ring draws with hero-shapes.mjs');
  assert.match(ring, /stroke-dasharray=\{g\.dasharray\}/, 'the arc is the geometry’s dasharray');
  assert.match(ring, /\{g && \(/, 'no fraction, no arc element — the track alone stands');
  assert.match(ring, /aria-hidden="true"/, 'the SVG is decoration; the centre text carries the figure');
});

test('hero ring: every shape is a door — href makes the whole disc the link', () => {
  assert.match(ring, /const Tag = href \? 'a' : 'div'/, 'the disc itself is the anchor');
  assert.match(ring, /aria-label=\{href \? label : undefined\}/, 'a linked ring is named; an unlinked one lets its centre speak');
});

test('hero ring: the settle is opt-in per shape and rides the shared driver’s var for the sheen', () => {
  assert.match(ring, /data-settle=\{settle \|\| undefined\}/, 'settle is a prop, not a default');
  assert.match(ring, /data-sheen/, 'the sheen layer is marked for the scroll driver');
  assert.match(css, /--sheen-angle/, 'the sheen’s angle is the driver’s custom property');
  assert.match(css, /prefers-reduced-motion: no-preference/, 'the settle animation exists only where motion is allowed');
  assert.match(css, /animation: hr-draw var\(--d-enter\) var\(--ease-out\)/, 'the settle is the 300ms ease-out token (§13.6.1)');
});

test('hero shapes: no shadow at rest, anywhere (§13.3)', () => {
  assert.ok(!/box-shadow/.test(css), 'the shape kit carries no shadow');
});

test('hero circle and tile: figure and label are props, the whole shape the door', () => {
  for (const [name, src] of [['circle', circle], ['tile', tile]]) {
    assert.match(src, /const Tag = href \? 'a' : 'div'/, `${name}: href makes the shape the link`);
    assert.match(src, /\{figure\}/, `${name}: the figure is a prop`);
    assert.match(src, /\{label\}/, `${name}: the label is a prop`);
  }
  assert.match(tile, /\{foot &&/, 'the tile names its own date in the foot when it differs');
});

const heroStrip = readFileSync(new URL('../src/components/HeroStrip.astro', import.meta.url), 'utf8');
const legend = readFileSync(new URL('../src/components/HeroLegend.astro', import.meta.url), 'utf8');

test('hero strip: one pattern, data in through props only', () => {
  assert.match(heroStrip, /data-hero-strip/, 'the strip is marked for the shared driver');
  assert.match(heroStrip, /items: StripItem\[\]/, 'the core figures arrive as props');
  assert.match(heroStrip, /it\.href \? \(/, 'each figure is a door where its surface gives one');
  assert.match(heroStrip, /<slot \/>/, 'the freshness slot closes the strip — the surface’s own badge');
  assert.match(css, /\.hero-strip \{[^}]*--hs-h: 44px/, 'the strip is 44px by construction — the §7 floor and its §13.5 claim in one number');
  assert.match(css, /\.hero-strip \{[^}]*position: sticky/, 'the strip pins with sticky — CSS, so it pins without the driver too');
  assert.match(css, /opacity: var\(--strip-gain, 0\)/, 'the condense layer rests invisible in flow; the driver fades it in as the strip pins');
});

test('hero legend: one treatment — swatch in the encoding’s tone, label, figure', () => {
  assert.match(legend, /data-tone=\{it\.tone\}/, 'the swatch takes the item’s tone as a name (Wave 2: data-tone mapped in CSS — the sites’ CSPs ban the style attribute that carried --hl-tone in Wave 1)');
  assert.match(css, /\[data-tone="up"\] \{ --tone-v: var\(--up\); \}/, 'the tone names map to the family tokens in the kit CSS');
  assert.match(css, /\.hl-swatch \{[^}]*background: var\(--tone-v/, 'the swatch paints in the mapped tone');
  assert.match(legend, /data-mark=\{it\.mark \?\? 'dot'\}/, 'a disc for a category, a bar for a scale');
  assert.match(legend, /aria-label=\{label\}/, 'the legend is accessibly named');
  assert.match(css, /\.hl-swatch\[data-mark="bar"\]/, 'the bar mark is styled');
});

test('fresh strip: the line is the surface’s, the dating is the family badge’s', () => {
  assert.match(strip, /<FreshnessBadge/, 'the strip closes with the FreshnessBadge');
  assert.match(strip, /<slot \/>/, 'the restated figures are the surface’s own slot');
  assert.match(strip, /\{foot && <p class="fs-foot">/, 'the source line renders when the surface gives one');
});
