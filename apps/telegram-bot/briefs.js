// Three weekday briefs in Malaysia time: 08:00 plan, 12:00 open check, 18:30 close scorecard.
// Pure functions (no Cloudflare imports) so node --test runs them. Rule: a missing value is "n/a", never zero, never guessed.
// Each brief says what CHANGED since the previous brief; sites with no change collapse into one line.
import { esc, SOURCES } from './commands.js';
import { rank } from './news.js';
import { loadIndexArchives, loadIndexDaily, weeklyBreadth, day, marketRows, marketState, moneyFlows, paperRulebook, paperTripwire, reportSessions } from './scorecard.js';

export const TZ = 'Asia/Kuala_Lumpur';
export const SLOTS = [
  { id: 'morning', hour: 8, minute: 0, title: 'Morning plan' },
  { id: 'open', hour: 12, minute: 0, title: 'Open check' },
  { id: 'close', hour: 18, minute: 30, title: 'Close scorecard' },
  { id: 'weekly', hour: 9, minute: 0, title: 'Weekly review', days: 'sat' },
];
export const LINKS = [
  ['Tripwire', 'https://tripwire.askakshay.com'],
  ['Alpha', 'https://alpha.askakshay.com'],
  ['Rulebook', 'https://lockedfree.askakshay.com'],
];
const LABELS = {NIFTY:'Nifty',BANKNIFTY:'Bank Nifty',VIX:'India VIX'};
const istTime = t => new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t*1000));

const WINDOW_MIN = 60;
/** The cron fires every 5 minutes. A slot is due (Mon-Fri, or Saturday for the weekly review) for 60 minutes from its start, so a failed first send is retried on the next ticks.
 *  The key is claimed before sending, so a repeat tick after a successful send does nothing. */
export function dueSlot(nowMs, tz = TZ, slots = SLOTS) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(new Date(nowMs)).map((x) => [x.type, x.value]));
  if (p.weekday === 'Sun') return null;
  const sat = p.weekday === 'Sat';
  const mins = Number(p.hour) * 60 + Number(p.minute);
  const slot = slots.find((s) => (s.days === 'sat') === sat && mins >= s.hour * 60 + s.minute && mins < s.hour * 60 + s.minute + WINDOW_MIN);
  return slot ? { slot, key: `${p.year}-${p.month}-${p.day}:${slot.id}` } : null;
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const fmt = (v, d = 2) => (isNum(v) ? v.toLocaleString('en-IN', { maximumFractionDigits: d }) : 'n/a');
const sgn = (p) => (p === null ? 'n/a' : `${p >= 0 ? '+' : ''}${p.toFixed(2)}%`);

/** Raw feeds in, small comparable state out. Any feed may be null (source down); its part stays null. */
export function digestFeeds(f, nowMs = Date.now()) {
  const st = { market: null, hub: null, tw: null, lf: null, apex: null, flows: null };
  const expected = reportSessions(nowMs).last;
  if (f.pulse || Object.keys(f.indexArchives || {}).length) st.market = marketState(f.pulse,f.indexArchives,nowMs,f.indexDaily);
  const s = f.signals;
  if (s) {
    const g = s.gate || {};
    const list = Array.isArray(s.signals) ? s.signals : [];
    st.hub = {
      gateOn: g.on === true ? true : g.on === false ? false : null,
      passed: isNum(g.passed) ? g.passed : null, total: Array.isArray(g.checks) ? g.checks.length : null,
      dataThrough: day(s.data_through) ? s.data_through : null,
      gateDay: day(g.date) ? g.date : null,
      fresh: s.data_through === expected && g.date === expected && typeof g.on === 'boolean' && Array.isArray(s.signals),
      syms: list.map((x) => String(x.sym || x.symbol || x.s || '').toUpperCase()).filter(Boolean),
      record: s.record || {}, alertable: s.alertable === true, why: typeof s.alert_why === 'string' ? s.alert_why : null,
    };
  }
  st.tw = paperTripwire(f.ledger);
  st.lf = paperRulebook(f.rulebook);
  const hp = f.hubPulse;
  const stamp = hp?.as_of ?? hp?.built_on;
  const sec = Array.isArray(hp?.sectors_day) ? hp.sectors_day.filter(x=>typeof x?.name==='string'&&isNum(x.median)) : [];
  if (day(stamp) && stamp <= expected && sec.length) {
    const sorted = [...sec].sort((a,b)=>b.median-a.median);
    st.apex = {builtOn:stamp,lead:sorted[0],lag:sorted.at(-1)};
  }
  const fl = {fii:moneyFlows(f.fiidii,expected,f.nseFlows),breadth:weeklyBreadth(hp,expected)};
  const mq = f.macro && f.macro.quotes;
  if (mq) {
    const labels = [['BRENT', 'Brent', 2], ['GOLD', 'Gold', 1], ['BTC', 'BTC', 0], ['USDMYR', 'USD/MYR', 3]];
    fl.macro = labels.filter(([k]) => mq[k] && isNum(mq[k].px)).map(([k, label, d]) => ({ label, px: mq[k].px, d, pct: null, date: isNum(mq[k].pt) && mq[k].pt > 0 && mq[k].pt*1000 <= nowMs ? new Date(mq[k].pt*1000).toISOString().slice(0,10) : null }));
  }
  if (fl.fii || fl.breadth || (fl.macro && fl.macro.length)) st.flows = fl;
  return st;
}

/** What gets stored between briefs: just enough to say what changed. */
export function snapshot(st, nowMs = Date.now()) {
  return {
    schema: 2, at: nowMs,
    hub: st.hub && { gateOn: st.hub.gateOn, fresh: st.hub.fresh, dataThrough: st.hub.dataThrough, syms: st.hub.syms },
    tw: st.tw && { lastDay: st.tw.lastDay, open: st.tw.open },
    lf: st.lf && { asOf: st.lf.asOf, open: st.lf.open, closed: st.lf.closed },
    apex: st.apex && { lead: st.apex.lead.name, builtOn: st.apex.builtOn },
  };
}

const onOff = (v) => (v === true ? 'ON' : v === false ? 'OFF' : 'n/a');

/** Plain-language changes per site since the previous snapshot. Returns null for "no previous brief". */
export function changes(prev, st) {
  if (!prev || prev.schema !== 2) return null;
  const out = { Alpha: [], Tripwire: [], Rulebook: [], 'Alpha sector data': [] };
  if (prev.hub?.fresh && st.hub?.fresh) {
    if (prev.hub.gateOn !== st.hub.gateOn) out.Alpha.push(`Gate flipped ${onOff(prev.hub.gateOn)} → ${onOff(st.hub.gateOn)}`);
    const added = st.hub.syms.filter((x) => !prev.hub.syms.includes(x));
    const gone = prev.hub.syms.filter((x) => !st.hub.syms.includes(x));
    if (added.length) out.Alpha.push(`New signal: ${added.map(esc).join(', ')}`);
    if (gone.length) out.Alpha.push(`No longer open: ${gone.map(esc).join(', ')}`);
    if (prev.hub.dataThrough !== st.hub.dataThrough) out.Alpha.push(`New session data through ${esc(st.hub.dataThrough || 'n/a')}`);
  }
  if (prev.tw && st.tw) {
    if (prev.tw.lastDay !== st.tw.lastDay) out.Tripwire.push(`New ledger day ${esc(st.tw.lastDay || 'n/a')}`);
    if (prev.tw.open !== st.tw.open) out.Tripwire.push(`Open paper positions ${prev.tw.open} → ${st.tw.open}`);
  }
  if (prev.lf && st.lf) {
    if (prev.lf.asOf !== st.lf.asOf) out.Rulebook.push(`Ledger updated to ${esc(st.lf.asOf || 'n/a')}`);
    if (prev.lf.open !== st.lf.open || prev.lf.closed !== st.lf.closed) out.Rulebook.push(`Open ${prev.lf.open} → ${st.lf.open}, closed ${prev.lf.closed} → ${st.lf.closed}`);
  }
  if (prev.apex && st.apex && prev.apex.lead !== st.apex.lead.name) out['Alpha sector data'].push(`Sector heat leader: ${esc(prev.apex.lead || 'n/a')} → ${esc(st.apex.lead.name)}`);
  return out;
}

/** Stories scored by significance, with a bonus when a named company is in your Alpha signals (+0.3) or Tripwire's open paper picks (+0.1).
 *  At most 2 stories per company, so one busy stock cannot fill the whole list. */
export function pickCandidates(events, nowMs, st) {
  const sig = new Set(st.hub?.fresh ? st.hub.syms : []);
  const picks = new Set(st.tw ? st.tw.openSyms : []);
  const syms = (e) => (Array.isArray(e.entities) ? e.entities.map((x) => String((x && x.sym) || '').toUpperCase()).filter(Boolean) : []);
  const scored = rank(events, nowMs).map((e, i) => {
    const ss = syms(e);
    const bonus = ss.some((x) => sig.has(x)) ? 0.3 : ss.some((x) => picks.has(x)) ? 0.1 : 0;
    return { e, mine: bonus > 0, s: (e.significance || 0) + bonus, i, key: ss[0] || null };
  }).sort((a, b) => b.s - a.s || a.i - b.i);
  const seen = {};
  const out = [];
  for (const x of scored) {
    if (x.key) { seen[x.key] = (seen[x.key] || 0) + 1; if (seen[x.key] > 2) continue; }
    out.push({ ...x.e, mine: x.mine });
  }
  return out;
}

// Some feed links are 500+ characters (Google News). Past 300 the headline is shown without a link, so a message never grows past Telegram's 4096 limit mid-tag.
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') && String(u).length <= 300 ? String(u).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') : null);
export const newsLines = (items) => items.map((e, i) => {
  const u = safeUrl(e.canonicalUrl);
  const h = esc(e.headline);
  return `${i + 1}. ${e.mine ? '★ ' : ''}${u ? `<a href="${u}">${h}</a>` : h} <i>(${esc(e.sourceTitle || 'source n/a')})</i>`;
});

function verdict(st, slot) {
  const h=st.hub, rows=marketRows(st.market,slot);
  const parts=[h?.fresh ? `Gate ${onOff(h.gateOn)} · ${h.syms.length ? h.syms.length+' signal'+(h.syms.length===1?'':'s') : 'no signals'}`
    : h?.gateDay ? `Alpha gate ${onOff(h.gateOn)} on ${h.gateDay} (not current)` : 'Alpha gate unavailable'];
  const n=rows.find(x=>x.k==='NIFTY'), v=rows.find(x=>x.k==='VIX');
  if (n?.pct != null) parts.push(`Nifty ${sgn(n.pct)}`);
  if (isNum(v?.px)) parts.push(`VIX ${fmt(v.px,2)}`);
  return parts.join(' · ');
}
const tradedToday = m => !!(m && (Object.values(m.quotes).some(x=>x.date===m.today) || Object.keys(m.archives[m.today]||{}).length));
function marketBlock(st, slot) {
  const rows=marketRows(st.market,slot);
  const label=slot==='open' ? 'Market so far' : 'Market close check';
  if (!rows.some(x=>isNum(x.px))) return `<b>${label}</b>\nNo ${slot==='open'?'trading':'closing'} data${rows[0]?.date?' for '+rows[0].date:''}; no change calculated.`;
  const lines=rows.map(x=>{
    if (!isNum(x.px)) return LABELS[x.k]+': unavailable';
    const basis=x.official ? 'NSE published close' : `delayed print ${istTime(x.timestamp)} IST`;
    return `${LABELS[x.k]}: ${fmt(x.px,2)}${x.pct===null?'':` · ${sgn(x.pct)}`} · ${basis}`;
  });
  // No prior close from any source: one shared note, never the same "unavailable" on every row.
  if (!rows.some(x=>x.pct!==null)) lines.push('<i>Day change unavailable: no prior-session close could be sourced.</i>');
  return `<b>${label} · ${rows[0].date} IST</b>\n`+lines.join('\n');
}

function slotBlock(slotId, st) {
  const h = st.hub;
  const lines = [];
  if (slotId === 'morning' && h?.fresh) {
    lines.push(`Gate ${onOff(h.gateOn)}${h.passed !== null && h.total !== null ? ` (${h.passed} of ${h.total} rules pass)` : ''}, data through ${esc(h.dataThrough || 'n/a')}.`);
    if (!h.alertable && h.why) lines.push(`<i>Hub alerts are off. ${esc(h.why.replace(/^Alerts off:\s*/i, '').replace(/^./, (c) => c.toUpperCase()))}</i>`);
  }
  if (slotId === 'close') {
    const fl = st.flows;
    if (fl?.fii?.stale) lines.push(`NSE provisional flows: latest available ${fl.fii.date}; older amounts omitted.`);
    else if (fl?.fii) lines.push(`NSE provisional flows (${fl.fii.date}, ₹ crore): FII ${fmt(fl.fii.fii)} · DII ${fmt(fl.fii.dii)}`);
    if (fl?.breadth) lines.push(`Alpha weekly-return breadth (${fl.breadth.date}): ${fmt(fl.breadth.up,0)} up, ${fmt(fl.breadth.down,0)} down, ${fmt(fl.breadth.counted-fl.breadth.up-fl.breadth.down,0)} flat of ${fmt(fl.breadth.counted,0)}.`);
    const macro = (fl?.macro || []).filter(x=>x.date).map(x=>`${x.label} ${fmt(x.px,x.d)} (${x.date} UTC, delayed)`);
    if (macro.length) lines.push(macro.join(' · '));
    if (st.tw) lines.push(`Tripwire selected paper book (${st.tw.lastDay}): ${st.tw.open} open · ${st.tw.awaiting} awaiting · ${st.tw.closed} closed${st.tw.openR===null?'':` · open net ${fmt(st.tw.openR)}R (${st.tw.marks.join(' to ')})`}.`);
    else lines.push('Tripwire selected paper book: unavailable.');
    if (st.lf) lines.push(`Rulebook paper account (${st.lf.asOf}): ${st.lf.open} open · ${st.lf.closed} closed. ${st.lf.equity===null?'Equity not verified.':`Equity ₹${fmt(st.lf.equity)}.`} ${st.lf.gain===null?'':`Total P&L ₹${fmt(st.lf.gain)} · open P&L ₹${fmt(st.lf.unreal)}.`}`);
    else lines.push('Rulebook paper account: unavailable.');
    const r=h?.record;
    if (!h?.fresh || !Number.isInteger(r?.closed) || r.closed < 0) lines.push(`Alpha Swing Registry: no current record${h?.dataThrough?' (data through '+h.dataThrough+')':''}.`);
    else if (!r.closed) lines.push(`Alpha Swing Registry (${h.dataThrough}): no closed positions yet.`);
    else lines.push(`Alpha Swing Registry (${h.dataThrough}): ${r.closed} closed, ${fmt(r.wins,0)} wins, ${fmt(r.total_r)}R net.`);
  }
  if (st.apex) lines.push(`Alpha large/mid-cap sector daily medians (${st.apex.builtOn}): lead ${esc(st.apex.lead.name)} ${sgn(st.apex.lead.median)}, lag ${esc(st.apex.lag.name)} ${sgn(st.apex.lag.median)}.`);
  return lines.join('\n');
}

const SITE_KEYS = { Alpha: 'hub', Tripwire: 'tw', Rulebook: 'lf', 'Alpha sector data': 'apex' };

/** Build the message. news = already chosen stories (max 5). prev = previous snapshot or null. Returns { text, buttons }. */
export function compose(slot, st, prev, news, nowMs = Date.now()) {
  let list = news;
  let r = build(slot, st, prev, list, nowMs);
  while (r.text.length > 3800 && list.length) { list = list.slice(0, -1); r = build(slot, st, prev, list, nowMs); }
  return { ...r, shown: list };
}

function build(slot, st, prev, news, nowMs) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const when = f.format(new Date(nowMs)).replace(',', '');
  const ch = changes(prev, st);
  const down = Object.entries(SITE_KEYS).filter(([, k]) => !st[k]).map(([n]) => n);
  const anyChange = ch && Object.values(ch).some((a) => a.length);
  const marketOpen = tradedToday(st.market);
  const head = `<b>${esc(slot.title)} · sent ${esc(when)} MYT</b>\n${esc(verdict(st,slot.id))}`;
  // Quiet day: nothing changed, no trading today and no news left to send. One line, no ping-worthy noise.
  if (ch && !anyChange && !down.length && !news.length && slot.id === 'open' && !marketOpen) {
    return { text: `${head}\nNo changes since the last brief. No trading data for today.`, buttons: LINKS };
  }
  const out = [head, '', marketBlock(st, slot.id)];
  const extra = slotBlock(slot.id, st);
  if (extra) out.push('', extra);
  if (ch) {
    const lines = [];
    const quiet = [];
    for (const [name, arr] of Object.entries(ch)) {
      if (down.includes(name) || (name==='Alpha'&&!st.hub?.fresh)) continue;
      if (arr.length) lines.push(...arr.map((x) => `• <b>${name}</b>: ${x}`)); else quiet.push(name);
    }
    out.push('', '<b>Since the last brief</b>');
    if (lines.length) out.push(...lines);
    out.push(quiet.length ? `No change: ${quiet.join(', ')}` : '');
  } else {
    out.push('', '<i>First comparable brief: figures from older versions are not used for change comparisons.</i>');
  }
  if (down.length) out.push(`<i>Source unavailable: ${down.join(', ')}</i>`);
  if (news.length) out.push('', `<b>News (${news.length})</b> ★ = a company in current Alpha signals or Tripwire's selected open book`, ...newsLines(news));
  out.push('', '<i>Paper research, educational, not advice.</i>');
  return { text: out.filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n'), buttons: LINKS };
}

/** Alpha's pulse.json is stamped with built_on, the build date — since the Market Desk rebuild
 *  that is the calendar day of the build, not the session the data describes, so the sector and
 *  breadth guards below rejected it as "from the future". summary.json comes from the same build
 *  (same built_on) and carries the true data date; when the two built_on values match, the pulse
 *  inherits that as_of. Any mismatch leaves the pulse exactly as published. */
export function stampHubPulse(hp, summary) {
  if (!hp || !summary || !day(summary.as_of) || summary.built_on !== hp.built_on) return hp;
  return { ...hp, as_of: summary.as_of };
}

/** Fetch every feed the brief needs. A failed feed is null, never a throw: one dead site must not cancel the brief. */
export async function gather(deps, slotId, now = Date.now()) {
  const get = async (u) => { try { return await deps.getJSON(u); } catch { return null; } };
  const close = slotId === 'close';
  const TW = 'https://tripwire.askakshay.com/api/';
  const archiveTask = slotId === 'weekly' ? {} : loadIndexArchives(deps.getText,now);
  const dailyTask = slotId === 'weekly' ? {} : loadIndexDaily(deps.getJSON);
  const [pulse, signals, ledger, rulebook, hubPulse, hubSummary, news, fiidii, macro, indexArchives, indexDaily, nseFlows] = await Promise.all([
    get(SOURCES.pulse), get(SOURCES.signals), get(SOURCES.ledger), get(SOURCES.rulebook), get(SOURCES.hubPulse), get(SOURCES.hubSummary), slotId === 'weekly' ? null : get(deps.newsUrl),
    close ? get(TW + 'fiidii') : null, close ? get(TW + 'macro') : null, archiveTask, dailyTask, close ? get('https://www.nseindia.com/api/fiidiiTradeReact') : null,
  ]);
  return { feeds: { pulse, signals, ledger, rulebook, hubPulse: stampHubPulse(hubPulse, hubSummary), fiidii, macro, indexArchives, indexDaily, nseFlows }, events: news && Array.isArray(news.events) ? news.events : [] };
}
