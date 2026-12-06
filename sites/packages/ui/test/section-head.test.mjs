import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

/* SectionHead (DESIGN.md §13.1): every section head is two lines — eyebrow, then title — and
   the eyebrow is the labelling system: mono, uppercase, letter-spaced, --ink-3 at the
   --t-label stop. The numbered form is reserved for ordered flows; Rulebook's gold tone is
   the one place gold may label. */

const head = readFileSync(new URL('../src/components/SectionHead.astro', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/components/section-head.css', import.meta.url), 'utf8');

test('the head is eyebrow first, then title — the eyebrow does the labelling', () => {
  const eyebrow = head.indexOf('sec-eyebrow');
  const title = head.indexOf('<Tag');
  assert.ok(eyebrow > -1 && title > eyebrow, 'the eyebrow renders above the title');
  assert.match(head, /eyebrow: string/, 'the eyebrow is a required prop — a head without one is a defect');
});

test('the eyebrow grammar: numbered form for ordered flows, the section’s own date appended', () => {
  assert.match(head, /padStart\(2, '0'\)/, 'numbers render as 01, 02, …');
  assert.match(head, /parts\.join\(' · '\)/, 'the parts join on the family’s middle dot');
  assert.match(head, /dated/, 'a separately-dated section names its date in the eyebrow');
});

test('two forms, one system: cover takes the page stop, section the section stop', () => {
  assert.match(head, /form === 'cover' \? 't-page' : 't-section'/, 'the title takes the role class for its form');
});

test('the eyebrow voice: mono, uppercase, letter-spaced, --ink-3 at the --t-label stop', () => {
  assert.match(css, /font: 600 var\(--t-label\)\/1\.45 var\(--font-mono\)/, 'the label stop in the mono stack');
  assert.match(css, /text-transform: uppercase/);
  assert.match(css, /letter-spacing: 0\.08em/);
  assert.match(css, /color: var\(--ink-3\)/);
});

test('the tones: Rulebook’s gold is the ruling colour; the night tone is the dark accent', () => {
  assert.match(css, /\[data-tone="gold"\] \{ color: var\(--rb-rule\)/, 'gold labels on Rulebook only, via --rb-rule');
  assert.match(css, /\[data-tone="night"\] \{ color: var\(--hue-n\)/, 'night heads take --hue-n');
  assert.match(head, /tone = 'ink'/, 'the default tone is the ink');
});
