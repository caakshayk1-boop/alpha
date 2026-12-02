import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const source = readFileSync(new URL('../src/components/terminal-theme.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/components/terminal-theme.css', import.meta.url), 'utf8');
const key = 'askakshay:terminal:v1';
function page(store = new Map(), { unavailable = false } = {}) {
  const dataset = {}, attr = {}, listeners = {};
  const button = { hidden: true, setAttribute: (k, v) => { attr[k] = v; }, addEventListener: (name, cb) => { listeners['button:' + name] = cb; } };
  const chrome = { setAttribute: (k, v) => { attr['meta:' + k] = v; } };
  const document = { documentElement: { dataset }, querySelector: (s) => s.startsWith('meta') ? chrome : button,
    addEventListener: (name, cb) => { listeners['document:' + name] = cb; } };
  const window = { addEventListener: (name, cb) => { listeners['window:' + name] = cb; } };
  const localStorage = { getItem: (k) => { if (unavailable) throw Error('blocked'); return store.get(k); },
    setItem: (k, v) => { if (unavailable) throw Error('blocked'); store.set(k, v); } };
  runInNewContext(source, { document, window, localStorage });
  return { dataset, attr, button, ready: () => listeners['document:DOMContentLoaded'](),
    click: () => listeners['button:click'](), sync: (event, detail) => listeners['window:' + event](detail) };
}
test('clean origins start in light mode; toggle persists both states and ARIA mirrors selection', () => {
  const store = new Map(), first = page(store);
  assert.equal(first.dataset.theme, undefined);
  first.ready();
  assert.equal(first.button.hidden, false);
  assert.equal(first.attr['aria-pressed'], 'false');
  first.click();
  assert.equal(first.dataset.theme, 'terminal');
  assert.equal(first.attr['meta:content'], '#0D0D11');
  assert.equal(store.get(key), 'terminal');
  const restored = page(store);
  assert.equal(restored.dataset.theme, 'terminal', 'restored before DOM is ready');
  restored.ready();
  assert.equal(restored.attr['aria-pressed'], 'true');
  restored.click();
  assert.equal(restored.dataset.theme, undefined);
  assert.equal(restored.attr['meta:content'], '#F6F7F9');
  assert.equal(page(store).dataset.theme, undefined);
});
test('storage unavailable or invalid stays light by default, and can still toggle on the page', () => {
  const denied = page(new Map(), { unavailable: true });
  denied.ready(); denied.click();
  assert.equal(denied.dataset.theme, 'terminal');
  denied.sync('pageshow', { persisted: true });
  assert.equal(denied.dataset.theme, 'terminal');
  assert.equal(page(new Map([[key, 'invalid']])).dataset.theme, undefined);
});
test('storage changes and a back-forward cache restore synchronize the toggle', () => {
  const store = new Map(), tab = page(store);
  tab.ready();
  store.set(key, 'terminal'); tab.sync('storage', { key });
  assert.equal(tab.attr['aria-pressed'], 'true');
  store.set(key, 'light'); tab.sync('pageshow', { persisted: true });
  assert.equal(tab.attr['aria-pressed'], 'false');
});
const colors = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[\da-f]{6})\b/gi)].map(m => [m[1], m[2]]));
const luma = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i+2), 16)/255)
  .map((v) => v <= .04045 ? v/12.92 : ((v + .055) / 1.055)**2.4)
  .reduce((n, c, i) => n + c * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => (Math.max(luma(a), luma(b)) + .05) / (Math.min(luma(a), luma(b)) + .05);
test('Terminal text/state tokens pass 4.5:1; button border and focus/token accents pass 3:1', () => {
  for (const bg of ['paper', 'surface', 'surface-2']) {
    for (const fg of ['ink','ink-2','ink-3','up','down','state','saffron-text']) {
      assert.ok(contrast(colors[bg], colors[fg]) >= 4.5, fg + ' on ' + bg);
    }
    assert.ok(contrast(colors[bg], colors['line-strong']) >= 3, 'border on ' + bg);
  }
});

const tokens = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');
const editorial = Object.fromEntries([...tokens.matchAll(/--editorial-([\w-]+):\s*(#[\da-f]{6})\b/gi)].map(m => [m[1], m[2]]));
test('editorial red remains legible on both reading and Terminal surfaces', () => {
  assert.ok(contrast(editorial.ember, editorial.ink) >= 4.5);
  assert.ok(contrast(editorial['ember-hot'], editorial.ink) >= 4.5);
  for (const lightSurface of ['#FFFFFF', '#F6F7F9', '#EEF1F5']) {
    assert.ok(contrast(editorial['red-print'], lightSurface) >= 4.5);
  }
  assert.ok(contrast(editorial.ember, editorial.night) >= 3);
  assert.ok(contrast(editorial['ember-hot'], colors.surface) >= 4.5);
});
