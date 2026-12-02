const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const base = 'https://alpha.test';
const dist = join(__dirname, '..', 'dist');
const dateLabel = (s) => new Date(s+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const setup = async (b, config) => {
  const c = await b.newContext({ ...config, serviceWorkers:'block' });
  await c.route(base+'/**', r => {
    const p = new URL(r.request().url()).pathname;
    if (p.startsWith('/api/')) return r.fulfill({status:503,json:{}});
    const f = join(dist,p,p.endsWith('/')?'index.html':'');
    return existsSync(f) ? r.fulfill({path:f}) : r.fulfill({status:404,body:''});
  });
  return c;
};
(async () => {
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE} : {});
  try {
    const c = await setup(browser, {reducedMotion:'reduce'});
    const pg = await c.newPage();
    const errors=[]; pg.on('pageerror',e=>errors.push(e.message));
    for (const w of [320,390,768,1280]) {
      await pg.setViewportSize({width:w,height:840});
      assert.equal((await pg.goto(base+'/rotation/')).status(),200);
      assert.equal(await pg.locator('main h1').count(),1);
      assert.equal(await pg.locator('[data-r-chart] svg').isVisible(),false);
      assert.equal(await pg.getByRole('heading',{name:'Sector rankings'}).isVisible(),true);
      assert.ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),w+'px overflow');
    }
    await pg.setViewportSize({width:390,height:850});
    const root = pg.locator('[data-rotation-root]');
    await root.waitFor();
    const model = JSON.parse(await root.getAttribute('data-rotation-model'));
    assert.ok(model.groups.length >= 3 && model.frames.length >= 2);
    assert.ok(model.frames.every(f=>f.date<model.publicationDay));
    const week = pg.locator('[data-rotation-week]');
    const group = pg.locator('[data-rotation-group]');
    const visible = pg.locator('[data-r-row]:not([hidden])');
    const chart=pg.locator('[data-r-chart]');
    const show=chart.locator('summary');
    assert.equal(await chart.locator('svg').isVisible(),false);
    const initial=await visible.evaluateAll(els=>els.map(el=>Number(el.dataset.rRow)));
    const values=initial.map(i=>model.frames[0].points[i]?.[0]??-Infinity);
    assert.deepEqual(values,[...values].sort((a,b)=>b-a));
    const rowButton=visible.nth(1).locator('[data-r-inspect]');
    const id=Number(await rowButton.getAttribute('data-r-inspect'));
    await rowButton.focus(); await rowButton.press('Enter');
    assert.equal(await pg.locator('[data-r-name]').evaluate(el=>el===document.activeElement),true);
    assert.equal(await pg.locator('[data-r-name]').innerText(),model.groups[id].name);
    assert.equal(await rowButton.getAttribute('aria-pressed'),'true');
    assert.equal(await chart.locator('svg').isVisible(),false);
    await show.focus(); await show.press('Enter');
    await chart.locator('svg').waitFor();
    await week.waitFor();
    const priorDate = await week.inputValue();
    const priorBenchmark = await pg.locator('[data-r-n4]').innerText();
    const leader = pg.locator('[data-r-focus-quick=leader]');
    if (await leader.isEnabled()) {
      await leader.focus(); await leader.press('Space');
      assert.ok(model.frames[0].points[Number(await group.inputValue())][0] > 0);
      assert.match(await pg.locator('[data-r-explain]').innerText(), /Over 4 weeks.*Nifty 50.*Over 13 weeks/);
    }
    const mixed = pg.locator('[data-r-focus-quick=mixed]');
    if (await mixed.isEnabled()) {
      await mixed.click();
      const point = model.frames[0].points[Number(await group.inputValue())];
      assert.ok(point[0] * point[1] < 0);
      assert.match(await pg.locator('[data-r-phase]').innerText(), /4w (ahead|behind)/);
    }
    assert.equal(await week.inputValue(),priorDate);
    assert.equal(await pg.locator('[data-r-n4]').innerText(),priorBenchmark);
    assert.ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await week.focus(); await week.press('ArrowDown');
    await pg.locator('[data-rotation-coverage]', {hasText:dateLabel(model.frames[1].date)}).waitFor();
    assert.equal(await week.inputValue(),model.frames[1].date);
    await group.selectOption({index:1});
    assert.equal(await pg.locator('[data-r-name]').textContent(),model.groups[1].name);
    assert.ok(await pg.locator('[data-r-trail]').getAttribute('points'));
    assert.equal(await pg.locator('[data-r-trail]').evaluate(el=>el.getAnimations().length),0);
    await pg.locator('[data-r-preset="split"]').click();
    assert.equal(await pg.locator('[data-r-phase-filter]').inputValue(),'split');
    assert.ok((await visible.allTextContents()).every(t=>/4w (ahead|behind)/.test(t)));
    await pg.locator('[data-r-preset="all"]').click();
    await pg.locator('[data-r-gap]').selectOption('5');
    assert.ok((await visible.evaluateAll(els=>els.map(el=>Number(el.dataset.rRow)))).every(i=>Math.abs(model.frames[1].points[i][0])>=4.95));
    await pg.locator('[data-r-phase-filter]').selectOption('missing');
    assert.equal(await visible.count(),0);
    assert.match(await pg.locator('[data-r-count]').innerText(),/No groups match these filters/);
    await pg.locator('[data-r-preset="nse"]').click();
    assert.equal(await pg.locator('[data-r-filter]').inputValue(),'nse');
    assert.equal(await visible.count(),model.groups.filter(g=>g.source==='nse').length);
    await pg.locator('[data-r-sort]').selectOption('long');
    const a = await visible.evaluateAll(els=>els.map(el=>Number(el.dataset.rRow)));
    const expect = a.slice().sort((i,j)=>(model.frames[1].points[j]?.[1]??-Infinity)-(model.frames[1].points[i]?.[1]??-Infinity));
    assert.deepEqual(a,expect);
    assert.match(await pg.locator('[data-r-range4]').innerText(),new RegExp(dateLabel(model.frames[1].from4)+' to '+dateLabel(model.frames[1].date)));
    const scale = pg.locator('[data-rotation-scale]');
    if (model.coreLimit < model.limit) {
      const maxNow = model.frames[0].points.findIndex(p=>p && (Math.abs(p[0])>model.coreLimit || Math.abs(p[1])>model.coreLimit));
      if (maxNow >= 0) {
        await week.selectOption(model.frames[0].date);
        await group.selectOption(String(maxNow));
        assert.match(await pg.locator('[data-r-history]').innerText(),/outside this map scale/);
        await scale.selectOption('all');
        assert.equal(await pg.locator('[data-r-highlight]').getAttribute('visibility'),'visible');
        assert.match(await pg.locator('[data-r-scale-caption]').innerText(),/All comparable groups fit/);
      }
    }
    await chart.getByText('Hide quadrant chart').click();
    assert.equal(await chart.locator('svg').isVisible(),false);
    assert.equal(await pg.getByRole('link',{name:'Chart option'}).getAttribute('href'),'#rotation-quadrant');
    assert.equal(await pg.getByRole('link',{name:'Open the daily sector map'}).getAttribute('href'),'/map/');
    assert.deepEqual(errors,[]);

    if (process.env.ROTATION_SCREENSHOTS === '1') {
      await week.selectOption(model.frames[0].date);
      await group.selectOption({index:0});
      if(await scale.count()) await scale.selectOption('core');
      for(const w of [390,1280]){
        await pg.setViewportSize({width:w,height:900});
        await pg.evaluate(()=>document.fonts.ready);
        await pg.evaluate(()=>window.scrollTo(0,0));
        await pg.screenshot({path:`/tmp/alpha-rotation-${w}.png`});
      }
    }

    // No script means default dated comparison and complete table remain available, with inactive controls hidden.
    const nojs = await setup(browser,{javaScriptEnabled:false});
    const fallback = await nojs.newPage(); await fallback.goto(base+'/rotation/');
    assert.equal(await fallback.locator('[data-r-row]').count(),model.groups.length);
    assert.equal(await fallback.locator('[data-rotation-week]').isVisible(),false);
    assert.match(await fallback.locator('[data-r-explain]').innerText(),/Nifty 50/);
    assert.equal(await fallback.locator('[data-r-chart] svg').isVisible(),false);
    await fallback.locator('[data-r-chart] summary').click();
    assert.equal(await fallback.locator('[data-r-chart] svg').isVisible(),true);
    assert.equal(await fallback.locator('[data-r-focus-quick=leader]').isVisible(),false);
    assert.match(await fallback.locator('[data-rotation-coverage]').innerText(),new RegExp(dateLabel(model.frames[0].date)));

    // Checker also confirms the explanatory entry point names the same method, not the old ninety-session copy.
    const research = readFileSync(join(dist,'research/index.html'),'utf8');
    assert.match(research,/4 and 13 complete weeks/);
    console.log({defaultDate:model.frames[0].date,withheld:model.withheld,groups:model.groups.length,periodSwitch:true,sourceFilter:true,sorted:true,nojs:true,errors});
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
