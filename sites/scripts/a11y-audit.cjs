// The family accessibility audit (blueprint Phase 1, playbook §14 P1-06 + §15 + §21, Ticket 10): axe-core over
// every primary route of a built site, plus a keyboard smoke walk and a reduced-motion pass on the home page.
// Run after a site's build, as the last step of its `check` script:
//   node ../scripts/a11y-audit.cjs <alpha|tripwire|rulebook>
// Serves the site's dist offline exactly like the per-site check-routes.cjs journeys do. Primary routes are
// enumerated from the built home page's own tab bar + footer legal links — the route-matrix precedent
// (scripts/route-matrix.mjs) — never from a list kept here.
//
// REPORTING FIRST: by default this prints the full violation report and exits 0, so the check flow carries the
// signal without breaking on the known baseline. THE GATE FLIP IS ONE LINE: prefix the invocation in each
// site's package.json check script with A11Y_GATE=1 — then any serious/critical axe violation, any keyboard
// failure, or any reduced-motion failure exits 1.
// Playwright is not a sites dependency: it lives in the repo-root install and the apps'
// installs, and not every CI job that runs a site's `check` has it (or a browser) available
// — e.g. lockedfree.yml's build step and deploy.yml run the check with only the sites
// install present. Resolve it from wherever the family keeps it; when neither the package
// nor a browser can be had, SKIP with a loud notice (exit 0) instead of failing the deploy:
// the audit is report-first, and it runs in full in the Tripwire pipeline and locally.
// The day it becomes a hard gate (A11Y_GATE=1), the gate jobs must provide the browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const site = process.argv[2];
if (!['alpha', 'tripwire', 'rulebook'].includes(site)) { console.error('usage: node a11y-audit.cjs <alpha|tripwire|rulebook>'); process.exit(2); }
const GATE = process.env.A11Y_GATE === '1';
const DIST = path.join(__dirname, '..', site, 'dist');
const ORIGIN = { alpha: 'https://alpha.test', tripwire: 'https://tripwire.test', rulebook: 'https://lockedfree.test' }[site];

function fromFamilyHomes(rel) {
  const here = __dirname; // sites/scripts
  const homes = [
    path.join(here, '..', '..', 'node_modules'),
    path.join(here, '..', '..', 'apps', 'lockedfree', 'node_modules'),
    path.join(here, '..', '..', 'apps', 'tripwire', 'node_modules'),
    path.join(here, '..', 'node_modules'),
  ];
  for (const h of homes) {
    const p = path.join(h, rel);
    if (fs.existsSync(p)) return p;
  }
  return null;
}
function skipNotice(what) {
  console.log(`a11y-audit [${site}]: SKIPPED — ${what} is unavailable in this job, so the audit did not run. It runs in full in the Tripwire pipeline and locally; this skip is not a pass.`);
  process.exit(0);
}
let chromium = null;
try { chromium = require('playwright').chromium; } catch { /* fall through to the family homes */ }
if (!chromium) {
  const p = fromFamilyHomes('playwright');
  if (p) { try { chromium = require(p).chromium; } catch { /* handled below */ } }
}
if (!chromium) skipNotice('playwright');
let axePath = null;
try { axePath = require.resolve('axe-core/axe.min.js'); } catch { /* fall through */ }
if (!axePath) axePath = fromFamilyHomes(path.join('axe-core', 'axe.min.js'));
if (!axePath) skipNotice('axe-core');
const axeSource = fs.readFileSync(axePath, 'utf8');

if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error(`${site}: dist/index.html is missing — run the build first`); process.exit(1); }

/* Primary routes, from the built navigation itself (same enumeration as route-matrix.mjs). */
const homeHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const tabBlock = homeHtml.match(/<nav\b[^>]*\bclass="tabbar-m"[\s\S]*?<\/nav>/)?.[0] ?? '';
const tabRoutes = [...tabBlock.matchAll(/href="(\/[^"#?]*)/g)].map((m) => m[1]);
const legalRoutes = [...homeHtml.matchAll(/href="(\/(?:privacy|terms)\/)"/g)].map((m) => m[1]);
const routes = [...new Set(['/', ...tabRoutes, ...legalRoutes])];

const serve = (ctx) => ctx.route(`${ORIGIN}/**`, async (route) => {
  const p = decodeURIComponent(new URL(route.request().url()).pathname);
  if (p.startsWith('/api/')) return route.fulfill({ status: 503, body: '{}' });
  if (site === 'tripwire' && p === '/data/screen.json' && !fs.existsSync(path.join(DIST, p))) {
    return route.fulfill({ json: { rows: [{ sym: 'TCS', last_date: '2026-11-30', price: 3200, rsi: 55 }] } });
  }
  const file = path.join(DIST, p, p.endsWith('/') ? 'index.html' : '');
  if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ path: file });
});

(async () => {
  const launch = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : (process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {});
  let b;
  try { b = await chromium.launch(launch); }
  catch { skipNotice('a chromium browser'); }
  const findings = [];   // gate-relevant failures (keyboard / reduced motion)
  const axeByRule = new Map(); // ruleId -> { impact, help, pages: Map(route -> {nodes, sample}) }
  let axeTotals = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  try {
    /* ── axe over every primary route (desktop width: the full chrome is in play) ── */
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-IN', serviceWorkers: 'block' });
    await serve(ctx);
    const pg = await ctx.newPage(); pg.setDefaultTimeout(15000);
    for (const r of routes) {
      await pg.goto(ORIGIN + r, { waitUntil: 'load' }).catch(() => {});
      await pg.waitForTimeout(1200);
      await pg.addScriptTag({ content: axeSource });
      const violations = await pg.evaluate(async () => {
        const res = await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
          resultTypes: ['violations'],
        });
        return res.violations.map((v) => ({ id: v.id, impact: v.impact ?? 'minor', help: v.help, nodes: v.nodes.map((n) => ({ target: n.target.join(' '), summary: (n.failureSummary ?? '').split('\n')[1] ?? '' })) }));
      });
      for (const v of violations) {
        axeTotals[v.impact] = (axeTotals[v.impact] ?? 0) + v.nodes.length;
        if (!axeByRule.has(v.id)) axeByRule.set(v.id, { impact: v.impact, help: v.help, pages: new Map() });
        const entry = axeByRule.get(v.id);
        entry.pages.set(r, { nodes: v.nodes.length, sample: v.nodes[0]?.target ?? '', summary: v.nodes[0]?.summary ?? '' });
      }
    }
    await ctx.close();

    /* ── keyboard smoke on the home page (phone width: the tab bar is in the tab order) ── */
    const kctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-IN', serviceWorkers: 'block' });
    await serve(kctx);
    const k = await kctx.newPage(); k.setDefaultTimeout(15000);
    await k.goto(ORIGIN + '/', { waitUntil: 'load' }).catch(() => {});
    await k.waitForTimeout(1200);
    const walk = [];
    for (let i = 0; i < 120; i++) {
      await k.keyboard.press('Tab');
      const d = await k.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return { lost: true };
        const cs = getComputedStyle(el);
        const label = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        /* Identity is the structural DOM path, not the label: two different links may share a label
           (e.g. a footer "Data status" and the status link) without being the same stop. */
        let key = ''; for (let n = el; n && n !== document.body; n = n.parentElement) { const sib = [...n.parentElement.children].indexOf(n); key = `${n.tagName}:${sib}/${key}`; }
        return {
          lost: false,
          key,
          desc: `${el.tagName.toLowerCase()} "${label}"`,
          inTabbar: !!el.closest('.tabbar-m'),
          inMain: !!el.closest('main'),
          isSearch: /search/i.test(label) || el.getAttribute('type') === 'search' || !!el.closest('[data-alpha-search-open], [data-search-open]'),
          focusShown: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none',
        };
      });
      if (d.lost) {
        /* Tabbing past the last focusable hands focus to the browser chrome — that is the end of the
           walk, not a loss, provided the walk already reached the tab bar and the main content. */
        if (!(walk.some((w) => w.inTabbar) && walk.some((w) => w.inMain))) findings.push('keyboard: focus was lost to <body> before the walk reached the tab bar and main content');
        break;
      }
      walk.push(d);
      if (walk.length >= 12 && walk.slice(0, -1).some((w, j) => w.key === d.key && walk.length - 1 - j < 12)) {
        findings.push(`keyboard: focus looped back to ${d.desc} within 12 tabs — a trap or a very short cycle`); break;
      }
    }
    const noVisible = [...new Set(walk.filter((w) => !w.focusShown).map((w) => w.desc))];
    for (const d of noVisible) findings.push(`keyboard: no visible focus indication on ${d}`);
    if (!walk.some((w) => w.inTabbar)) findings.push('keyboard: Tab walk never reached the tab bar (.tabbar-m)');
    if (!walk.some((w) => w.isSearch)) findings.push('keyboard: Tab walk never reached the search control');
    if (!walk.some((w) => w.inMain)) findings.push('keyboard: Tab walk never reached a primary content action in <main>');
    console.log(`${site}: keyboard walk — ${walk.length} stops, tabbar ${walk.some((w) => w.inTabbar) ? 'reached' : 'NOT reached'}, search ${walk.some((w) => w.isSearch) ? 'reached' : 'NOT reached'}, main ${walk.some((w) => w.inMain) ? 'reached' : 'NOT reached'}, invisible focus on ${noVisible.length} element(s)`);
    await kctx.close();

    /* ── reduced motion on the home page: the family's rule (base.css) kills animation + transition ── */
    const rctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-IN', serviceWorkers: 'block', reducedMotion: 'reduce' });
    await serve(rctx);
    const rp = await rctx.newPage(); rp.setDefaultTimeout(15000);
    await rp.goto(ORIGIN + '/', { waitUntil: 'load' }).catch(() => {});
    await rp.waitForTimeout(1200);
    const rm = await rp.evaluate(() => ({
      matches: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      running: document.getAnimations().filter((a) => a.playState === 'running').length,
    }));
    if (!rm.matches) findings.push('reduced-motion: media query did not engage under emulation');
    if (rm.running > 0) findings.push(`reduced-motion: ${rm.running} animation(s) still running with prefers-reduced-motion set`);
    console.log(`${site}: reduced motion — media ${rm.matches ? 'engaged' : 'NOT engaged'}, running animations ${rm.running}`);
    await rctx.close();
  } finally { await b.close(); }

  /* ── report ── */
  console.log(`\n${site}: axe over ${routes.length} primary routes (${routes.join(' ')})`);
  console.log(`${site}: axe node totals — critical ${axeTotals.critical}, serious ${axeTotals.serious}, moderate ${axeTotals.moderate}, minor ${axeTotals.minor}`);
  const order = { critical: 0, serious: 1, moderate: 2, minor: 3 };
  for (const [id, e] of [...axeByRule.entries()].sort((a, z) => order[a[1].impact] - order[z[1].impact] || a[0].localeCompare(z[0]))) {
    const nodes = [...e.pages.values()].reduce((n, p) => n + p.nodes, 0);
    console.log(`  [${e.impact}] ${id} — ${nodes} node(s) on ${e.pages.size} page(s): ${e.help}`);
    for (const [r, p] of e.pages) console.log(`      ${r} ×${p.nodes}  e.g. ${p.sample}${p.summary ? ` — ${p.summary}` : ''}`);
  }
  for (const f of findings) console.log(`  [smoke] ${f}`);
  const gateFail = (axeTotals.critical + axeTotals.serious) > 0 || findings.length > 0;
  if (GATE && gateFail) { console.error(`${site}: A11Y GATE FAILED — ${axeTotals.critical + axeTotals.serious} serious/critical axe node(s), ${findings.length} smoke finding(s)`); process.exit(1); }
  console.log(`${site}: a11y audit ${GATE ? 'gate green' : 'reported (report-only mode; flip with A11Y_GATE=1 in the site check script)'} — ${axeTotals.critical + axeTotals.serious} serious/critical axe node(s), ${findings.length} smoke finding(s)`);
})().catch((e) => { console.error(e); process.exit(1); });
