import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.BELIVUNE_URL||'http://127.0.0.1:8802';
const browser=await chromium.launch({channel:'chrome'});
try {
 const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),page=await ctx.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/app');await page.locator('#onbSkip').click();
 const go=r=>page.evaluate(r=>{BV.go(r)},r), pro=()=>page.evaluate(()=>BV.pro.is());
 const birth=async()=>{await go('numbers');await page.locator('#nBirth').fill('1990-06-15');await page.locator('#numForm button[type=submit]').click();};
 // 1. Free by default.
 assert.equal(await pro(),false);
 // 2. Numerology: core stays free, depth is locked.
 await birth(); let txt=await page.locator('main').innerText();
 assert.match(txt,/Life path/);assert.equal(await page.locator('.pro-lock').count(),1);assert.doesNotMatch(txt,/Your 12-month map · \d{4}/i);
 // 3. Journeys: first three free, rest locked, locked action cannot be called directly.
 await go('journeys');assert.equal(await page.locator('[data-act=journeyUse]').count(),3);assert.equal(await page.locator('.pro-lock').count(),1);
 await page.evaluate(()=>BV.actions.journeyUse({dataset:{i:'5'}}));assert.equal(await page.evaluate(()=>location.hash),'#included');
 // 4. Chart export/print cannot be called directly by a Free user.
 await page.evaluate(()=>{window.__printed=false;window.print=()=>{window.__printed=true}});await page.evaluate(()=>BV.actions.printChart());
 assert.equal(await page.evaluate(()=>window.__printed),false);
 // 5. The plans page states the split and never offers a web purchase.
 await go('included');txt=await page.locator('main').innerText();assert.match(txt,/Free, with a deeper Pro/);assert.match(txt,/never locks your own writing/);
 assert.equal(await page.locator('[data-act=proBuy]').count(),0);
 // 6. Preview on unlocks everything; off locks again; the grant is outside journal state.
 await page.locator('[data-act=proPreview]').click();assert.equal(await pro(),true);
 await birth();assert.equal(await page.locator('.pro-lock').count(),0);assert.match(await page.locator('main').innerText(),/Your 12-month map · \d{4}/i);
 await go('journeys');assert.equal(await page.locator('[data-act=journeyUse]').count(),7);
 assert.equal(await page.evaluate(()=>JSON.stringify(BV.state).includes('"pro"')||JSON.stringify(BV.state).includes('entitlement')),false);
 // 7. A backup never carries Pro, and restoring one does not grant it.
 const backup=await page.evaluate(()=>Store.backup(BV.state));assert.doesNotMatch(backup,/entitlement|"tier"/);
 await page.evaluate(()=>BV.actions.proPreview());assert.equal(await pro(),false);
 await page.evaluate(b=>{const r=Store.restore(b);if(!r.ok)throw new Error('restore failed');},backup);assert.equal(await pro(),false);
 // 8. Corrupt or forged entitlements fall back to Free.
 for(const bad of ['{','null','{"tier":"pro","source":"hacker"}','{"tier":"gold","source":"storekit"}','"pro"']){await page.evaluate(v=>localStorage.setItem('belivune-entitlement',v),bad);assert.equal(await pro(),false,bad);}
 // 9. Native app ignores the web preview but honours a verified purchase.
 await page.evaluate(()=>localStorage.setItem('belivune-entitlement',JSON.stringify({tier:'pro',source:'preview'})));assert.equal(await pro(),true);
 // Native cannot be simulated over http, so this checks the shipped rule in the source: the preview grant is honoured only off-device.
 const src=await (await fetch(base+'/js/pro.js')).text();assert.match(src,/location\.protocol === 'capacitor:'/);assert.match(src,/v\.source === 'storekit' \|\| !native\(\)/);
 // 10. A provider-confirmed purchase unlocks; a failed one does not and charges nothing.
 await page.evaluate(()=>localStorage.removeItem('belivune-entitlement'));await go('today');
 await page.evaluate(()=>{BV.pro.provider={purchase:async()=>{throw new Error('cancelled')},restore:async()=>({active:false})}});
 await page.evaluate(()=>BV.actions.proBuy({dataset:{plan:'yearly'}}));await page.waitForTimeout(50);assert.equal(await pro(),false);
 await page.evaluate(()=>{BV.pro.provider={purchase:async()=>({active:true}),restore:async()=>({active:true})}});
 await page.evaluate(()=>BV.actions.proBuy({dataset:{plan:'yearly'}}));await page.waitForTimeout(50);assert.equal(await pro(),true);
 assert.deepEqual(errors,[]);
 console.log('PASS pro: free defaults, gated numerology/journeys/chart, direct-call guards, preview toggle, backup cannot grant Pro, forged entitlements rejected, provider purchase path.');
} finally { await browser.close(); }
