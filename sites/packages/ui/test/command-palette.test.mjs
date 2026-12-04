import assert from 'node:assert/strict';
import { test } from 'node:test';
import { availablePaletteItems, filterPaletteItems, paletteItemAvailable } from '../src/components/command-palette.mjs';

const items = [
  { title: 'Book', hint: 'Open paper positions', href: '/book/', group: 'Sections' },
  { title: 'Mark next in queue reviewed', hint: 'Tonight’s queue', action: { event: 'tripwire:mark-next-reviewed' }, requires: '[data-review-queue]', group: 'Actions' },
  { title: 'Download Desk backup', action: { click: '#desk-backup' }, group: 'Actions' },
  { title: 'Download my plan', action: { click: '#plan-download' }, requires: '.plan-sheet', group: 'Actions' },
];

test('filtering matches titles and hints, case-insensitively', () => {
  assert.equal(filterPaletteItems(items, '').length, 4);
  assert.deepEqual(filterPaletteItems(items, 'QUEUE').map((x) => x.title), ['Mark next in queue reviewed']);
  assert.deepEqual(filterPaletteItems(items, 'paper').map((x) => x.title), ['Book']);
});

test('destinations are always available; verbs only when what they need is on the page', () => {
  const has = (sel) => sel === '[data-review-queue]';
  assert.equal(paletteItemAvailable(items[0], has), true);
  assert.equal(paletteItemAvailable(items[1], has), true);
  // A click verb needs its own target when no requirement is stated.
  assert.equal(paletteItemAvailable(items[2], has), false);
  assert.equal(paletteItemAvailable(items[2], (sel) => sel === '#desk-backup'), true);
  // A stated requirement wins over the click target.
  assert.equal(paletteItemAvailable(items[3], (sel) => sel === '#plan-download'), false);
  assert.equal(paletteItemAvailable(items[3], (sel) => sel === '.plan-sheet'), true);
});

test('availablePaletteItems drops dead verbs and keeps the rest in order', () => {
  const none = () => false;
  assert.deepEqual(availablePaletteItems(items, none).map((x) => x.title), ['Book']);
  const all = () => true;
  assert.equal(availablePaletteItems(items, all).length, 4);
});
