import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

/* The evidence contract (blueprint §4 Rule 5, §7 W-03, §13; Phase 1 part 3): every consequential
   figure carries its evidence — claim, observed value, comparison, method, source, data date,
   coverage, caveat — built only from strings the publishing surface already prints. These tests pin
   the model's normalisation (missing stays missing, nothing is invented), the URL contract (the
   evidence id lives in ?evidence= and nothing else in the address is disturbed), the drawer's
   rendered anatomy and §13 behaviour, and SmartMetricCard's §13 anatomy. Behaviour in a real
   browser is verified on the built pages (evidence-drawer.browser.cjs). */

const { EVIDENCE_PARAM, EVIDENCE_ROWS, evidenceRecord, evidenceRecords, evidenceById, evidenceIdFromUrl, urlWithEvidence }
  = await import('../src/evidence.mjs');

/* ── the model ── */

test('evidence: a full record keeps every published field, in the blueprint order', () => {
  const rec = evidenceRecord({
    id: 'score', claim: 'Score: 28.0 of 100', value: '28.0', comparison: 'Up 1.2 since the previous screen',
    method: 'Published weights: 35% quality.', source: 'Alpha screen', sourceHref: '/about/#screen',
    date: 'edition of 4 December 2026', coverage: 'Inputs 80% complete', caveat: 'A ranking aid, not a rating',
  });
  assert.deepEqual(Object.keys(rec), ['id', 'claim', 'value', 'source', 'comparison', 'method', 'date', 'coverage', 'caveat', 'sourceHref']);
  assert.deepEqual(EVIDENCE_ROWS.map(([k]) => k), ['value', 'comparison', 'method', 'coverage', 'caveat'],
    'the drawer rows follow the chain: observed → comparison → method → coverage → caveat');
});

test('evidence: a record exists only with an id, a claim, a value and a source', () => {
  for (const bad of [null, undefined, 42, {}, { id: 'x' }, { id: 'x', claim: 'c', value: '1' },
    { id: ' ', claim: 'c', value: '1', source: 's' }, { id: 'x', claim: 'c', value: '1', source: '' }])
    assert.equal(evidenceRecord(bad), null, JSON.stringify(bad));
});

test('evidence: unpublished fields are absent, never filled in', () => {
  const rec = evidenceRecord({ id: 'rsi', claim: 'RSI state', value: '57.3', source: 'Alpha screen' });
  assert.deepEqual(Object.keys(rec).sort(), ['claim', 'id', 'source', 'value']);
});

test('evidence: a source link is kept only when it is a path or an https URL', () => {
  const base = { id: 'a', claim: 'c', value: '1', source: 's' };
  assert.equal(evidenceRecord({ ...base, sourceHref: '/about/#screen' }).sourceHref, '/about/#screen');
  assert.equal(evidenceRecord({ ...base, sourceHref: 'https://example.com/x' }).sourceHref, 'https://example.com/x');
  for (const bad of ['http://example.com', 'javascript:alert(1)', 'data:text/html,x', 'about'])
    assert.equal(evidenceRecord({ ...base, sourceHref: bad }).sourceHref, undefined, bad);
});

test('evidence: records are deduped by id, first wins; lookup misses answer null', () => {
  const list = evidenceRecords([
    { id: 'a', claim: 'first', value: '1', source: 's' },
    { id: 'a', claim: 'second', value: '2', source: 's' },
    { id: 'b', claim: 'third', value: '3', source: 's' },
    { nope: true },
  ]);
  assert.equal(list.length, 2);
  assert.equal(evidenceById(list, 'a').claim, 'first');
  assert.equal(evidenceById(list, 'zzz'), null);
  assert.deepEqual(evidenceRecords('not an array'), []);
});

/* ── the URL contract ── */

test('evidence url: the id is read from ?evidence= only — never the fragment', () => {
  assert.equal(EVIDENCE_PARAM, 'evidence');
  assert.equal(evidenceIdFromUrl('https://alpha.test/company/RELIANCE/?evidence=score'), 'score');
  assert.equal(evidenceIdFromUrl('/company/RELIANCE/#score'), null);
  assert.equal(evidenceIdFromUrl('/company/RELIANCE/'), null);
});

test('evidence url: opening and closing disturb nothing else in the address', () => {
  const before = '/screen/?sector=Banks&sort=comp#fig-h';
  const opened = urlWithEvidence(before, 'pe');
  assert.equal(opened, '/screen/?sector=Banks&sort=comp&evidence=pe#fig-h');
  assert.equal(urlWithEvidence(opened, null), before);
  assert.equal(urlWithEvidence('https://alpha.test/company/RELIANCE/', 'rsi'),
    'https://alpha.test/company/RELIANCE/?evidence=rsi');
});

/* ── the drawer component ── */

const drawer = readFileSync(new URL('../src/components/EvidenceDrawer.astro', import.meta.url), 'utf8');
const ctrl = readFileSync(new URL('../src/components/evidence-drawer.mjs', import.meta.url), 'utf8');
const drawerCss = readFileSync(new URL('../src/components/evidence-drawer.css', import.meta.url), 'utf8');

test('evidence drawer: a complementary region labelled by its claim title', () => {
  assert.match(drawer, /<aside class="evidence-drawer" aria-labelledby=\{`\$\{id\}-title`\}/,
    'the drawer is an <aside> whose accessible name is the claim title (§13: no modal role)');
  assert.doesNotMatch(drawer, /role="dialog"/, 'not a dialog — the page behind stays live');
  assert.match(drawer, /tabindex="-1" data-evidence-title/, 'the title takes focus on open');
  assert.match(drawer, /data-evidence-root data-evidence-records=\{JSON\.stringify\(records\)\} hidden/,
    'the root starts hidden and carries only the records the page supplied');
  assert.match(drawer, /data-evidence-close aria-label="Close evidence"/, 'a visible Close control (§13 mobile sheet)');
  assert.match(drawer, /data-evidence-rows/, 'the field rows have their mount');
  assert.match(drawer, /data-evidence-source/, 'the source has its mount');
  assert.match(drawer, /data-evidence-date hidden/, 'the date line exists and hides when unpublished');
});

test('evidence drawer: behaviour is the §13 checklist', () => {
  assert.match(ctrl, /s\.title\.focus\(\{ preventScroll: true \}\)/, 'focus moves to the title on open');
  assert.match(ctrl, /trigger\.focus\(\{ preventScroll: true \}\)/, 'closing returns focus to the invoking control');
  assert.match(ctrl, /e\.key !== 'Escape'/, 'Escape closes');
  assert.match(ctrl, /urlWithEvidence\(location\.href, id\)/, 'opening writes the evidence id into the URL');
  assert.match(ctrl, /urlWithEvidence\(location\.href, null\)/, 'closing removes it');
  assert.match(ctrl, /evidenceIdFromUrl\(location\.href\)/, 'a shared/refreshed link restores its drawer');
  assert.match(ctrl, /focus: false/, 'a restored drawer does not steal focus');
  assert.match(ctrl, /astro:page-load/, 'the drawer rebinds after a page turn');
  assert.doesNotMatch(ctrl, /\bfetch\(/, 'nothing is fetched — the evidence was published with the page');
});

test('evidence drawer css: a fixed overlay — the page behind cannot shift', () => {
  assert.match(drawerCss, /\.evidence-root \{ position: fixed;/, 'the root is out of flow');
  assert.match(drawerCss, /\.evidence-drawer \{[^}]*height: 100dvh/, 'the drawer is full height');
  assert.match(drawerCss, /animation: evidence-in var\(--d-panel\) var\(--ease-out\)/,
    'the entrance is --d-panel (180ms, under the 300ms cap) on the family ease-out');
  assert.match(drawerCss, /@keyframes evidence-in \{ from \{ opacity: 0; transform: translateX\(24px\)/,
    'transform + opacity only');
  assert.doesNotMatch(drawerCss, /transition:\s*all/, 'no transition: all');
  assert.match(drawerCss, /@media \(max-width: 760px\)[\s\S]*?\.evidence-drawer \{ width: 100vw/,
    'on mobile the drawer is the full-width, full-height sheet');
  assert.match(drawerCss, /prefers-reduced-motion/, 'reduced motion stills the entrance');
  assert.match(drawerCss, /@media print/, 'an open drawer prints with the page (W-03: printable)');
  assert.match(drawerCss, /\.evidence-open \{[^}]*width: 44px; height: 44px/,
    'the Explain trigger meets the 44px floor (DESIGN.md §7)');
  assert.match(drawerCss, /\.evidence-close \{ min-height: 44px/, 'the Close control meets the 44px floor');
});

/* ── SmartMetricCard ── */

const metric = readFileSync(new URL('../src/components/SmartMetricCard.astro', import.meta.url), 'utf8');
const metricCss = readFileSync(new URL('../src/components/smart-metric-card.css', import.meta.url), 'utf8');

test('smart metric card: the §13 anatomy — label, figure, change, citation foot', () => {
  assert.match(metric, /<article class:list=\{\['metric-card', className\]\} aria-labelledby=\{labelId\}/,
    'an article named by its label');
  const label = metric.indexOf('metric-card-label');
  const value = metric.indexOf('metric-card-value');
  const delta = metric.indexOf('metric-card-delta');
  const foot = metric.indexOf('metric-card-foot');
  assert.ok(label > -1 && value > label && delta > value && foot > delta,
    'anatomy order is label → value → change → foot');
  assert.match(metric, /aria-label=\{`\$\{label\}: \$\{value\}`\}/, 'the figure announces itself with its label');
  assert.match(metric, /As of \{asOf\}/, 'the foot states its as-of');
  assert.match(metric, /\{sourceLabel\}/, 'the foot states its source');
});

test('smart metric card: the Explain affordance exists only with an evidence id — no dead controls', () => {
  assert.match(metric, /\{evidenceId && \(/, 'the Explain button is gated on an evidence id');
  assert.match(metric, /data-evidence-open=\{evidenceId\} aria-expanded="false" aria-label=\{`Explain \$\{label\}`\}/,
    'the Explain button opens the drawer and says what it explains');
  assert.match(metric, /\{evidenceId \? \(/, 'the source is a button only when it can open evidence');
  assert.match(metric, /data-tone=\{change\.tone \?\? 'neutral'\}/, 'the change carries its tone as data, its words as text');
});

test('smart metric card css: stable numerals, tone tokens, the 44px floors', () => {
  assert.match(metricCss, /\.metric-card-value \{[^}]*font-variant-numeric: tabular-nums/,
    'the figure is typographically stable (Rule 8)');
  assert.match(metricCss, /\[data-tone="positive"\] \{ color: var\(--up\)/, 'positive prints in the family up token');
  assert.match(metricCss, /\[data-tone="negative"\] \{ color: var\(--down\)/, 'negative prints in the family down token');
  assert.match(metricCss, /\.metric-card-head \{[^}]*min-height: 44px/, 'the head row meets the floor');
  assert.match(metricCss, /\.metric-card-foot \{[^}]*min-height: 44px/, 'the foot row meets the floor');
  assert.doesNotMatch(metricCss, /animation:/, 'a metric card never animates its figure');
});
