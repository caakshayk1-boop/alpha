/* Playbook layer tests (Phase 1 foundation, 5 Dec 2026).
   The playbook (PRODUCT_DESIGN___AI_IMPLE.txt §5–§6) is the governing blueprint; packages/ui/src/
   playbook.css is its canonical token layer. These tests pin: (1) every playbook scale value,
   verbatim; (2) the family aliases in tokens.css resolving to the exact values they replaced, so
   the foundation changes no computed value on any live page; (3) both playbook palettes holding
   WCAG AA contrast (≥ 4.5:1) on every text pair, dark included; (4) the dark layer touching only
   the --pb-* names, so it cannot restyle a page that never opted in. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const playbook = readFileSync(new URL('../src/playbook.css', import.meta.url), 'utf8');
const family = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');

function block(css, selectorRe) {
  const m = css.match(selectorRe);
  assert.ok(m, `block ${selectorRe} present`);
  return m[1];
}
function decls(text) {
  const out = {};
  for (const part of text.replace(/\/\*[\s\S]*?\*\//g, '').split(';')) {
    const i = part.indexOf(':');
    if (i < 0) continue;
    const name = part.slice(0, i).trim();
    if (name.startsWith('--')) out[name] = part.slice(i + 1).trim();
  }
  return out;
}
const pbRoot = decls(block(playbook, /:root\s*\{([\s\S]*?)\n\}/));
const pbDark = decls(block(playbook, /\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/));
const famRoot = decls(block(family, /:root\s*\{([\s\S]*?)\n\}/));

function resolve(name, maps, seen = new Set()) {
  assert.ok(!seen.has(name), `var cycle at ${name}`);
  seen.add(name);
  for (const map of maps) {
    if (map[name] != null) {
      const v = map[name];
      const ref = v.match(/^var\((--[\w-]+)\)$/);
      return ref ? resolve(ref[1], maps, seen) : v;
    }
  }
  throw new Error(`unresolved ${name}`);
}

test('playbook spacing scale is the §5 scale, verbatim', () => {
  const want = { '--sp-2': '2px', '--sp-4': '4px', '--sp-8': '8px', '--sp-12': '12px', '--sp-16': '16px', '--sp-24': '24px', '--sp-32': '32px', '--sp-48': '48px', '--sp-64': '64px', '--sp-96': '96px' };
  for (const [k, v] of Object.entries(want)) assert.equal(pbRoot[k], v, k);
  assert.equal(resolve('--card-pad', [pbRoot]), '24px');
  assert.equal(resolve('--card-pad-compact', [pbRoot]), '16px');
  assert.equal(resolve('--section-gap-mobile', [pbRoot]), '32px');
  assert.equal(resolve('--section-gap-desktop', [pbRoot]), '48px');
});

test('playbook type scale is the §5 scale (rem expression of the px scale)', () => {
  const want = { '--text-meta': '0.75rem', '--text-compact': '0.875rem', '--text-body': '1rem', '--text-card-title': '1.25rem', '--text-section': '1.75rem', '--text-hero': '2.5rem', '--text-display': '3.5rem', '--leading-display': '1.25', '--leading-ui': '1.45', '--leading-reading': '1.6' };
  for (const [k, v] of Object.entries(want)) assert.equal(pbRoot[k], v, k);
});

test('playbook radius and grid tokens resolve to the §5 values', () => {
  assert.equal(resolve('--radius-control', [pbRoot]), '8px');
  assert.equal(resolve('--radius-card', [pbRoot]), '12px');
  assert.equal(resolve('--radius-modal', [pbRoot]), '16px');
  assert.equal(resolve('--radius-marketing', [pbRoot]), '24px');
  assert.equal(pbRoot['--grid-max'], '1440px');
  assert.equal(resolve('--grid-gutter-desktop', [pbRoot]), '24px');
  assert.equal(pbRoot['--grid-gutter-tablet'], '20px');
  assert.equal(resolve('--grid-gutter-mobile', [pbRoot]), '16px');
  assert.equal(resolve('--card-gap', [pbRoot]), '24px');
  assert.equal(resolve('--card-gap-compact', [pbRoot]), '16px');
});

test('playbook motion tokens are the §6 tokens, verbatim', () => {
  assert.equal(pbRoot['--motion-micro'], '110ms');
  assert.equal(pbRoot['--motion-fast'], '170ms');
  assert.equal(pbRoot['--motion-standard'], '240ms');
  assert.equal(pbRoot['--motion-deliberate'], '340ms');
  assert.equal(pbRoot['--ease-enter'], 'cubic-bezier(0.16, 1, 0.3, 1)');
  assert.equal(pbRoot['--ease-exit'], 'cubic-bezier(0.4, 0, 1, 1)');
  assert.equal(pbRoot['--ease-move'], 'cubic-bezier(0.2, 0, 0, 1)');
});

test('tokens.css imports the playbook layer first', () => {
  const first = family.split('\n').find((l) => l.trim() && !l.trim().startsWith('/*'));
  assert.equal(first.trim(), '@import "./playbook.css";');
});

test('family aliases resolve to the exact values they replaced (no computed change)', () => {
  const maps = [famRoot, pbRoot];
  const spacing = { '--s1': '4px', '--s2': '8px', '--s3': '12px', '--s4': '16px', '--s6': '24px', '--s8': '32px', '--s12': '48px', '--s16': '64px' };
  for (const [k, v] of Object.entries(spacing)) assert.equal(resolve(k, maps), v, k);
  assert.equal(resolve('--r-s', maps), '8px');
  assert.equal(resolve('--r-m', maps), '12px');
  assert.equal(resolve('--r-l', maps), '16px');
  assert.equal(resolve('--ease-out', maps), 'cubic-bezier(0.16, 1, 0.3, 1)');
  assert.equal(resolve('--t-body', maps), '1rem');
  assert.equal(resolve('--t-small', maps), '0.875rem');
});

/* WCAG contrast, computed from the hex values in the file itself. */
function lum(hex) {
  const c = hex.replace('#', '');
  const f = (i) => { const v = parseInt(c.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(0) + 0.7152 * f(2) + 0.0722 * f(4);
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

function palettePairs(map, label) {
  const text = ['--pb-text', '--pb-text-muted', '--pb-accent', '--pb-info'];
  const grounds = ['--pb-canvas', '--pb-surface', '--pb-surface-raised'];
  for (const fg of text) for (const bg of grounds) {
    assert.ok(ratio(map[fg], map[bg]) >= 4.5, `${label}: ${fg} on ${bg} is ${ratio(map[fg], map[bg]).toFixed(2)}`);
  }
  for (const fg of ['--pb-positive', '--pb-caution', '--pb-negative']) for (const bg of ['--pb-canvas', '--pb-surface']) {
    assert.ok(ratio(map[fg], map[bg]) >= 4.5, `${label}: ${fg} on ${bg} is ${ratio(map[fg], map[bg]).toFixed(2)}`);
  }
}

test('playbook light palette holds AA on every text pair', () => palettePairs(pbRoot, 'light'));
test('playbook dark palette holds AA on every text pair', () => palettePairs(pbDark, 'dark'));

test('dark layer redefines only --pb-* names and the full dark set is present', () => {
  for (const k of Object.keys(pbDark)) assert.ok(k.startsWith('--pb-'), `dark layer touches ${k}`);
  const want = ['--pb-canvas', '--pb-surface', '--pb-surface-raised', '--pb-text', '--pb-text-muted', '--pb-border', '--pb-accent', '--pb-positive', '--pb-caution', '--pb-negative', '--pb-info'];
  for (const k of want) assert.match(pbDark[k] || '', /^#[0-9A-Fa-f]{6}$/, k);
});
