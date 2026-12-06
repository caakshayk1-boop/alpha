import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const base=process.env.BELIVUNE_URL||'http://127.0.0.1:8805';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.clock.install();await page.goto(base+'/app');await page.locator('#onbSkip').click();
 await page.locator('input[value="clarity"]').check();await page.locator('#momentLength').selectOption('180');
 assert.equal(await page.locator('#momentClock').textContent(),'3:00');
 await page.locator('[data-act="momentPlay"]').click();await page.clock.runFor(10000);
 await page.locator('[data-act="momentPlay"]').click();const paused=await page.locator('#momentClock').textContent();
 await page.clock.runFor(20000);assert.equal(await page.locator('#momentClock').textContent(),paused);
 await page.locator('[data-act="momentReset"]').click();await page.locator('#momentLength').selectOption('60');
 await page.evaluate(()=>BV.commit(s=>{s.draft='Keep my existing draft.';}));
 await page.locator('[data-act="momentPlay"]').click();await page.clock.runFor(21000);assert.equal(await page.locator('#momentStage').textContent(),'Settle');
 await page.clock.runFor(21000);assert.equal(await page.locator('#momentStage').textContent(),'Carry it with you');
 await page.clock.runFor(19000);assert.equal(await page.locator('#momentClock').textContent(),'0:00');
 await page.locator('[data-act="momentJournal"]').click();assert.match(await page.locator('#jt').inputValue(),/^Keep my existing draft\./);assert.match(await page.locator('#jt').inputValue(),/what am I assuming/);
 await page.reload();assert.match(await page.locator('#jt').inputValue(),/Keep my existing draft/);
 await page.evaluate(()=>BV.go('today'));await page.locator('[data-act="momentPlay"]').click();await page.evaluate(()=>BV.go('explore'));await page.clock.runFor(65000);await page.evaluate(()=>BV.go('today'));assert.equal(await page.locator('[data-act="momentPlay"]').textContent(),'Begin practice');
 const axe=await readFile('node_modules/axe-core/axe.min.js','utf8');
 for(const theme of ['light','dark'])for(const width of [360,390,430,768,1440]){
  await page.setViewportSize({width,height:950});await page.evaluate(theme=>{BV.commit(s=>s.settings.theme=theme);BV.applySettings();},theme);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${width} overflow`);
  await page.evaluate(axe);const violations=await page.evaluate(async()=> (await axe.run('#moment',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations);
  assert.deepEqual(violations,[],`${theme} ${width}`);
  if(width===390||width===1440)await page.screenshot({path:`/tmp/belivune-moment-${theme}-${width}.png`,fullPage:true});
 }
 assert.deepEqual(errors,[]);console.log('PASS moments: intent, duration, pause/resume, timed stages, completion, draft preservation, reload, route cleanup, five widths and both themes.');
}finally{await browser.close();}
