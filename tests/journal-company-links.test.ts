// 11 Dec 2026: the deploy's link check failed because /reads/ linked /company/SIGMAADV/, a company the
// screen had dropped after its weekly study. The journal now links only to company pages that are built.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { companyPageSyms, COMPANY_SYM } from '../sites/alpha/src/lib/format.ts';

test('companyPageSyms keeps the screen symbols that get a page and nothing else', () => {
  const syms = companyPageSyms([{ sym: 'TCS' }, { sym: 'M&M' }, { sym: 'BAJAJ-AUTO' }, { sym: 'BAD SYM' }, { sym: 'X'.repeat(21) }]);
  assert.deepEqual([...syms].sort(), ['BAJAJ-AUTO', 'M&M', 'TCS']);
  assert.equal(syms.has('SIGMAADV'), false);
});

test('the company pages and the journal use the same rule', () => {
  const company = readFileSync(new URL('../sites/alpha/src/pages/company/[slug]/index.astro', import.meta.url), 'utf8');
  assert.match(company, /s\.rows\.filter\(\(r\) => COMPANY_SYM\.test\(r\.sym\)\)/);
  assert.equal(COMPANY_SYM.test('SIGMAADV'), true);
});

test('the journal links "Company research" only when the company has a page', () => {
  const reads = readFileSync(new URL('../sites/alpha/src/pages/reads/index.astro', import.meta.url), 'utf8');
  const links = reads.match(/.{0,40}<a href=\{companyHref\([^)]*\)\}/g) ?? [];
  assert.ok(links.length > 0);
  for (const l of links) assert.match(l, /hasCompanyPage\.has\(s\.sym\) && <a href=\{companyHref/);
});
