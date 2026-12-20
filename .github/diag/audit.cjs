// Live audit: weight, timing, errors, stack of sections, per page, iPhone-size Chromium with 4x CPU slowdown and fast-4G network.
const { chromium } = require('playwright'); const fs = require('fs');
const P = {
  radar: ['/', '/markets', '/watchlist', '/news', '/books'],
  tripwire: ['/', '/book/', '/record/', '/rules/', '/edition/', '/overview/', '/engines/', '/method/', '/desk/', '/guardrails/', '/status/'],
  lockedfree: ['/', '/calls/', '/screens/', '/record/', '/overview/', '/models/', '/editions/', '/method/', '/gate/', '/plan/', '/practice/', '/status/'],
  alpha: ['/', '/screen/', '/board/', '/compare/', '/map/', '/rotation/', '/flows/', '/calendar/', '/reads/', '/brief/', '/news/', '/desk/', '/review/', '/tools/', '/overview/', '/company/BLS/', '/company/RELIANCE/'],
};
(async () => {
  fs.mkdirSync('shots', { recursive: true });
  const b = await chromium.launch(); const out = [];
  const only = (process.env.AUDIT_APPS || '').split(' ').filter(Boolean); const host = process.env.AUDIT_HOST || '.askakshay.com';
  for (const [app, paths] of Object.entries(P)) for (const p of paths) {
    if (only.length && !only.includes(app)) continue;
    const url = `https://${app}${host}${p}`;
    const c = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
    const pg = await c.newPage(); const cdp = await c.newCDPSession(pg);
    await cdp.send('Network.enable'); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8 * 9, uploadThroughput: 750e3 / 8 * 9 });
    const reqs = new Map(); const errs = []; const bad = [];
    cdp.on('Network.responseReceived', (e) => reqs.set(e.requestId, { url: e.response.url, type: e.type, status: e.response.status, bytes: 0 }));
    cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) r.bytes = e.encodedDataLength; });
    pg.on('pageerror', (e) => errs.push('JS ' + String(e.message).slice(0, 160)));
    pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
    pg.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 140)); });
    const t0 = Date.now(); let gotoErr = '';
    try { await pg.goto(url, { waitUntil: 'load', timeout: 60000 }); } catch (e) { gotoErr = e.message.split('\n')[0]; }
    const tLoad = Date.now() - t0;
    try { await pg.waitForLoadState('networkidle', { timeout: 15000 }); } catch {}
    await pg.waitForTimeout(1500);
    const m = await pg.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] || {};
      const lcp = (performance.getEntriesByType('largest-contentful-paint') || []).at(-1);
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      const scroller = [document.querySelector('.hub-main'), document.querySelector('.app > .stage'), document.scrollingElement].find((e) => e && e.scrollHeight > e.clientHeight + 5) || document.scrollingElement;
      const heads = [...document.querySelectorAll('main h2, .hub-main h2, .stage h2, section h2, h2')].filter((h, i, a) => a.indexOf(h) === i && h.offsetParent !== null).map((h) => h.textContent.trim().replace(/\s+/g, ' ').slice(0, 50)).slice(0, 40);
      const txt = document.body.innerText;
      const dates = [...new Set((txt.match(/\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* 20\d\d\b/g) || []))].slice(0, 12);
      return {
        h1: document.querySelector('h1')?.textContent.trim().slice(0, 60), dcl: Math.round(nav.domContentLoadedEventEnd || 0), load: Math.round(nav.loadEventEnd || 0),
        fcp: Math.round(fcp?.startTime || 0), lcp: Math.round(lcp?.startTime || 0), dom: document.getElementsByTagName('*').length,
        screens: +(scroller.scrollHeight / 852).toFixed(1), sw: document.documentElement.scrollWidth, heads, dates,
        words: txt.split(/\s+/).length, buttons: document.querySelectorAll('button,a[href]').length,
        empty: [...document.querySelectorAll('section,.card')].filter((s) => s.offsetParent !== null && s.innerText.trim().length < 3).length,
        nan: /\bNaN\b|undefined|\[object Object\]|Infinity/.test(txt), heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null,
      };
    });
    let longTasks = 0; try { longTasks = await pg.evaluate(() => new Promise((res) => { let n = 0; try { new PerformanceObserver((l) => { n += l.getEntries().length; }).observe({ type: 'longtask', buffered: true }); } catch {} setTimeout(() => res(n), 300); })); } catch {}
    const sum = (f) => [...reqs.values()].filter(f).reduce((a, r) => a + r.bytes, 0);
    const kb = (x) => Math.round(x / 1024);
    const row = { app, path: p, gotoErr, tLoad, ...m, longTasks, reqs: reqs.size, kbTotal: kb(sum(() => true)), kbJS: kb(sum((r) => r.type === 'Script')), kbCSS: kb(sum((r) => r.type === 'Stylesheet')), kbFont: kb(sum((r) => r.type === 'Font')), kbImg: kb(sum((r) => r.type === 'Image')), kbData: kb(sum((r) => r.type === 'Fetch' || r.type === 'XHR')), kbDoc: kb(sum((r) => r.type === 'Document')), errs: errs.slice(0, 4), bad: bad.slice(0, 4),
      fonts: [...reqs.values()].filter((r) => r.type === 'Font').map((r) => Math.round(r.bytes / 1024) + 'k ' + r.url.split('/').pop().slice(0, 60)), top: [...reqs.values()].sort((a, z) => z.bytes - a.bytes).slice(0, 5).map((r) => kb(r.bytes) + 'k ' + r.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 70)) };
    if (app === 'radar' && p === '/') { try { row.recheck = await pg.evaluate(async () => { const u = '/api/feed/screen?schema=paper2'; const a = await fetch(u, { cache: 'no-cache' }); await a.text(); const b = await fetch(u, { cache: 'no-cache' }); await b.text(); const e = performance.getEntriesByName(location.origin + u); return { first: a.status, second: b.status, etag: a.headers.get('etag'), sizes: e.map((x) => x.transferSize) }; }); } catch (e) { row.recheck = String(e.message).slice(0, 80); } }
    if (app === 'tripwire' && p === '/record/') { try { await pg.evaluate(() => document.querySelector('#closed')?.scrollIntoView()); await pg.waitForTimeout(800); await pg.screenshot({ path: 'shots/tw-record-closed.jpg', type: 'jpeg', quality: 72 }); const btn = await pg.$('.clip-more'); if (btn) { await btn.scrollIntoViewIfNeeded(); await pg.screenshot({ path: 'shots/tw-record-showall.jpg', type: 'jpeg', quality: 72 }); } } catch {} }
    out.push(row); console.log(JSON.stringify(row));
    await c.close();
  }
  fs.writeFileSync('shots/audit.json', JSON.stringify(out, null, 1)); await b.close();
})();
