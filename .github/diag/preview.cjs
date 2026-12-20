// Temporary review shots (20 Dec 2026): the redesign's review copies at iPhone 15 Pro size, dark and light, three screens deep.
const { webkit, devices } = require('playwright'); const fs = require('fs');
const APPS = {
  radar: ['https://radar-preview.askakshay.workers.dev', ['/', '/markets', '/books']],
  tripwire: ['https://tripwire-preview.askakshay.workers.dev', ['/', '/#t=record', '/#t=you', '/record/', '/rules/', '/book/']],
  lockedfree: ['https://lockedfree-preview.askakshay.workers.dev', ['/', '/#t=book', '/#t=practice', '/calls/', '/screens/', '/record/']],
  alpha: ['https://alpha.askakshay.com', []],
};
const only = (process.env.APPS || '').split(/\s+/).filter(Boolean);
(async () => {
  const b = await webkit.launch(); fs.mkdirSync('shots', { recursive: true });
  const { defaultBrowserType, ...dev } = devices['iPhone 15 Pro']; const log = [];
  for (const [app, [base0, paths]] of Object.entries(APPS)) { const base = base0;
    if (only.length && !only.includes(app)) continue;
    for (const [i, p] of paths.entries()) for (const theme of ['dark', 'light']) {
      const c = await b.newContext({ ...dev, viewport: { width: 393, height: 852 }, colorScheme: theme, serviceWorkers: 'block' });
      await c.addInitScript((t) => { try { localStorage.setItem('pro:theme', t); } catch {} }, theme);
      const pg = await c.newPage(); const errs = [];
      pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 140)));
      pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 140)); }); pg.on('response', (r) => { if (r.status() >= 400) errs.unshift('HTTP ' + r.status() + ' ' + r.url().slice(0, 160)); });
      try { await pg.goto(base + p, { waitUntil: 'networkidle', timeout: 35000 }); } catch (e) { errs.push('goto ' + e.message.split('\n')[0]); }
      await pg.waitForTimeout(2600);
      const name = `${app}-${String(i).padStart(2, '0')}-${theme}`;
      await pg.screenshot({ path: `shots/${name}-a.jpg`, type: 'jpeg', quality: 72 });
      for (const k of ['b', 'c']) {
        const moved = await pg.evaluate(() => { const s = [document.querySelector('.hub-main'), document.querySelector('.app > .stage'), document.scrollingElement].find((e) => e && e.scrollHeight > e.clientHeight + 5); if (!s) return false; const before = s.scrollTop; s.scrollBy(0, 700); return s.scrollTop !== before; });
        if (!moved) break; await pg.waitForTimeout(900);
        await pg.screenshot({ path: `shots/${name}-${k}.jpg`, type: 'jpeg', quality: 72 });
      }
      const m = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, h1: document.querySelector('h1')?.textContent?.trim().slice(0, 60), font: getComputedStyle(document.querySelector('h1') || document.body).fontFamily.split(',')[0] }));
      log.push(`${name} ${base + p} ${JSON.stringify(m)} errs=${errs.length} ${errs.slice(0, 3).join(' | ')}`);
      await c.close();
    }
  }
  const probe = async (u) => { try { const r = await fetch(u); log.push('PROBE ' + u.replace('https://', '') + ' ' + r.status + ' ' + (await r.text()).slice(0, 700)); } catch (e) { log.push('PROBE err ' + u + ' ' + e.message); } };
  await probe('https://radar.askakshay.com/api/synopsis?focus=prices');
  for (const s of ['TCS', 'BLS', 'NHPC', 'RELIANCE', 'HDFCBANK']) for (const q of ['trend', 'peers', 'risk']) await probe('https://radar-preview.askakshay.workers.dev/api/research?s=' + s + '&q=' + q);
  fs.writeFileSync('shots/log.txt', log.join('\n')); console.log(log.join('\n')); await b.close();
})();
