import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

/* RuledRows (DESIGN.md §13.2): like items as rows separated by --rule hairlines inside one
   unboxed group — no per-row border, no per-row ground, no per-row radius, no shadow. The
   recessed ground is one surface under the whole group; tappable rows give their link or
   button the row's whole width at the 44px floor. */

const rows = readFileSync(new URL('../src/components/RuledRows.astro', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/components/ruled-rows.css', import.meta.url), 'utf8');

test('the group is a named list; the rows are the surface’s own children', () => {
  assert.match(rows, /<ul class="ruled-rows" role="list" aria-label=\{label\}/, 'one list, accessibly named');
  assert.match(rows, /<slot \/>/, 'rows come from the surface — figures, words and order unchanged');
});

test('hairlines separate the rows; the first row carries none above it', () => {
  assert.match(css, /\.ruled-rows > li \{ border-top: 1px solid var\(--rule, var\(--line\)\); \}/, 'a 1px hairline separator above each row (--rule where a site defines it, --line otherwise)');
  assert.match(css, /\.ruled-rows > li:first-child \{ border-top: 0; \}/, 'no line above the group’s first row');
});

test('nothing is boxed: no per-row border, ground, radius or shadow', () => {
  assert.ok(!/box-shadow/.test(css), 'no shadow');
  assert.ok(!/border-radius/.test(css), 'rows are square (§13.3)');
  assert.ok(!/\.ruled-rows > li \{[^}]*background/.test(css), 'no per-row ground');
  assert.ok(!/\.ruled-rows > li \{[^}]*border: /.test(css), 'no full border around a row — the separator is a top line only');
});

test('the recessed ground is one surface under the whole group', () => {
  assert.match(css, /\.ruled-rows\[data-ground="recessed"\] \{ background: var\(--surface-2\)/, 'the group may sit on --surface-2');
});

test('tappable rows: the whole width is the hit area, at the 44px floor', () => {
  assert.match(css, /\.ruled-rows\[data-hit\] > li > a/, 'hit rows style their link');
  assert.match(css, /min-height: 44px/, 'the §7 floor');
  assert.match(css, /width: 100%/, 'the whole width is the target');
});
