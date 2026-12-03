import test from 'node:test';
import assert from 'node:assert/strict';
import { connectScrollProgress, readingProgress } from '../src/components/scroll-progress.mjs';

test('visible progress uses only the scroll range, clamps overscroll and hides at top or no range', () => {
  for (const args of [[0, 2000, 800], [-40, 2000, 800], [2, 801, 800], [20, 300, 800], [NaN, 1000, 800]]) {
    assert.deepEqual(readingProgress(...args), { percent: 0, visible: false });
  }
  assert.deepEqual(readingProgress(300, 2000, 800), { percent: 25, visible: true });
  assert.deepEqual(readingProgress(1195, 2000, 800), { percent: 99, visible: true });
  assert.deepEqual(readingProgress(1199.5, 2000, 800), { percent: 100, visible: true });
  assert.deepEqual(readingProgress(1300, 2000, 800), { percent: 100, visible: true });
});

function fixture(reduce) {
  const value = {}, description = {}, attrs = new Map(), sheet = {};
  const handlers = {}, buttonHandlers = {}, frames = [], watch = [], calls = [];
  const meter = { setAttribute: (name, v) => attrs.set(name, v) };
  const heading = {
    hasAttribute: (name) => attrs.has(name),
    setAttribute: (name, v) => attrs.set(name, v),
    focus: (options) => { assert.deepEqual(options, { preventScroll: true }); doc.activeElement = heading; },
  };
  const root = { scrollTop: 0, scrollHeight: 700, clientHeight: 700 };
  const doc = { scrollingElement: root, documentElement: root, body: sheet, querySelector: () => heading, activeElement: null };
  const button = { hidden: true, addEventListener: (k, cb) => { buttonHandlers[k] = cb; },
    querySelector: (k) => ({ '[data-scroll-progress-value]': value, '[data-scroll-progress-description]': description, '[data-scroll-progress-meter]': meter })[k] };
  const view = {
    addEventListener: (k, cb, opts) => { handlers[k] = [cb, opts]; },
    requestAnimationFrame: (cb) => frames.push(cb),
    ResizeObserver: class { constructor(cb) { handlers.observer = [cb]; } observe(el) { watch.push(el); } },
    scrollTo: (o) => calls.push(o), matchMedia: () => ({ matches: reduce }),
  };
  connectScrollProgress(button, view, doc);
  const pump = () => frames.splice(0).forEach((fn) => fn());
  return { value, description, attrs, handlers, frames, watch, calls, root, doc, button, buttonHandlers, heading, pump };
}

test('scroll/resize updates coalesce, dynamic height changes recompute and a non-scrolling control is hidden', () => {
  const f = fixture(true);
  f.pump();
  assert.equal(f.button.hidden, true);
  assert.equal(f.handlers.scroll[1].passive, true);
  assert.ok(f.watch.includes(f.doc.body));
  assert.ok(f.watch.includes(f.heading));
  f.root.scrollHeight = 1200; f.root.scrollTop = 250;
  f.handlers.scroll[0](); f.handlers.resize[0](); f.handlers.observer[0]();
  assert.equal(f.frames.length, 1);
  f.pump();
  assert.equal(f.button.hidden, false);
  assert.equal(f.value.textContent, '50%');
  assert.equal(f.description.textContent, '50% of the page scrolled');
  assert.equal(f.attrs.get('stroke-dasharray'), '50 100');
  f.root.scrollHeight = 1700; f.handlers.observer[0](); f.pump();
  assert.equal(f.value.textContent, '25%');
  f.doc.activeElement = f.button;
  f.root.scrollHeight = 700; f.handlers.observer[0](); f.pump();
  assert.equal(f.button.hidden, true);
  assert.equal(f.doc.activeElement, f.heading);
});

test('return to top moves focus to the article start and respects reduced motion', () => {
  for (const [reduce, behavior] of [[true, 'instant'], [false, 'smooth']]) {
    const f = fixture(reduce);
    f.buttonHandlers.click();
    assert.equal(f.doc.activeElement, f.heading);
    assert.equal(f.attrs.get('tabindex'), '-1');
    assert.deepEqual(f.calls, [{ top: 0, behavior }]);
  }
});
