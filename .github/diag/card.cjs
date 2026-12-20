// Live check of the AI research card: the API answer on each site, and the card itself on Tripwire and LockedFree at iPhone size.
const { webkit } = require('playwright'); const fs = require('fs');
(async () => {
  fs.mkdirSync('shots', { recursive: true }); const log = [];
  for (const host of ['alpha', 'tripwire', 'lockedfree']) for (const [s, q] of [['TCS', 'peers'], ['NHPC', 'trend'], ['TCS', 'risk']]) {
    try { const r = await fetch(`https://${host}.askakshay.com/api/research-brief?s=${s}&q=${q}`); log.push(`API ${host} ${s} ${q} ${r.status} ${(await r.text()).slice(0, 500)}`); } catch (e) { log.push(`API ${host} err ${e.message}`); }
  }
  const b = await webkit.launch();
  for (const host of ['tripwire', 'lockedfree']) for (const theme of ['dark', 'light']) {
    const c = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: theme });
    await c.addInitScript((t) => { try { localStorage.setItem('pro:theme', t); } catch {} }, theme);
    const pg = await c.newPage(); const errs = [];
    pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 120)));
    try {
      await pg.goto(`https://${host}.askakshay.com/`, { waitUntil: 'networkidle', timeout: 40000 });
      const head = pg.locator('.desk-head').first(); await head.scrollIntoViewIfNeeded(); await head.click();
      const btn = pg.getByRole('button', { name: 'Peers', exact: true }).first(); await btn.click();
      await pg.locator('.research-result').first().getByText(/Written by AI|AI-ranked|Published metrics|unavailable|No research/).waitFor({ timeout: 20000 });
      await pg.locator('.research-result').first().scrollIntoViewIfNeeded(); await pg.waitForTimeout(600);
      await pg.screenshot({ path: `shots/card-${host}-${theme}.jpg`, type: 'jpeg', quality: 75 });
      log.push(`CARD ${host} ${theme} ${(await pg.locator('.research-result').first().innerText()).replace(/\s+/g, ' ').slice(0, 400)} errs=${errs.join('|')}`);
    } catch (e) { log.push(`CARD ${host} ${theme} fail ${e.message.split('\n')[0]}`); await pg.screenshot({ path: `shots/card-${host}-${theme}-fail.jpg`, type: 'jpeg', quality: 70 }).catch(() => {}); }
    await c.close();
  }
  await b.close(); fs.writeFileSync('shots/log.txt', log.join('\n')); console.log(log.join('\n'));
})();
