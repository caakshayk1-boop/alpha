import { chromium } from 'playwright';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
const errors=[];
try {
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const base=process.env.BELIVUNE_URL || 'http://127.0.0.1:8802';
 await page.goto(base+'/app.html'); await page.locator('#onbSkip').click();
 await page.evaluate(()=>{BV.commit(s=>{s.settings.motion='off';s.settings.theme='dark'});BV.applySettings()});
 const axe=await readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(axe);
 for(const route of ['today','explore','journal','me','settings','chart','numbers','tarot','journeys','purpose','included','privacy','help','terms','contact']){
  await page.evaluate(r=>BV.go(r),route);
  const issues=await page.evaluate(async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})));
  if(issues.length) errors.push({route,issues});
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  if(!await page.evaluate(()=>document.getElementById('main').scrollWidth<=document.getElementById('main').clientWidth+1)) errors.push({route,largeTextOverflow:true});
  await page.evaluate(()=>document.documentElement.style.fontSize='');
 }
 await page.evaluate(()=>{BV.commit(s=>s.settings.theme='light');BV.applySettings();BV.go('today')});
 await page.screenshot({path:'/tmp/belivune-today.png',fullPage:true});
 await page.goto(base+'/'); await page.screenshot({path:'/tmp/belivune-landing.png',fullPage:true});
 console.log(JSON.stringify(errors,null,2)); assert.equal(errors.length,0);
 console.log('PASS dark theme accessibility and 200% text layout across 15 routes');
} finally {await browser.close()}
