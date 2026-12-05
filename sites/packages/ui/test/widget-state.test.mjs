import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWidgetMachine, classifySuccess, applyWidgetState, WIDGET_STATES } from '../src/widget-state.mjs';

test('the eight states are the contract', () => {
  assert.deepEqual([...WIDGET_STATES], ['idle', 'loading', 'refreshing', 'success-data', 'success-empty', 'partial', 'stale', 'error']);
});

test('classifySuccess: empty first, stale outranks partial, gaps are partial', () => {
  assert.equal(classifySuccess({ valueCount: 0, missingCount: 0 }), 'success-empty');
  assert.equal(classifySuccess({ valueCount: 0, missingCount: 4, isStale: true }), 'success-empty');
  assert.equal(classifySuccess({ valueCount: 3, missingCount: 2, isStale: true }), 'stale');
  assert.equal(classifySuccess({ valueCount: 3, missingCount: 2 }), 'partial');
  assert.equal(classifySuccess({ valueCount: 3, missingCount: 0 }), 'success-data');
});

test('first load: idle -> loading -> success-data, and the value becomes the last good one', () => {
  const seen = [];
  const m = createWidgetMachine({ onState: s => seen.push(s.status) });
  assert.equal(m.state.status, 'idle');
  m.start();
  assert.equal(m.state.status, 'loading');
  m.succeed({ rows: 3 }, { valueCount: 3 });
  assert.equal(m.state.status, 'success-data');
  assert.deepEqual(m.state.lastGood, { rows: 3 });
  assert.deepEqual(seen, ['loading', 'success-data']);
});

test('a refresh keeps the last-known-good on screen, and so does the error that follows it', () => {
  const m = createWidgetMachine();
  m.start(); m.succeed('v1', { valueCount: 1 });
  m.start();
  assert.equal(m.state.status, 'refreshing');
  assert.equal(m.state.value, 'v1');
  m.fail('network down');
  assert.equal(m.state.status, 'error');
  assert.equal(m.state.value, 'v1');
  assert.equal(m.state.lastGood, 'v1');
  assert.equal(m.state.retryable, true);
});

test('an error with nothing behind it has no last good to fall back on', () => {
  const m = createWidgetMachine();
  m.start(); m.fail('no route');
  assert.equal(m.state.status, 'error');
  assert.equal(m.state.lastGood, undefined);
});

test('success-empty carries its reason; partial carries what is missing', () => {
  const m = createWidgetMachine();
  m.start();
  m.succeed([], { valueCount: 0, reason: 'No matches for this screen.' });
  assert.equal(m.state.status, 'success-empty');
  assert.equal(m.state.reason, 'No matches for this screen.');
  m.start(); m.succeed(['a'], { valueCount: 1, missingCount: 2, missing: ['gold', 'silver'] });
  assert.equal(m.state.status, 'partial');
  assert.deepEqual(m.state.missing, ['gold', 'silver']);
});

test('reset returns to idle and forgets the last good value', () => {
  const m = createWidgetMachine();
  m.start(); m.succeed('v1', { valueCount: 1 }); m.reset();
  assert.equal(m.state.status, 'idle');
  assert.equal(m.state.lastGood, undefined);
  m.start();
  assert.equal(m.state.status, 'loading'); // not refreshing: nothing is being kept
});

test('applyWidgetState stamps data-state and tracks aria-busy only in flight', () => {
  const attrs = {};
  const root = { dataset: {}, setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: k => { delete attrs[k]; } };
  applyWidgetState(root, { status: 'loading' });
  assert.equal(root.dataset.state, 'loading');
  assert.equal(attrs['aria-busy'], 'true');
  applyWidgetState(root, { status: 'success-data' });
  assert.equal(root.dataset.state, 'success-data');
  assert.equal(attrs['aria-busy'], undefined);
});
