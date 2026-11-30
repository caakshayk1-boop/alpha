// Today and My Desk, in a real browser: priorities and their order, the guest state, since-your-last-visit (before/after, basis, review, dismiss, undo, first visit,
// recording rule), layout at six widths, sticky-bar clearance, keyboard use, and layout shift on a throttled first load. AUTOMATED checks, not user research.
// Usage: node apps/tripwire/tests/today.mjs [baseUrl]
import { chromium } from 'playwright';
import { launchChromium } from '../tools/launch.mjs';
import { STATE, mockApi, SCREEN_DAY } from './fixtures.mjs';
const base = process.argv[2] ?? 'http://localhost:8801';
// SCREEN_DAY comes from the frozen fixture the mocks serve (fixtures.mjs)   // the served screen's own day, never a literal
const DAYWORD = new Date(SCREEN_DAY + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fails++; };
const b = await launchChromium();
const prevAt = new Date(Date.now() - 3 * 86400000).toISOString();
const GUEST = { ...STATE, follows: [], entries: [], paper: [], snaps: {} };
const snap = (o) => ({ at: prevAt, day: '2026-10-20', px: 2380, rsi: 66, rs3m: 2, from_high: -20, atr_pct: 3, sma200: 2450, high52: 3350, low52: 1976.8, trend: 'mixed', rules: 2, next_earnings: null, risk: 'LOW', elig: 'full', ...o });
const WITH = { ...STATE, follows: ['TCS'], seen: { TCS: [snap({})] } };
const open = async (state, route = '/#/today', o = {}) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...o });
  await ctx.addInitScript((s) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('tripwire:v1', JSON.stringify(s)); sessionStorage.setItem('seeded', '1'); } } catch {} }, state); await mockApi(ctx);
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(String(e).slice(0, 160))); await pg.goto(base + route);
  await pg.waitForFunction(() => !document.querySelector('.routewait'), null, { timeout: 15000 }).catch(() => {}); await pg.waitForSelector('[data-sec="brief"], .dsk', { timeout: 15000 }); await pg.waitForTimeout(800); return { ctx, pg, errs };
};
const saved = (pg) => pg.evaluate(() => JSON.parse(localStorage.getItem('tripwire:v1') ?? 'null'));
const text = (pg) => pg.locator('body').innerText();
// 11 Nov 2026 (revamp v2): the since-visit changes now live inside each company's row on the "Your names" board, and a row opens on a tap; open it before reading or pressing its changes.
const expand = async (pg, sym = 'TCS') => { const r = pg.locator(`[data-board-row="${sym}"]`); await r.waitFor(); if (!/\bopen\b/.test(await r.getAttribute('class'))) await r.locator('.br-hit').click(); await pg.waitForTimeout(350); };

/* ---- 1. a new user: one setup action and the brief; nothing counted that does not exist ---- */
{
  const { ctx, pg, errs } = await open(GUEST); await pg.waitForSelector('[data-sec="setup"]'); const t = await text(pg);
  const secs = await pg.$$eval('[data-sec]', (n) => n.map((x) => x.getAttribute('data-sec')));
  ok(secs.join() === 'brief,rules,setup,sample', `a new user sees the market brief, the rule board, then the setup card, then the labelled sample walkthrough, nothing else (got ${secs.join(', ')})`);
  ok(await pg.getByRole('button', { name: 'Find a company' }).count() === 1, 'exactly one setup action: Find a company');
  // 11 Nov 2026 (revamp v2): the data day is said once, in the collapsed "Data status" line at the foot (the header pill and the banner carry the headline); the brief keeps the price time in IST
  // 13 Nov 2026 (v6 home): the "Data status" accordion moved to Info; the strip's one basis line carries the prices' time (IST) and the data day
  await pg.waitForSelector('.mkt-data:not([data-fresh="loading"])', { timeout: 15000 }).catch(() => {});
  ok(/Market now/i.test(t) && /Data through (Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+ \w+/.test(await pg.locator('.mkt-data').innerText()) && /IST/.test(await pg.locator('[data-brief]').innerText()) && !(await pg.locator('.t-status, details.tfoot').count()), 'Today states its data day and its times in IST, once, in the Market now basis line (no Data status accordion)');
  // 17 Nov 2026: the record strip's one-line explanation of how the record is built ("... ledger → paper book") is intended copy, not a Paper book panel; it is excluded here and checked for as a strip.
  const tBody = await pg.evaluate(() => { const hid = [...document.querySelectorAll('.trust-strip')]; hid.forEach((e) => { e.style.display = 'none'; }); const out = document.body.innerText; hid.forEach((e) => { e.style.display = ''; }); return out; });
  ok(!/Following\s*0|Since your last visit|Due for review|Paper book|Paper entries from the close|Your path|\b0 of 4\b/i.test(tBody.replace(/\s+/g, ' ')), 'no zero-count panel, no path card, no empty section');
  ok(!(await pg.locator('.guest, .journey').count()), 'the old guest card and path card are gone');
  await pg.getByRole('button', { name: 'Find a company' }).click(); await pg.waitForSelector('[role=dialog] input'); ok(true, 'Find a company opens the search sheet'); await pg.keyboard.press('Escape');
  ok(!(await pg.locator('.trendmap').count()) && !(await pg.locator('.strip .tile').count()), 'the trend map and the commodity grid are not on Today');
  await pg.locator('a[href="#/markets"]').first().click(); await pg.waitForSelector('.trendmap', { timeout: 15000 });
  ok(await pg.locator('.mk-fx .tile').count() >= 6 && /trend map/i.test(await text(pg)), 'the Markets page carries the indices, the commodity grid and the trend map');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : '')); await ctx.close();
}
/* ---- 1b. a returning user: the market takeaway first (Phase 4, 1 Nov 2026), then changes and reviews, then the news (one heading), picks ---- */
{
  const { ctx, pg } = await open(WITH); await pg.waitForSelector('.nw-row'); const secs = await pg.$$eval('[data-sec]', (n) => n.map((x) => x.getAttribute('data-sec')));
  ok(secs.indexOf('brief') === 0 && secs.indexOf('rules') === 1 && secs.indexOf('changes') === 2 && secs.indexOf('news') > secs.indexOf('changes') && secs.indexOf('picks') === 3 && secs[secs.length - 1] === 'news', `returning order (v7): Market now (brief), the rule board, your names, picks, paper book, news (got ${secs.join(', ')})`);
  // 11 Nov 2026 (revamp v2): Today's news block is "Market news" (company stories sit on their own board rows)
  ok((await pg.getByRole('heading', { name: 'Market news' }).count()) === 1, 'the news block has one "Market news" heading, not two');
  ok(!(await pg.locator('.journey, [data-sec="setup"]').count()), 'no path card and no setup card for a returning user'); await ctx.close();
}

/* ---- 2. first visit with follows: tracking starts, nothing invented, recorded only after 3 s ---- */
{
  const { ctx, pg } = await open({ ...STATE, follows: ['TCS'] }); await pg.waitForSelector('[data-sv="first"]'); await pg.locator('.sv').scrollIntoViewIfNeeded(); const t = await text(pg);
  ok(/Tracking starts today/.test(t) && !(await pg.locator('.svi').count()), 'first visit: "Tracking starts today" and no change is shown');
  ok(!(await saved(pg)).seen?.TCS?.length, 'nothing is recorded before the module has been on screen for 3 s');
  await pg.waitForTimeout(3600); const s1 = await saved(pg);
  ok(s1.seen?.TCS?.length === 1 && s1.seen.TCS[0].day === SCREEN_DAY, 'after 3 s the snapshot of the screen day is recorded');
  await pg.reload(); await pg.waitForSelector('[data-sec="changes"]'); await pg.waitForTimeout(1200);
  ok(!(await pg.locator('[data-sv="first"]').count()) && /Nothing meaningful changed/.test(await text(pg)), 'the next visit compares with it: same data, nothing meaningful changed');
  await ctx.close();
}
{
  const { ctx, pg } = await open({ ...STATE, follows: ['TCS'] }, '/#/today'); await pg.waitForSelector('[data-sv="first"]'); await pg.evaluate(() => { location.hash = '#/profile'; }); await pg.waitForTimeout(3800);
  ok(!(await saved(pg)).seen?.TCS?.length, 'leaving before 3 s records nothing'); await ctx.close();
}

/* ---- 3. with a prior snapshot: changes, before and after, basis, review, dismiss, undo, persistence ---- */
{
  const { ctx, pg } = await open(WITH); await pg.waitForSelector('.svi', { state: 'attached' }); await expand(pg); await pg.locator('.sv').scrollIntoViewIfNeeded(); const t = await pg.locator('.sv').innerText();
  const items = await pg.locator('.svi').count();
  ok(items >= 3, `meaningful changes are listed (${items})`);
  ok(/Moved above its 200-day average/.test(t) && /RSI crossed 70/.test(t), 'crossing the 200-day and RSI 70 are reported');
  ok(/RSI 66\s*→\s*RSI 75|RSI 66[\s\S]*RSI 75/.test(t), 'each item shows before and after');
  ok(new RegExp(`Screen data, 2026-10-20 to ${SCREEN_DAY}`).test(await pg.locator('.svi-basis').first().evaluate((n) => (n.open = true, n.textContent))), 'the basis names both screen days');
  ok(new RegExp(`screen data Tue 20 Oct to ${DAYWORD}`, 'i').test(t), 'the module states the period it compares');
  ok(!/New information to review|stated invalidation/.test(t), 'ordinary changes omit repetitive generic framing');
  ok(await pg.locator('[data-board-row="TCS"] .svevents').count() === 1 && await pg.locator('[data-board-row]').count() === 1, 'all changes for TCS share one company row (11 Nov 2026: a board row, was a company card)');
  ok(!/\b(will|expected|likely|bullish|bearish|buy|sell)\b/i.test(t), 'no prediction or advice wording');
  const n0 = items; const first = pg.locator('.svi').first(); const title = await first.locator('.svi-t').innerText();
  await first.getByRole('button', { name: /^Dismiss/ }).click(); await pg.waitForTimeout(250);
  ok((await pg.locator('.svi').count()) === n0 - 1 && /Dismissed/.test(await pg.locator('.svmsg').innerText()), 'dismiss removes the item and says so in a status region');
  ok(await pg.locator('.svmsg').getAttribute('role') === 'status', 'the message is a role=status region');
  await pg.locator('.svmsg').getByRole('button', { name: 'Undo' }).click(); await pg.waitForTimeout(250);
  ok((await pg.locator('.svi').count()) === n0 && (await pg.locator('.svi-t', { hasText: title }).count()) === 1, 'undo restores the item');
  await pg.locator('.svi').first().getByRole('button', { name: /^Dismiss/ }).click(); await pg.waitForTimeout(250);
  await pg.getByRole('button', { name: /Show dismissed \(1\)/ }).click(); ok((await pg.locator('.svlist.dis .svi').count()) === 1, '"Show dismissed" lists it');
  await pg.locator('.svlist.dis').getByRole('button', { name: 'Restore' }).click(); await pg.waitForTimeout(250); ok((await pg.locator('.svi').count()) === n0, 'restore from the dismissed list works');
  await pg.locator('.svi').first().getByRole('button', { name: /^Dismiss/ }).click(); await pg.waitForTimeout(3600);
  const sv = await saved(pg); ok(Object.keys(sv.dismissed ?? {}).length === 1 && sv.inbox.length === n0 && sv.seen.TCS.length === 2, `dismissal, the unacknowledged changes and the new snapshot are saved (dismissed ${Object.keys(sv.dismissed ?? {}).length}, inbox ${sv.inbox?.length} of ${n0}, snapshots ${sv.seen?.TCS?.length})`);
  ok(!/https?:\/\/[^ ]*(thesis|Seed thesis)/i.test(pg.url()) && !pg.url().includes('invalidation'), 'no thesis text in the URL');
  await pg.reload(); await pg.waitForSelector('[data-sec="changes"]'); await pg.waitForTimeout(1200); await expand(pg);
  const t2 = await pg.locator('.sv').innerText();
  ok(!(await pg.locator('.svi-new').count()) && (await pg.locator('.svi').count()) === n0 - 1 && /Show dismissed \(1\)/.test(t2), `on the next visit the seen changes are kept (not "New"), the dismissed one stays dismissed (new ${await pg.locator('.svi-new').count()}, items ${await pg.locator('.svi').count()} of ${n0}, ${t2.slice(-120).replace(/\n/g, ' ')})`);
  await ctx.close();
}

/* ---- 4. the thesis link is an explicit rule: a stated level crossed ---- */
{
  const st = { ...WITH, entries: [{ ...STATE.entries[0], versions: [{ ...STATE.entries[0].versions[0], invalidation: 'Close below 2,550', reviewOn: '2027-01-01' }] }], seen: { TCS: [snap({ px: 2600 })] } };
  const { ctx, pg } = await open(st); await pg.waitForSelector('.svi', { state: 'attached' }); await expand(pg); const t = await pg.locator('.sv').innerText();
  ok(/Crossed your stated invalidation level 2,550/.test(t), 'a price below the level written in the thesis says "crossed your stated invalidation level 2,550"');
  ok((await pg.locator('.svi').first().innerText()).includes('invalidation'), 'it is listed first');
  await pg.locator('.svi').first().getByRole('button', { name: 'Review thesis' }).click(); await pg.waitForSelector('textarea#t-thesis'); ok(true, 'Review opens the thesis sheet'); await ctx.close();
}

/* ---- 5. keyboard: dismiss and undo without a pointer ---- */
{
  const { ctx, pg } = await open(WITH); await pg.waitForSelector('.svi', { state: 'attached' }); await expand(pg); const n0 = await pg.locator('.svi').count();
  const btn = pg.locator('.svi').first().getByRole('button', { name: /^Dismiss/ }); await btn.focus(); await pg.keyboard.press('Enter'); await pg.waitForTimeout(250);
  ok((await pg.locator('.svi').count()) === n0 - 1, 'Enter on Dismiss works');
  const und = pg.locator('.svmsg').getByRole('button', { name: 'Undo' }); await und.focus(); const box = await und.boundingBox(); ok(box.height >= 44 - 1, `Undo is a 44px target (${Math.round(box.height)})`); await pg.keyboard.press('Enter'); await pg.waitForTimeout(250);
  ok((await pg.locator('.svi').count()) === n0, 'Enter on Undo restores');
  const act = await pg.locator('.svi-act .btn').first().boundingBox(); ok(act.height >= 43, `Review and Dismiss are 44px targets (${Math.round(act.height)})`);
  await ctx.close();
}

/* ---- 6a. review dates to a calendar file (18 Nov 2026): local, names the company only ---- */
{
  const day = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10); const st = { ...WITH, entries: [{ ...STATE.entries[0], versions: [{ ...STATE.entries[0].versions[0], thesis: 'PRIVATE-NOTE-XYZ', reviewOn: day }] }] };
  const { ctx, pg } = await open(st, '/#/desk'); await pg.waitForSelector('[data-ics]');
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.locator('[data-ics]').click()]);
  const txt = await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8');
  ok(/^tripwire-reviews-\d{4}-\d{2}-\d{2}\.ics$/.test(dl.suggestedFilename()) && txt.startsWith('BEGIN:VCALENDAR\r\n') && txt.includes(`DTSTART;VALUE=DATE:${day.replace(/-/g, '')}`) && txt.includes('SUMMARY:Review your thesis on TCS'), 'the calendar file carries the review date and names the company');
  ok(!txt.includes('PRIVATE-NOTE-XYZ'), 'the thesis text is not written into the calendar file');
  await ctx.close();
}

/* ---- 6. my desk workspace ---- */
{
  const st = { ...WITH, entries: [{ ...STATE.entries[0], versions: [{ ...STATE.entries[0].versions[0], reviewOn: '2026-10-30' }] }] };
  const { ctx, pg } = await open(st, '/#/desk'); await pg.waitForSelector('[data-desk="workspace"]'); const t = await text(pg);
  for (const h of ['Upcoming reviews', 'Recent decisions', 'Followed companies', 'Saved theses']) ok(t.includes(h), `My Desk shows "${h}" because it holds something`);
  ok(!t.includes('Open questions') && !(await pg.locator('#dsk-qsel').count()), 'Open questions and the question form stay hidden until there is one or it is opened');
  await pg.getByRole('button', { name: 'Add a question' }).click(); await pg.locator('#dsk-qsel').selectOption({ label: 'TCS' }); await pg.getByRole('textbox', { name: 'Question' }).fill('Will deal wins hold margins?'); await pg.getByRole('button', { name: 'Save', exact: true }).click(); await pg.waitForTimeout(300);
  const sv = await saved(pg); ok(sv.entries[0].versions.length === 2 && sv.entries[0].versions[1].question === 'Will deal wins hold margins?' && sv.entries[0].versions[0].question === undefined, 'a question is saved as a new thesis version; the earlier one is untouched');
  ok(/Will deal wins hold margins\?/.test(await pg.locator('[data-desk]').innerText()) && (await text(pg)).includes('Open questions'), 'the question is listed and its section now appears');
  for (const v of ['follow', 'journal', 'plans', 'saved']) { await pg.goto(base + `/#/desk?v=${v}`); await pg.waitForTimeout(500); ok(await pg.locator(`.seg [aria-selected=true]`).count() === 1 && (await pg.locator('.seg [aria-selected=true]').innerText()).length > 0, `#/desk?v=${v} still opens its tab`); }
  await ctx.close();
}

/* ---- 7. no horizontal overflow, nothing under the sticky bars ---- */
for (const w of [360, 390, 430, 768, 1024, 1440]) {
  const { ctx, pg } = await open(WITH, '/#/today', { viewport: { width: w, height: w >= 1000 ? 900 : 844 } });
  for (const r of ['/#/today', '/#/markets', '/#/desk']) { await pg.goto(base + '/'); await pg.goto(base + r); await pg.waitForFunction(() => !document.querySelector('.routewait'), null, { timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(900);
    const o = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })); ok(o.sw <= o.cw + 1, `${w}px ${r}: no horizontal overflow (${o.sw} vs ${o.cw})`); }
  if (w <= 768) {
    await pg.goto(base + '/#/today'); await pg.waitForSelector('.tfoot', { timeout: 15000 }); await pg.waitForTimeout(500); await pg.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => { const f = document.querySelector('.tfoot').getBoundingClientRect(); const t = document.querySelector('nav.tabs').getBoundingClientRect(); return { fb: f.bottom, tt: t.top }; });
    ok(r.fb <= r.tt + 1, `${w}px: the last line of Today clears the tab bar (${Math.round(r.fb)} <= ${Math.round(r.tt)})`);
  }
  await ctx.close();
}

/* ---- 8. reduced motion keeps everything working ---- */
{
  const { ctx, pg } = await open(WITH, '/#/today', { reducedMotion: 'reduce' }); await pg.waitForSelector('.svi', { state: 'attached' }); const tr = await pg.locator('.svi').first().evaluate((n) => getComputedStyle(n).transitionDuration);
  ok(/^0s/.test(tr), `reduced motion: no transition on change items (${tr})`); await ctx.close();
}

/* ---- 10. (11 Nov 2026, revamp v2) the "Your names" board: one row per followed name, chips, tap to open, company news on its row and never again in Market news ---- */
{
  const { ctx, pg, errs } = await open({ ...WITH, follows: ['TCS', 'GCSL'] }); await pg.waitForSelector('[data-board-row]'); await pg.waitForSelector('.nw-row, .nw-empty', { timeout: 20000 }); await pg.waitForTimeout(1500);
  ok(await pg.locator('[data-board-row]').count() === 2, 'one board row per followed company');
  const tcs = pg.locator('[data-board-row="TCS"]'); const hit = tcs.locator('.br-hit');
  ok(/TCS/.test(await tcs.locator('.br-sym').innerText()) && /Tata Consultancy/i.test(await tcs.locator('.br-name').innerText()) && /₹[\d,.]+/.test(await tcs.locator('.br-px b').innerText()), 'a row carries the symbol, the company name and the price');
  // v6: a collapsed row carries ONE status chip (and a "+N" count); the full list is the first thing in the opened row
  ok(await tcs.locator('.br-chips .br-chip').count() <= 2 && /\+\d+/.test(await tcs.locator('.br-chips').innerText()), `a collapsed row shows one status chip and how many more (${(await tcs.locator('.br-chips').innerText()).replace(/\n/g, ' | ')})`);
  ok(await hit.getAttribute('aria-expanded') === 'false' && !(await tcs.locator('.br-act').isVisible()), 'a row starts closed, its panel out of view and out of the tab order');
  const hb = await hit.boundingBox(); ok(hb.height >= 44, `the row is at least a 44px target (${Math.round(hb.height)})`);
  await hit.focus(); await pg.keyboard.press('Enter'); await pg.waitForTimeout(400);
  ok(await hit.getAttribute('aria-expanded') === 'true' && await tcs.getByRole('link', { name: 'Open company' }).isVisible() && await tcs.getByRole('button', { name: 'Review thesis' }).isVisible(), 'Enter opens the row: Open company and Review thesis');
  ok(/(Crossed above 200-day|RSI above 70)/.test(await tcs.locator('.br-all').innerText()), `the opened row names everything flagged (${(await tcs.locator('.br-all').innerText()).replace(/\n/g, ' | ')})`);
  const boardNews = await tcs.locator('.br-news a').allInnerTexts(); const marketNews = await pg.locator('section.nw .nw-head').allInnerTexts();
  ok(boardNews.some((h) => /TCS Q2 net profit/.test(h)) && !marketNews.some((h) => /TCS Q2 net profit/.test(h)), `the company's headline is on its row and not repeated in Market news (row: ${boardNews.length}, market: ${marketNews.join(' | ').slice(0, 120)})`);
  ok(marketNews.length <= 3 && await pg.locator('section.nw a[href="#/news"]', { hasText: 'All news' }).count() === 1, `Market news shows at most three stories, then All news (${marketNews.length})`);
  const href = await tcs.locator('.br-news a').first().getAttribute('href'); ok(/^https?:\/\//.test(href ?? '') && await tcs.locator('.br-news a').first().getAttribute('target') === '_blank', 'a row headline links out, in a new tab');
  await hit.click(); await pg.waitForTimeout(400); ok(await hit.getAttribute('aria-expanded') === 'false', 'a second tap closes it');
  const t = await text(pg); ok(!/Since your last visit\n|Due for review|What matters now|What changed/.test(t.replace(/SINCE YOUR LAST VISIT/g, '')), 'the separate since-visit, due-for-review, what-matters-now and what-changed blocks are gone');
  ok((t.match(/sessions? (behind|before)/g) ?? []).length <= 1, 'the screen\'s lag is said at most once in the page body (the banner)');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : '')); await ctx.close();
}
{
  const { ctx, pg } = await open({ ...STATE, follows: [], onboarded: true }); await pg.waitForSelector('[data-sec="changes"]');
  ok(/Follow a company/.test(await pg.locator('[data-sec="changes"]').innerText()) && await pg.locator('[data-sec="changes"]').getByRole('button', { name: 'Find a company' }).count() === 1, 'nothing followed: one line and a Find a company button'); await ctx.close();
}

/* ---- 9. layout shift on a throttled first load ---- */
{
  const runs = [];
  for (let rep = 0; rep < 3; rep++) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' }); await ctx.addInitScript((s) => localStorage.setItem('tripwire:v1', JSON.stringify(s)), WITH); await mockApi(ctx);
    const pg = await ctx.newPage(); const cdp = await ctx.newCDPSession(pg);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await pg.addInitScript(() => { window.__v = { cls: 0, src: [] }; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__v.cls += e.value; window.__v.src.push(`${e.value.toFixed(3)}@${Math.round(e.startTime)}ms ${(e.sources || []).map((x) => (x.node?.nodeName ?? '') + '.' + (x.node?.className ?? '')).join(' | ')}`); } }).observe({ type: 'layout-shift', buffered: true }); });
    await pg.goto(base + '/#/today', { waitUntil: 'load' }); await pg.waitForSelector('[data-sec="brief"]', { timeout: 30000 }); await pg.waitForTimeout(6000);
    const v = await pg.evaluate(() => window.__v); runs.push(v.cls); if (v.cls > 0.05) console.log('  shifts: ' + v.src.join(' ; ')); await ctx.close();
  }
  runs.sort(); ok(runs[1] <= 0.1, `CLS ${runs[1].toFixed(3)} (median of 3, 4x CPU, 1.6 Mbit/s) is at most 0.1`);
}
await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
