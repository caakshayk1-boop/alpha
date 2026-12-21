const path = require('node:path'), fs = require('node:fs'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../..'), dist = path.join(__dirname, '../dist');
const ledger = require(path.join(root,'apps/tripwire/ledger/ledger.json')).days.at(-1).asOf;
const mt = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let pretendOffline = false;
const server = http.createServer((req,res) => {
  if (pretendOffline) return req.socket.destroy();
  const url = new URL(req.url,"http://localhost"); const p = url.pathname;
  if (p === '/api/ledger') return res.writeHead(200, {'content-type':'application/json'}).end(JSON.stringify({ok:true,asOf:ledger}));
  if (p.startsWith('/api/')) return res.writeHead(503,{'content-type':'application/json'}).end('{"ok":false}');
  const f = path.join(dist, p, p.endsWith('/') ? 'index.html' : '');
  try { return res.writeHead(200, {'content-type':mt[path.extname(f)]??'application/octet-stream'}).end(fs.readFileSync(f)); } catch { return res.writeHead(404).end('Not found'); }
});
(async () => {
  await new Promise((r)=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  const b=await chromium.launch();
  try {
    for (const [width,height] of [[1440,900],[390,844]]) {
      pretendOffline = false;
      const context=await b.newContext({viewport:{width,height}, reducedMotion:'reduce',colorScheme:'light'});
      const page=await context.newPage();
      await page.goto(base+'/');
      await page.locator('.tw-night').waitFor();
      await page.evaluate(()=>document.fonts.ready);
      // 21 Dec 2026: during the closing auction the same line names the auction instead; either proves the quote check ran.
      await page.getByText(/could not be checked|Closing auction: published close marks/).first().waitFor();
      const manifest = await (await context.request.get(base+'/manifest.webmanifest')).json();
      for(const x of [...manifest.icons,...manifest.screenshots]) assert.equal((await context.request.get(base+x.src)).ok(),true,x.src);
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      const cdp=await context.newCDPSession(page);const ins=await cdp.send('Page.getInstallabilityErrors');
      assert.deepEqual(ins.installabilityErrors, []);
      pretendOffline = true;
      await context.setOffline(true);
      const home = await page.reload();
      assert.equal(home.status(),200);
      await page.getByText('Offline. Showing the saved paper snapshot only.',{exact:true}).waitFor();
      assert.match(await page.locator('.tw-night').innerText(), /Rules ran/i);
      const fallback = await page.goto(base+'/rules/');
      assert.equal(fallback.status(),200);
      assert.match(await page.locator('h1').innerText(), /no connection/i);
      console.log(width + ': manifest assets, eligibility, offline home and uncached fallback passed');
      await context.close();
    }
  } finally { await b.close(); server.close(); }
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
