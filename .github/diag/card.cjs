// Smart P&L check (24 Dec 2026): each review copy's /data/pnl.json and /api/pnl, then the P&L blocks at iPhone size in dark and light.
const { webkit } = require('playwright'); const fs = require('fs');
const BASE = process.env.PNL_BASE || 'preview';
const host = (s) => (BASE === 'live' ? `https://${s}.askakshay.com` : `https://${s}-preview.askakshay.workers.dev`);
const PAGES = [
  ['lockedfree', '/calls/', '.pnl-smart', 'lf-calls'],
  ['lockedfree', '/record/', '.pnl-smart', 'lf-record'],
  ['lockedfree', '/', '.rb-pnl', 'lf-home'],
  ['tripwire', '/book/', '.pnl-smart', 'tw-book'],
  ['tripwire', '/record/', '.pnl-smart', 'tw-record'],
  ['alpha', '/', '.pnl-brief', 'alpha-home'],
];
(async () => {
  fs.mkdirSync('shots', { recursive: true }); const log = [];
  for (const [s, p] of [['lockedfree', '/data/pnl.json'], ['tripwire', '/data/pnl.json'], ['alpha', '/api/pnl']]) {
    try { const r = await fetch(host(s) + p); log.push(`DATA ${s}${p} ${r.status} ${(await r.text()).slice(0, 1800)}`); } catch (e) { log.push(`DATA ${s}${p} err ${e.message}`); }
  }
  if (process.env.RADAR) { try { const r = await fetch(process.env.RADAR + '/api/pnl'); log.push(`DATA radar ${r.status} ${(await r.text()).slice(0, 600)}`); } catch (e) { log.push(`DATA radar err ${e.message}`); } }
  const b = await webkit.launch();
  const shots = [...PAGES]; if (process.env.RADAR) shots.push(['radar', '/', '.pnlSum', 'radar-books']);
  for (const [s, path, sel, name] of shots) for (const theme of ['dark', 'light']) {
    const c = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: theme });
    await c.addInitScript((t) => { try { localStorage.setItem('pro:theme', t); localStorage.setItem('theme', t === 'dark' ? 'Dark' : 'Light'); } catch {} }, theme);
    const pg = await c.newPage(); const errs = [];
    pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 140)));
    pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 140)); });
    try {
      const url = s === 'radar' ? process.env.RADAR + path : host(s) + path;
      await pg.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
      if (s === 'radar') { await pg.locator('.dock button, nav button').filter({ hasText: /Books|Strateg/ }).first().click().catch(() => {}); await pg.waitForTimeout(2500); }
      const el = pg.locator(sel).first(); await el.waitFor({ timeout: 20000 });
      if (s === 'alpha' || s === 'radar') await pg.waitForFunction((q) => !/Reading each book/.test(document.querySelector(q)?.textContent || ''), sel, { timeout: 15000 }).catch(() => {});
      await el.scrollIntoViewIfNeeded(); await pg.waitForTimeout(700);
      const over = await pg.evaluate(() => document.documentElement.scrollWidth);
      await el.screenshot({ path: `shots/${name}-${theme}.jpg`, type: 'jpeg', quality: 72 });
      log.push(`PAGE ${name} ${theme} width=${over} text=${(await el.innerText()).replace(/\s+/g, ' ').slice(0, 900)} errs=${errs.join(' | ')}`);
    } catch (e) { log.push(`PAGE ${name} ${theme} fail ${e.message.split('\n')[0]} errs=${errs.join(' | ')}`); await pg.screenshot({ path: `shots/${name}-${theme}-fail.jpg`, type: 'jpeg', quality: 60 }).catch(() => {}); }
    await c.close();
  }
  await b.close(); fs.writeFileSync('shots/log.txt', log.join('\n\n')); console.log(log.join('\n\n'));
})();
// run 2
