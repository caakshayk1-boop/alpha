const { webkit, devices } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => { const b = await webkit.launch(); fs.mkdirSync('shots', { recursive: true }); const { defaultBrowserType, ...dev } = devices['iPhone 15 Pro'];
  for (const app of ['radar', 'alpha', 'tripwire', 'lockedfree']) for (const theme of ['dark', 'light']) {
    const c = await b.newContext({ ...dev, viewport: { width: 393, height: 852 } }); const pg = await c.newPage();
    await pg.goto('file://' + path.resolve('.github/diag/mock', app + '.html') + '?theme=' + theme); await pg.waitForTimeout(800);
    await pg.screenshot({ path: `shots/mock-${app}-${theme}.png`, fullPage: true }); await c.close(); }
  await b.close(); })();
