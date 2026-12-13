/* Beta quality gate (Phase B2), run against `astro preview` of the built app after the screenshots.
   1. Accessibility: axe-core on every screen, phone light and dark, desktop light; any serious or critical violation fails.
      Also: no horizontal overflow, no NaN / undefined / [object Object] in visible text, and a visible focus ring on the first
      three Tab stops of every screen.
   2. Speed on a mid-range Android: 4x CPU slowdown, 150 ms round trip, 1.6 Mbit/s down, 750 kbit/s up (Lighthouse's "slow 4G" mobile
      profile). Per screen: LCP, CLS, total blocking time and the gzip size of the JavaScript it loads, against BUDGET below.
   3. Offline shell: once the offline worker controls the page and a screen has been opened, it opens again with the server gone;
      a screen never opened shows the offline page. The server is really stopped for this part, not emulated.
   Writes shots/quality.json. Usage: node scripts/quality.mjs */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const PORT = 4331, BASE = `http://127.0.0.1:${PORT}`;
const OUT = new URL('../shots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
export const BUDGET = { lcpMs: 2500, cls: 0.1, tbtMs: 300, jsGzipKB: 90 };
const ROUTES = ['/', '/see/', '/see/board/', '/see/engines/', '/decide/', '/decide/start/', '/decide/lock/', '/decide/review/', '/prove/', '/prove/ledger/',
  '/prove/discipline/', '/prove/books/tripwire/', '/prove/books/rulebook/', '/method/', '/status/', '/legal/', '/offline/', '/welcome/'];

const server = spawn('../node_modules/.bin/astro', ['preview', '--port', String(PORT), '--host', '127.0.0.1'], { stdio: 'ignore', cwd: new URL('..', import.meta.url).pathname, detached: true });
const stopServer = () => { try { process.kill(-server.pid); } catch { /* gone */ } };
process.on('exit', stopServer);
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); }

const problems = [];
const report = { budget: BUDGET, a11y: [], perf: [], offline: [] };
const browser = await chromium.launch();

// 1. Accessibility and layout
for (const [tag, view, scheme] of [['phone', { width: 390, height: 844 }, 'light'], ['phone', { width: 390, height: 844 }, 'dark'], ['desktop', { width: 1440, height: 900 }, 'light']]) {
  const ctx = await browser.newContext({ viewport: view, colorScheme: scheme, reducedMotion: 'reduce', isMobile: tag === 'phone', hasTouch: tag === 'phone' });
  const p = await ctx.newPage();
  for (const r of ROUTES) {
    const where = `${tag}/${scheme} ${r}`;
    await p.goto(BASE + r, { waitUntil: 'networkidle' });
    await p.waitForTimeout(300);
    await p.addScriptTag({ content: AXE });
    const res = await p.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
      .map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, first: v.nodes[0]?.target?.join(' ') ?? '' })));
    const bad = res.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    for (const v of bad) problems.push(`${where}: axe ${v.id} (${v.impact}) on ${v.n} element(s), first ${v.first}`);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (ov > 1) problems.push(`${where}: ${ov}px horizontal overflow`);
    const junk = await p.evaluate(() => (document.body.innerText.match(/\bNaN\b|\bundefined\b|\[object Object\]/) || [])[0] || null);
    if (junk) problems.push(`${where}: "${junk}" in visible text`);
    const rings = [];
    if (tag === 'desktop') {
      await p.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
      for (let i = 0; i < 3; i++) {
        await p.keyboard.press('Tab');
        rings.push(await p.evaluate(() => {
          const el = document.activeElement; if (!el || el === document.body) return { el: 'body', ok: false };
          const cs = getComputedStyle(el), lbl = el.closest('label'), lcs = lbl && getComputedStyle(lbl);
          const ring = (s) => s && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2;
          const shadow = cs.boxShadow && cs.boxShadow !== 'none';
          return { el: `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''}`, ok: ring(cs) || ring(lcs) || !!shadow };
        }));
      }
      for (const f of rings) if (!f.ok) problems.push(`${where}: no visible focus ring on ${f.el}`);
    }
    report.a11y.push({ where, violations: res, focus: rings });
  }
  await ctx.close();
}

// 2. Speed on a throttled mid-range phone, one fresh context per screen (a first visit, nothing cached)
for (const r of ROUTES) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.addInitScript(() => {
    window.__q = { lcp: 0, cls: 0, tbt: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__q.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    window.__q.shifts = [];
    const nm = (n) => (n && n.nodeType === 1 ? `${n.tagName.toLowerCase()}${n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).join('.') : ''}` : '#text');
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__q.cls += e.value; window.__q.shifts.push({ v: Math.round(e.value * 1000) / 1000, at: Math.round(e.startTime), from: (e.sources || []).map((x) => `${nm(x.node)} y${Math.round(x.previousRect.y)}→${Math.round(x.currentRect.y)}`).slice(0, 3) }); } }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__q.tbt += Math.max(0, e.duration - 50); }).observe({ type: 'longtask', buffered: true });
  });
  const js = new Map();
  p.on('response', async (res) => {
    const u = new URL(res.url());
    if (u.origin === BASE && /\.m?js$/.test(u.pathname) && !u.pathname.endsWith('/sw.js')) { try { js.set(u.pathname, gzipSync(await res.body()).length); } catch { /* aborted */ } }
  });
  await p.goto(BASE + r, { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(1500);
  const q = await p.evaluate(() => window.__q);
  const islands = await p.evaluate(() => [...document.querySelectorAll('main astro-island')].map((el) => `${(el.getAttribute('component-url') || '').split('/').pop().replace(/\.[a-z0-9_-]+\.js$/i, '')}:${el.offsetHeight}px`));
  const jsKB = Math.round(([...js.values()].reduce((a, b) => a + b, 0) / 1024) * 10) / 10;
  const row = { route: r, lcpMs: Math.round(q.lcp), cls: Math.round(q.cls * 1000) / 1000, tbtMs: Math.round(q.tbt), jsGzipKB: jsKB, scripts: js.size, islands, shifts: q.shifts.filter((x) => x.v >= 0.01) };
  report.perf.push(row);
  if (row.lcpMs > BUDGET.lcpMs) problems.push(`speed ${r}: LCP ${row.lcpMs} ms is over ${BUDGET.lcpMs} ms`);
  if (row.cls > BUDGET.cls) problems.push(`speed ${r}: CLS ${row.cls} is over ${BUDGET.cls}`);
  if (row.tbtMs > BUDGET.tbtMs) problems.push(`speed ${r}: blocking time ${row.tbtMs} ms is over ${BUDGET.tbtMs} ms`);
  if (row.jsGzipKB > BUDGET.jsGzipKB) problems.push(`speed ${r}: ${row.jsGzipKB} KB of gzip JavaScript is over ${BUDGET.jsGzipKB} KB`);
  await ctx.close();
}

// 3. Offline shell, with the server really stopped
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errs = [];
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.evaluate(async () => { await navigator.serviceWorker.ready; });
  await p.reload({ waitUntil: 'networkidle' });
  const controlled = await p.evaluate(() => !!navigator.serviceWorker.controller);
  report.offline.push({ step: 'worker controls the page', ok: controlled });
  if (!controlled) problems.push('offline: the offline worker never took control of the page');
  for (const r of ['/prove/ledger/', '/decide/lock/']) await p.goto(BASE + r, { waitUntil: 'networkidle' });
  stopServer();
  await new Promise((res) => setTimeout(res, 1500));
  const down = await fetch(BASE).then(() => false, () => true);
  report.offline.push({ step: 'server stopped', ok: down });
  if (!down) problems.push('offline: the preview server did not stop, so the offline check proves nothing');
  p.on('pageerror', (e) => errs.push(String(e)));
  for (const [r, want] of [['/', null], ['/prove/ledger/', null], ['/decide/lock/', null], ['/see/engines/', "You're offline"]]) {
    let h1 = null, ok = false;
    try {
      await p.goto(BASE + r, { waitUntil: 'load', timeout: 15000 });
      await p.waitForTimeout(500);
      h1 = await p.locator('main h1').first().textContent({ timeout: 3000 });
      ok = want ? h1 === want : !!h1 && h1 !== "You're offline";
    } catch (e) { h1 = String(e).slice(0, 120); }
    report.offline.push({ step: `offline open ${r}`, ok, h1 });
    if (!ok) problems.push(`offline ${r}: expected ${want ? `"${want}"` : 'the cached screen'}, got ${h1}`);
    await p.screenshot({ path: `${OUT}phone--offline-${r === '/' ? 'home' : r.replace(/^\/|\/$/g, '').replace(/\//g, '-')}.png`, fullPage: true });
  }
  for (const e of errs) problems.push(`offline: page error ${e.slice(0, 160)}`);
  await ctx.close();
}

await browser.close();
report.problems = problems;
writeFileSync(`${OUT}quality.json`, JSON.stringify(report, null, 2));
console.log('Speed on a throttled mid-range phone (budget LCP ≤ %d ms, CLS ≤ %s, blocking ≤ %d ms, JS ≤ %d KB gzip):', BUDGET.lcpMs, BUDGET.cls, BUDGET.tbtMs, BUDGET.jsGzipKB);
for (const r of report.perf) {
  console.log(`  ${r.route.padEnd(24)} LCP ${String(r.lcpMs).padStart(5)} ms  CLS ${String(r.cls).padEnd(5)}  TBT ${String(r.tbtMs).padStart(4)} ms  JS ${r.jsGzipKB} KB (${r.scripts} files)`);
  if (r.cls > BUDGET.cls / 2) console.log(`    islands ${r.islands.join(', ') || 'none'}; shifts ${r.shifts.map((x) => `${x.v}@${x.at}ms [${x.from.join('; ')}]`).join(' | ')}`);
}
console.log(`Accessibility: ${report.a11y.length} screen checks; offline: ${report.offline.filter((o) => o.ok).length} of ${report.offline.length} steps passed.`);
if (problems.length) { console.log(`\n${problems.length} problem(s):`); for (const x of problems) console.log(`  ${x}`); process.exit(1); }
console.log('Quality gate passed.');
process.exit(0);
