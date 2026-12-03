import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {chromium} from 'playwright';

const {outputFiles}=await build({
  stdin:{contents:`import React from 'react';
    import {createRoot} from 'react-dom/client';
    import NewsDesk from './sites/alpha/src/islands/NewsDesk.tsx';
    createRoot(document.getElementById('newsdesk-fixture')).render(<NewsDesk initial={[]} buildAt={Date.now()}/>);`,
    loader:'tsx',resolveDir:process.cwd()},
  write:false,bundle:true,platform:'browser',jsx:'automatic',tsconfigRaw:{compilerOptions:{jsx:'react-jsx'}},
  define:{'process.env.NODE_ENV':'"production"'}
});
const script=outputFiles[0].text;
const pageStyle=readFileSync(new URL('../sites/alpha/src/pages/news/index.astro',import.meta.url),'utf8').split('<style is:global>')[1].split('</style>')[0];
const at='2026-12-03T06:00:00.000Z';
const origin='https://news-fixture.invalid';
const event=(id,title,publishedAt,slug)=>({eventClusterId:id,headline:title,canonicalUrl:'https://publisher.invalid/'+slug,sourceTitle:'Publisher',eventType:'Policy',sourceTier:'wire',publishedAt});
const publishedStory=event('a','Published policy story','2026-12-03T04:00:00.000Z','published');
const newStory=event('b','Unlisted policy update','2026-12-03T05:15:00.000Z','new-story');
const over='2026-12-03T04:30:00.000Z', fresh='2026-12-03T05:55:00.000Z';
const app=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
 *{box-sizing:border-box} body{margin:0;font-family:system-ui;color:#222}.wrap{max-width:76rem;margin:auto;padding:0 1rem}
 button,input,select{font:inherit}.btn{min-height:44px}
 ${pageStyle}</style></head><body><main class="wrap"><h1>Market news</h1><div id="newsdesk-fixture"></div></main><script src="/fixture.js"></script></body></html>`;

const browser=await chromium.launch({timeout:10_000});
try {
  for(const width of [390,1280]){
    const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
    const page=await context.newPage();
    page.setDefaultTimeout(7_000);
    const errors=[], unlisted=[];
    page.on('pageerror',e=>errors.push(e.message));
    let stamp=over, methodCalls=0, unavailable=false;
    const pause=ms=>new Promise(r=>setTimeout(r,ms));
    await page.clock.install({time:new Date(at)});
    await page.route('**/*',async route=>{
      const request=route.request(),u=new URL(request.url());
      if(u.origin!==origin){unlisted.push(request.url());return route.abort();}
      if(u.pathname==='/news/')return route.fulfill({status:200,contentType:'text/html',body:app});
      if(u.pathname==='/favicon.ico')return route.fulfill({status:204});
      if(u.pathname==='/fixture.js')return route.fulfill({status:200,contentType:'text/javascript',body:script});
      if(u.pathname==='/data/news.json')return route.fulfill({json:[]});
      if(u.pathname==='/data/news-events.json')return route.fulfill({json:{schema:'tripwire-news/1',status:'ok',lastSuccessfulAt:stamp,events:[publishedStory]}});
      if(u.pathname==='/api/news/check'){
        assert.equal(request.method(),'POST');
        assert.equal(request.headers()['x-alpha-news-check'],'1');
        assert.equal(request.headers().cookie,undefined);
        methodCalls++;
        await pause(120);
        return unavailable?route.fulfill({status:503,json:{ok:false}}):route.fulfill({json:{
          ok:true,schema:'tripwire-news-ondemand/1',scope:'market',onDemand:true,status:'partial',refreshedAt:at,events:[publishedStory,newStory]
        }});
      }
      unlisted.push(request.url());return route.abort();
    });
    await page.goto(origin+'/news/');
    await page.getByText('Last successful scheduled check:',{exact:false}).waitFor();
    assert.match(await page.locator('.newsdesk-provenance').textContent(),/overdue/);
    assert.equal(methodCalls,0,'no on-demand call on initial load');
    const publishedText=await page.locator('.newsdesk-provenance').textContent();
    const button=page.getByRole('button',{name:'Check for new stories'});
    if(width===390){await button.focus();await page.keyboard.press('Enter');}else await button.click();
    await page.getByRole('button',{name:'Checking…'}).waitFor();
    const extra=page.getByRole('region',{name:'On-demand market check'});
    await extra.getByRole('link',{name:'Unlisted policy update'}).waitFor();
    assert.equal(await extra.getByRole('link',{name:'Published policy story'}).count(),0,'no archive duplicate');
    assert.match(await extra.textContent(),/Some sources did not answer/);
    assert.match(await extra.textContent(),/does not update the scheduled feed/);
    assert.equal(await page.locator('.newsdesk-provenance').textContent(),publishedText,'archive timestamp unchanged');
    assert.equal(methodCalls,1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no phone/desktop page overflow');
    await button.click();
    await page.getByText('An extra check was just requested.',{exact:false}).waitFor();
    assert.equal(methodCalls,1,'backoff does not send a duplicate');
    await page.clock.fastForward(130_000);
    unavailable=true;
    await button.click();
    await page.getByText('The on-demand check is unavailable.',{exact:false}).waitFor();
    assert.equal(methodCalls,2);
    assert.ok(await extra.getByRole('link',{name:'Unlisted policy update'}).isVisible(),'previous dated result survives failed refresh');
    stamp=fresh;
    await button.click();
    await page.getByText('No extra check was needed.',{exact:false}).waitFor();
    assert.doesNotMatch(await page.locator('.newsdesk-provenance').textContent(),/overdue/);
    assert.equal(methodCalls,2,'current schedule cannot run extra check');
    assert.deepEqual(errors,[]);
    assert.deepEqual(unlisted,[]);
    await context.close();
    console.log(`Alpha News explicit and fault states PASS at ${width}px (outbound traffic blocked)`);
  }
} finally {await browser.close();}
