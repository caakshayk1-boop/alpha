// Temporary review crawl (20 Dec 2026): every page of Radar, Tripwire, LockedFree, Alpha at iPhone 15 Pro size, dark and light.
const { webkit, devices } = require('playwright'); const fs = require('fs');
const APPS = {
  radar: { base: 'https://radar.askakshay.com', paths: ['/', '/markets', '/watch', '/news', '/books', '/settings', '/search'], follow: [] },
  tripwire: { base: 'https://tripwire.askakshay.com', paths: ['/', '/book/', '/desk/', '/edition/', '/engines/', '/guardrails/', '/guardrails/review/', '/guardrails/start/', '/method/', '/overview/', '/record/', '/rules/', '/status/', '/privacy/', '/terms/', '/nope-404/'], follow: [['/book/', /\/book\/[^/]+\/?$/], ['/edition/', /\/edition\/\d{4}-\d\d-\d\d/]] },
  lockedfree: { base: 'https://lockedfree.askakshay.com', paths: ['/', '/about', '/calls', '/editions/', '/gate/', '/method', '/models', '/overview/', '/plan/', '/practice', '/record', '/screens', '/status', '/terminal/', '/privacy', '/terms'], follow: [['/calls', /\/call\/[^/]+/], ['/', /\/name\/[^/]+/], ['/editions/', /\/editions\/\d{4}/]] },
  alpha: { base: 'https://alpha.askakshay.com', paths: ['/', '/about/', '/board/', '/brief/', '/calendar/', '/company/', '/compare/', '/desk/', '/flows/', '/funds/', '/map/', '/markets/', '/news/', '/overview/', '/pro/', '/reads/', '/research/', '/review/', '/rotation/', '/screen/', '/status/', '/tools/', '/watchlist/'], follow: [['/company/', /\/company\/[^/]+\/?$/], ['/reads/', /\/reads\/(spotlight|study)\//]] },
};
const only = (process.env.APPS || '').split(/\s+/).filter(Boolean);
(async () => {
  const b = await webkit.launch();
  fs.mkdirSync('shots', { recursive: true });
  const { defaultBrowserType, ...dev } = devices['iPhone 15 Pro'];
  const outline = {};
  const shoot = async (app, url, i, scheme, full) => {
    const c = await b.newContext({ ...dev, viewport: { width: 393, height: 852 }, colorScheme: scheme, serviceWorkers: 'block' });
    const pg = await c.newPage(); const errs = [];
    pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
    pg.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
    let status = 0;
    try { const r = await pg.goto(url, { waitUntil: 'networkidle', timeout: 35000 }); status = r ? r.status() : 0; } catch (e) { errs.push('goto: ' + e.message.split('\n')[0]); }
    await pg.waitForTimeout(2500);
    const name = `${app}-${String(i).padStart(2, '0')}-${scheme}`;
    await pg.screenshot({ path: `shots/${name}.jpg`, type: 'jpeg', quality: 70 });
    let info = null;
    if (full) {
      const h = await pg.evaluate(() => document.documentElement.scrollHeight);
      await pg.screenshot({ path: `shots/${name}-full.jpg`, type: 'jpeg', quality: 55, fullPage: true, clip: { x: 0, y: 0, width: 393, height: Math.min(h, 7000) } }).catch(() => pg.screenshot({ path: `shots/${name}-full.jpg`, type: 'jpeg', quality: 55, fullPage: true }));
      info = await pg.evaluate(() => {
        const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
        const t = (s, n = 40) => [...document.querySelectorAll(s)].filter(vis).map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, n);
        const f = (s) => { const e = document.querySelector(s); if (!e) return null; const cs = getComputedStyle(e); return `${cs.fontFamily.split(',')[0]} ${cs.fontSize}/${cs.fontWeight}`; };
        const main = document.querySelector('main') || document.body;
        return { title: document.title, h: document.documentElement.scrollHeight, words: main.innerText.split(/\s+/).length,
          h1: t('h1', 5), h2: t('h2', 30), h3: t('h3', 40), nav: t('nav a, nav button', 30), buttons: t('main button', 30).slice(0, 30),
          fonts: { h1: f('h1'), h2: f('h2'), body: f('main p, p'), num: f('[class*=num], [class*=figure], .tnum, data') },
          bg: getComputedStyle(document.body).backgroundColor, cards: document.querySelectorAll('main .card, main [class*=card], main section').length,
          text: main.innerText.replace(/\n{2,}/g, '\n').slice(0, 2500) };
      });
      info.links = await pg.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.pathname))].slice(0, 200));
    }
    await c.close();
    return { name, status, errs, info };
  };
  for (const [app, cfg] of Object.entries(APPS)) {
    if (only.length && !only.includes(app)) continue;
    const list = cfg.paths.map((p) => cfg.base + p); const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const url = list[i]; if (seen.has(url)) continue; seen.add(url);
      const d = await shoot(app, url, i, 'dark', true);
      const l = await shoot(app, url, i, 'light', false);
      outline[d.name] = { url, status: d.status, errs: [...d.errs, ...l.errs], ...d.info };
      for (const [from, re] of cfg.follow) {
        if (cfg.base + from !== url || !d.info) continue;
        const hit = d.info.links.find((p) => re.test(p)); if (hit && !list.includes(cfg.base + hit)) list.push(cfg.base + hit);
      }
      if (outline[d.name]) delete outline[d.name].links;
      console.log(d.name, url, d.status, d.errs.length);
    }
  }
  fs.writeFileSync('shots/outline.json', JSON.stringify(outline, null, 1));
  await b.close();
})();
