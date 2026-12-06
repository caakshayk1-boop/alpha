import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const live=process.env.TEMPO_URL,url=live||'http://127.0.0.1:8804';
const server=live?null:spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js','dev','--config','wrangler.tempo.jsonc','--port','8804'],{stdio:'pipe'});
let browser;
try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break}catch{}await new Promise(r=>setTimeout(r,250));}
 browser=await chromium.launch({channel:'chrome',headless:true});const context=await browser.newContext(),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.getByRole('button',{name:'Find my starting point'}).click();
 for(let i=0;i<18;i++){await page.locator('.answer-grid button').nth(i===0?1:0).click();await page.locator('.q-actions .primary').click()}
 await page.waitForURL('**/#personal');await page.getByRole('heading',{name:'Your plan. Your starting point.'}).waitFor();
 await page.evaluate(()=>start());await page.getByRole('button',{name:'Begin guided session'}).click();await page.waitForURL('**/#session');await page.waitForTimeout(1150);await page.getByRole('button',{name:'Pause',exact:true}).click();const elapsed=await page.evaluate(()=>session.elapsed);await page.waitForTimeout(1050);assert.equal(await page.evaluate(()=>session.elapsed),elapsed);await page.getByRole('button',{name:'Finish early'}).click();await page.getByRole('button',{name:'Save to my journey'}).click();assert.equal(await page.evaluate(()=>state.history.length),1);
 await page.reload();assert.equal(await page.evaluate(()=>state.history.length),1);
 const backup=await page.evaluate(()=>JSON.stringify(state));await page.evaluate(()=>TempoData.read(JSON.stringify(state)));
 const axe=await readFile('node_modules/axe-core/axe.min.js','utf8');const violations=[];
 for(const width of [390,1440]){await page.setViewportSize({width,height:900});for(const route of ['today','train','learn','personal','calendar','progress','agent','settings','privacy','terms','welcome','program','routines','insights']){await page.goto(url+'/#'+route);await page.waitForTimeout(60);assert(await page.locator('#app').innerText(),route);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+route+' '+width);await page.addScriptTag({content:axe});const result=await page.evaluate(()=>axe.run(document.querySelector('#app'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}));for(const v of result.violations)violations.push({route,width,id:v.id,nodes:v.nodes.map(n=>n.target)})}}
 await page.goto(url+'/#settings');await page.getByRole('button',{name:'Restore backup'}).click();await page.locator('#backup').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(backup)});await page.getByRole('button',{name:'Replace local data'}).click();await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>state.history.length),1);
 await page.evaluate(()=>{state.answers.age='Under 18';save();begin()});assert.equal(await page.evaluate(()=>session),null);
 await page.evaluate(()=>localStorage.setItem('tempo-v1','{"bad":true}'));await page.reload();assert(await page.locator('#app').innerText().then(x=>x.includes('needs attention')));assert.equal(await page.evaluate(()=>localStorage.getItem('tempo-v1')),'{"bad":true}');
 assert.deepEqual(errors,[]);if(violations.length){console.log(JSON.stringify(violations,null,2));throw Error('Accessibility violations: '+violations.length)}
 if(live){const fresh=await browser.newContext(),p=await fresh.newPage();await p.goto(url);await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await fresh.setOffline(true);await p.reload();assert(await p.locator('#app').innerText().then(t=>t.includes('A little movement.')));await fresh.close();const response=await fetch(url);assert(response.headers.get('content-security-policy'));}
 console.log('PASS: onboarding, session/pause/save, persistence, backup restore, eligibility, corrupt-data recovery, 28 responsive/accessibility screens'+(live?', offline and security headers':''));
}finally{await browser?.close();server?.kill('SIGTERM')}
