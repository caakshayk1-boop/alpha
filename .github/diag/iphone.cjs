// Temporary diagnostic (19 Dec 2026): open each site the way an iPhone does and report scale, overflow and sizes.
const { chromium, webkit, devices } = require('playwright'); const fs = require('fs');
const sites = (process.env.SITES || '').split(/\s+/).filter(Boolean);
(async () => {
  const engines = { webkit: await webkit.launch(), chromium: await chromium.launch() };
  fs.mkdirSync('shots', { recursive: true });
  const out = [];
  for (const u of sites) {
    for (const scheme of ['webkit', 'chromium']) {
      const { defaultBrowserType, ...dev } = devices['iPhone 15 Pro'];
      const c = await engines[scheme].newContext({ ...dev, colorScheme: 'dark', serviceWorkers: 'block' });
      const pg = await c.newPage();
      try { await pg.goto(u, { waitUntil: 'networkidle', timeout: 30000 }); } catch (e) { out.push(u + ' goto: ' + e.message.split('\n')[0]); }
      await pg.waitForTimeout(3000);
      const r = await pg.evaluate(() => {
        const W = innerWidth, vv = visualViewport;
        const de = document.documentElement;
        const path = (el) => { const p = []; for (let e = el; e && e !== document.body && p.length < 4; e = e.parentElement) p.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')); return p.join(' > '); };
        const wide = [];
        for (const el of document.querySelectorAll('body *')) { const rc = el.getBoundingClientRect(); if (rc.width && (rc.right > W + 1 || rc.left < -1)) wide.push([Math.round(rc.left), Math.round(rc.right), Math.round(rc.width), getComputedStyle(el).position, path(el)]); }
        wide.sort((a, b) => b[1] - a[1]);
        const fs = (s) => { const e = document.querySelector(s); if (!e) return null; const cs = getComputedStyle(e), rc = e.getBoundingClientRect(); return `${cs.fontSize} ${cs.fontWeight} ${cs.fontFamily.split(',')[0]} w${Math.round(rc.width)} h${Math.round(rc.height)}`; };
        return { W, vvW: vv && vv.width, scale: vv && vv.scale, sw: de.scrollWidth, cw: de.clientWidth, bodyFs: getComputedStyle(document.body).fontSize, htmlFs: getComputedStyle(de).fontSize,
          h1: fs('h1'), h2: fs('main h2, h2'), btn: fs('header button, .hub-find, .icon-btn, button'), tab: fs('nav [aria-current], .tabbar-m button, nav button'), p: fs('main p, p'), wide: wide.slice(0, 15) };
      });
      out.push(u + ' ' + scheme + ' ' + JSON.stringify(r, null, 1));
      const name = u.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '_') + '-' + scheme;
      await pg.screenshot({ path: `shots/${name}.png` });
      await c.close();
    }
  }
  for (const w of [786, 840]) {
    const c = await engines.webkit.newContext({ viewport: { width: w, height: Math.round(w * 2.17) }, deviceScaleFactor: 1179 / w, colorScheme: 'dark', serviceWorkers: 'block' });
    const pg = await c.newPage(); await pg.goto('https://tripwire.askakshay.com/', { waitUntil: 'networkidle' }); await pg.waitForTimeout(3000);
    await pg.screenshot({ path: `shots/tripwire-at-${w}.png` }); await c.close();
  }
  fs.writeFileSync('shots/report.txt', out.join('\n\n'));
  console.log(out.join('\n\n'));
  for (const e of Object.values(engines)) await e.close();
})();
