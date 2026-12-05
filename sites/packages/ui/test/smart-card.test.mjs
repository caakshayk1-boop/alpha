import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

/* The SmartCard contract (family purpose programme, Wave A; spec §3 + §6): one foldable card grammar
   for the family — head = label + one decision line + state word + chevron (the whole row the toggle),
   body = server-rendered evidence, foot = source + as-of, mandatory. Motion is DESIGN.md meaning 3
   only. These tests pin the component's rendered anatomy and its CSS contract; behaviour in a real
   browser is verified on the built pages. */

const card = readFileSync(new URL('../src/components/SmartCard.astro', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/components/smart-card.css', import.meta.url), 'utf8');
const base = readFileSync(new URL('../src/base.css', import.meta.url), 'utf8');

test('smart card: one implementation — a details root carrying the id, a summary head', () => {
  assert.match(card, /<details/, 'the card root is a <details>');
  assert.match(card, /id=\{id\}/, 'the root carries the card id for deep-linking');
  assert.match(card, /<summary/, 'the head is a <summary>: the whole row is the toggle');
  assert.match(card, /data-smart-card/, 'the root is marked for the enhancement script');
});

test('smart card: head renders label, then the decision line, then state, then the chevron', () => {
  const label = card.indexOf('smart-card-label');
  const line = card.indexOf('smart-card-line');
  const state = card.indexOf('smart-card-state');
  const chevron = card.indexOf('smart-card-chevron');
  assert.ok(label > -1 && line > label && state > line && chevron > state,
    'head order is label → line → state → chevron');
});

test('smart card: the foot is mandatory — source and as-of render inside the body', () => {
  assert.match(card, /smart-card-foot/, 'a foot element exists');
  assert.match(card, /Source: \{source\}/, 'the foot states its source');
  assert.match(card, /asOf/, 'the foot states its as-of');
  assert.match(card, /hrefLabel/, 'the foot can carry the door to the fuller surface');
});

test('smart card: the empty variant renders no toggle — the slot decides', () => {
  assert.match(card, /Astro\.slots\.has\('default'\)/, 'body presence is read from the default slot');
  assert.match(card, /hasBody \?/, 'the details/summary render is gated on the body existing');
  assert.match(card, /smart-card-static/, 'a body-less card renders as a static card, chevron-free');
});

test('smart card: open is a prop, and deep links open their card', () => {
  assert.match(card, /open=\{open \|\| undefined\}/, 'the open prop reaches the details element');
  assert.match(card, /location\.hash/, 'the enhancement script reads the location hash');
});

test('smart card css: inherited by every site through base.css', () => {
  assert.match(base, /@import '\.\/components\/smart-card\.css';/, 'base.css imports the card styles');
});

test('smart card css: the head meets the 44px floor; motion is meaning 3 only', () => {
  assert.match(css, /\.smart-card > summary \{[^}]*min-height: 44px/, 'the head row is at least 44px tall');
  assert.match(css, /transition: transform var\(--d-micro\) var\(--ease-out\)/, 'the chevron turns over --d-micro (160ms)');
  assert.match(css, /animation: smart-card-in var\(--d-panel\) var\(--ease-out\)/, 'the body fades/rises over --d-panel (180ms)');
  assert.match(css, /translateY\(6px\)/, 'the rise is 6px');
  assert.doesNotMatch(css, /transition:\s*all/, 'no transition: all');
  assert.doesNotMatch(css, /transition:[^;}]*\bheight\b/, 'no height tween — the visible motion is the content\u2019s');
  assert.match(css, /prefers-reduced-motion/, 'reduced motion swaps instantly');
  assert.match(css, /list-style: none/, 'the summary marker is the card\u2019s own chevron, not the browser\u2019s');
});

/* ── the P&L strip on the grammar (spec §3.6): same props, same words, folded ── */

const pnl = readFileSync(new URL('../src/components/PaperPnl.astro', import.meta.url), 'utf8');

test('paper pnl: rebuilt on SmartCard with no prop changes', () => {
  assert.match(pnl, /SmartCard/, 'the strip renders through SmartCard');
  for (const prop of ['open', 'closed', 'openHref', 'closedHref', 'openBasis', 'closedBasis', 'inputs'])
    assert.match(pnl, new RegExp(`\\b${prop}\\b`), `prop ${prop} still received`);
  assert.match(pnl, /\{openBasis\}/, 'the open basis paragraph survives verbatim');
  assert.match(pnl, /\{closedBasis\}/, 'the closed basis paragraph survives verbatim');
});

test('paper pnl: the estimate still resolves client-side — and now updates the head\u2019s state word', () => {
  assert.match(pnl, /data-paper-pnl-live/, 'the live widget marker survives');
  assert.match(pnl, /data-paper-estimate-value/, 'the estimate block survives inside the fold');
  assert.match(pnl, /data-paper-estimate-head/, 'the head carries the estimate state word');
  const mjs = readFileSync(new URL('../src/components/paper-pnl.mjs', import.meta.url), 'utf8');
  assert.match(mjs, /data-paper-estimate-head/, 'bindPnl writes the head state word when the estimate resolves');
});
