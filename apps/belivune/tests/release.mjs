import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
const base = process.env.BELIVUNE_URL || 'http://127.0.0.1:8803';
const server = process.env.BELIVUNE_URL ? null : spawn('node', ['node_modules/wrangler/bin/wrangler.js','dev','--config','wrangler.belivune.jsonc','--local','--port','8803'], { stdio: 'pipe' });
let output=''; server?.stderr.on('data', b=>output+=b); server?.stdout.on('data', b=>output+=b);
let browser;
try {
  for(let i=0;i<100;i++){try {if((await fetch(base)).ok)break;}catch{} if(i===99)throw Error(output); await new Promise(r=>setTimeout(r,200));}
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const axe = await readFile('node_modules/axe-core/axe.min.js','utf8');
  const routes=['today','explore','journal','me','settings','chart','numbers','tarot','journeys','purpose','included','privacy','help','terms','contact'];
  const errors=[], accessibility=[];
  for(const size of [{width:390,height:844},{width:1440,height:1000}]) {
    const context=await browser.newContext({viewport:size,reducedMotion:'reduce'}), page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/app.html'); await page.locator('#onbSkip').click();
    for(const lang of ['en','ar']) {
      await page.evaluate(lang=>{BV.commit(s=>{s.settings.lang=lang;s.settings.motion='off'});BV.applySettings()},lang);
      for(const route of routes){
        await page.evaluate(route=>BV.go(route),route);
        await page.locator(`[data-route="${route}"]`).waitFor();
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${route} ${lang} overflow ${size.width}`);
        await page.evaluate(axe);
        const violations=await page.evaluate(async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})));
        if(violations.length) accessibility.push({route,lang,width:size.width,violations});
      }
    }
    await context.close();
  }
  assert.deepEqual(accessibility,[],JSON.stringify(accessibility));
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',acceptDownloads:true}), page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/app.html#not-a-route'); await page.locator('#onbSkip').click();
  await page.evaluate(()=>BV.go('not-a-route'));
  await page.locator('[data-route="notfound"]').waitFor();
  await page.locator('#main [data-go="today"]').click();
  await page.evaluate(()=>{BV.commit(s=>s.settings.motion='off');BV.applySettings();BV.go('journal')});
  await page.locator('#jt').fill('A reflection worth keeping.');
  await page.evaluate(()=>BV.go('today')); await page.evaluate(()=>BV.go('journal'));
  assert.equal(await page.locator('#jt').inputValue(),'A reflection worth keeping.');
  await page.locator('[data-act="saveEntry"]').click();
  await page.reload(); await page.locator('[data-route="journal"]').waitFor();
  assert.equal(await page.locator('#jt').inputValue(),'');
  assert.equal(await page.locator('.entry').count(),1);
  // A stale tab must not overwrite a journal saved in another tab.
  const second=await context.newPage(); await second.goto(base+'/app.html#journal');
  await page.locator('#jt').fill('First tab latest draft');
  await second.locator('#jt').fill('Stale tab overwrite');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('belivune-v3')).draft),'First tab latest draft');
  await second.close();
  await page.evaluate(()=>BV.go('settings'));
  const downloadEvent=page.waitForEvent('download'); await page.locator('[data-act="export"]').click();
  const download=await downloadEvent; const backup=JSON.parse(await readFile(await download.path(),'utf8'));
  assert.equal(backup.data.entries[0].text,'A reflection worth keeping.');
  await page.locator('#importFile').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await page.locator('#impGo').click(); await page.locator('[data-route="today"]').waitFor();
  assert.equal(await page.evaluate(()=>BV.state.entries.length),1);
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  await context.setOffline(true); await page.reload(); await page.locator('[data-route="today"]').waitFor();
  await page.evaluate(()=>BV.go('journal')); assert.equal(await page.locator('.entry').count(),1);
  await context.setOffline(false);
  await page.evaluate(()=>BV.go('settings')); await page.locator('[data-act="wipe"]').click();
  await page.locator('#wipeIn').fill('DELETE'); await page.locator('#wipeGo').click();
  await page.locator('#onbSkip').click(); assert.equal(await page.evaluate(()=>BV.state.entries.length),0);
  assert.deepEqual(errors,[]);
  await context.close();
  // Security and missing-asset behavior are tested against Wrangler or the live origin.
  const response=await fetch(base+'/app.html');
  assert(response.headers.get('content-security-policy')?.includes("script-src 'self'"));
  assert.equal(response.headers.get('x-robots-tag'),'noindex, nofollow');
  assert.equal((await fetch(base+'/missing-file.js')).status,404);
  const missing=await fetch(base+'/not-a-page'); assert.equal(missing.status,404); assert.match(await missing.text(),/Page not found/);
  for(const path of ['/help','/terms','/privacy','/contact','/birth-chart','/numerology','/tarot','/breathing','/journal']) { const r=await fetch(base+path); assert.equal(r.status,200); const html=await r.text(); assert.match(html,/property="og:image"/); assert.match(html,/name="twitter:card"/); assert.match(html,/rel="canonical"/); }
  assert(response.headers.get('strict-transport-security')?.includes('max-age='));
  const layout = await promisify(execFile)(process.execPath, ['apps/belivune/tests/layout.mjs'], { env: { ...process.env, BELIVUNE_URL: base } });
  process.stdout.write(layout.stdout);
  const launch = await promisify(execFile)(process.execPath, ['apps/belivune/tests/launch.mjs'], { env: { ...process.env, BELIVUNE_URL: base }, maxBuffer: 2*1024*1024 });
  process.stdout.write(launch.stdout);
  const proTest = await promisify(execFile)(process.execPath, ['apps/belivune/tests/pro.mjs'], { env: { ...process.env, BELIVUNE_URL: base } });
  process.stdout.write(proTest.stdout);
  const momentTest = await promisify(execFile)(process.execPath, ['apps/belivune/tests/moment.mjs'], { env: { ...process.env, BELIVUNE_URL: base } });
  process.stdout.write(momentTest.stdout);
  console.log('PASS: 60 route/language/viewport accessibility checks; draft durability; unknown route; multi-tab conflict; backup/restore; offline relaunch; deletion; security headers.');
} finally { await browser?.close(); server?.kill('SIGTERM'); }
