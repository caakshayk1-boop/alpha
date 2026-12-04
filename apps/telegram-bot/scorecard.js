// Dated close reference and paper-book facts shared by the owner briefs.
import { istClock, isTradingDay, lastFinishedSession, prevSession } from '../tripwire/src/calendar.ts';
import { buildLedgerView } from '../tripwire/src/ledgerview.ts';
import { planAutoBook } from '../tripwire/src/autobook.ts';

export const number = v => typeof v === 'number' && Number.isFinite(v);
const ArchiveLabels = Object.freeze({NIFTY:'Nifty 50',BANKNIFTY:'Nifty Bank',VIX:'India VIX'});
const positive = v => number(v) && v > 0;
const count = v => Number.isSafeInteger(v) && v >= 0;
export const day = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
const validDay = v => day(v) && isTradingDay(v);
const r2 = n => Math.round(n*100)/100;
export const INDEX_KEYS = ArchiveLabels;
export const archiveUrl = d => 'https://nsearchives.nseindia.com/content/indices/ind_close_all_' + d.slice(8,10) + d.slice(5,7) + d.slice(0,4) + '.csv';
export function reportSessions(now) {
  const {day: today, mins} = istClock(now);
  const last = lastFinishedSession(now);
  const active = isTradingDay(today);
  return {today, last, active, want: [...new Set([mins >= 960 ? today : null,last,prevSession(last),prevSession(today)].filter(validDay))]};
}
const csvLine = s => [...s.matchAll(/(?:^|,)\s*(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m => (m[1] === undefined ? m[2] : m[1].replace(/""/g,'"')).trim());
const parseDate = s => {
  if (day(s)) return s;
  const num = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (num) {const d=num[3]+'-'+num[2]+'-'+num[1];return day(d)?d:null;}
  const m = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (!m) return null;
  const mon = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(m[2].toLowerCase())+1;
  const date = m[3]+'-'+String(mon).padStart(2,'0')+'-'+m[1].padStart(2,'0');
  return mon && day(date) ? date : null;
};
export function archiveCloses(text, expected) {
  if (typeof text !== 'string' || !validDay(expected)) return null;
  const [head,...lines] = text.replace(/^\uFEFF/,'').split(/\r?\n/);
  const h = csvLine(head).map(x=>x.toLowerCase());
  const [name,date,close]=['index name','index date','closing index value'].map(x=>h.indexOf(x));
  if ([name,date,close].includes(-1)) return null;
  const prices = {}, duplicates = new Set();
  for (const line of lines) {
    const f = csvLine(line);
    const k = Object.keys(INDEX_KEYS).find(k=>INDEX_KEYS[k].toLowerCase() === f[name]?.toLowerCase());
    const px = Number(f[close]);
    if (!k || parseDate(f[date] || '') !== expected || !positive(px)) continue;
    if (k in prices) duplicates.add(k); else prices[k] = px;
  }
  for (const k of duplicates) delete prices[k];
  return prices;
}
export function marketState(pulse, archives, now, daily) {
  const { today, last, active } = reportSessions(now);
  const quotes = {};
  for (const k of Object.keys(INDEX_KEYS)) {
    const q = pulse?.quotes?.[k];
    const stamp = number(q?.pt) && q.pt > 0 && q.pt*1000 <= now ? istClock(q.pt*1000) : null;
    if (stamp && validDay(stamp.day) && positive(q.px) && stamp.mins >= 555 && stamp.mins <= 945)
      quotes[k] = {px:q.px, date:stamp.day, timestamp:q.pt, minutes:stamp.mins};
  }
  return {today, last, active, archives:archives || {}, daily:daily || {}, quotes};
}
export function marketRows(m, slot) {
  if (!m) return [];
  const date = slot === 'open' && m.active ? m.today : m.last;
  return Object.keys(INDEX_KEYS).map(k=>{
    const close = m.archives[date]?.[k], last = m.quotes[k];
    const official = slot !== 'open' && positive(close);
    const quote = last?.date === date && (slot === 'open' || last.minutes >= 900) ? last : null;
    const px = official ? close : quote?.px ?? null;
    // The prior close is the exact previous session's close: the NSE archive first, then the
    // Yahoo daily bar for that same date. The pulse feed's own "prev" field is never used —
    // it lags a session (it carried the 1 Dec close against the 3 Dec print on 4 Dec 2026).
    const prev = prevSession(date);
    const previous = m.archives[prev]?.[k] ?? m.daily?.[prev]?.[k];
    return {k,date,px,previous:positive(previous)?previous:null,pct:positive(px)&&positive(previous)?(px/previous-1)*100:null,official,timestamp:official?null:quote?.timestamp??null};
  });
}
export function paperTripwire(wrapped) {
  const l=wrapped?.ledger;
  if (!l || l.schema !== 'tripwire-ledger/1' || !Array.isArray(l.picks) || !Array.isArray(l.days) || !l.outcomes) return null;
  const last = l.days.filter(x=>validDay(x?.asOf)).sort((a,b)=>a.asOf.localeCompare(b.asOf)).at(-1);
  if (!last) return null;
  try {
    const v=buildLedgerView(l,planAutoBook(l));
    const positions=v.lifecycles.filter(x=>x.owner==='engine');
    const open=positions.filter(x=>x.state==='open');
    const closed=positions.filter(x=>x.state==='closed');
    const outcomes=open.map(x=>l.outcomes[x.pickId]);
    const marked=outcomes.filter(o=>validDay(o?.markDay)&&o.markDay<=last.asOf&&number(o.r));
    const marks=[...new Set(marked.map(o=>o.markDay))].sort();
    return {lastDay:last.asOf, open:open.length, closed:closed.length, awaiting:positions.filter(x=>x.state==='awaiting').length,
      picked:positions.filter(x=>x.asOf===last.asOf).length, openSyms:open.map(x=>x.sym),
      openR:open.length&&marked.length===open.length?r2(marked.reduce((n,o)=>n+o.r,0)):null,
      marks, positions, outcomes:l.outcomes};
  } catch { return null; }
}
export function paperRulebook(l) {
  if (!l || l.schema !== 'rulebook-ledger/1' || !validDay(l.as_of) || !Array.isArray(l.picks) || !Array.isArray(l.book_days)) return null;
  const onDate=l.book_days.filter(b=>b?.screen_id==='all'&&b.date===l.as_of);
  const book=onDate.length===1?onDate[0]:null;
  const open=l.picks.filter(p=>p.status==='open').length, closed=l.picks.filter(p=>p.status==='closed').length;
  const tied= book && book.open_n===open && [book.equity,book.realised,book.unrealised].every(number)
    && Math.abs(book.equity-book.realised-book.unrealised)<=0.021;
  const seed=l.config?.capital;
  return {asOf:l.as_of,open,closed, equity:tied&&positive(seed)?r2(seed+book.equity):null,
    gain:tied?book.equity:null, unreal:tied?book.unrealised:null, realised:tied?book.realised:null};
}
export function moneyFlows(feed, expected, official) {
  const converted = [];
  if (Array.isArray(official)) {
    const byDate = new Map();
    for (const row of official) {
      const d = parseDate(typeof row?.date==='string' ? row.date : '');
      const k = /^FII\/FPI$/i.test(row?.category) ? 'fii' : /^DII$/i.test(row?.category) ? 'dii' : null;
      const decimal = x => typeof x==='string' && /^-?[\d,.]+$/.test(x) ? Number(x.replace(/,/g,'')) : x;
      const v=decimal(row?.netValue), buy=decimal(row?.buyValue), sell=decimal(row?.sellValue);
      if (!d || !k || ![v,buy,sell].every(number) || buy<0 || sell<0 || Math.abs(v-(buy-sell))>0.021) continue;
      if (!byDate.has(d)) byDate.set(d,{date:d});
      const target=byDate.get(d);
      if (Object.hasOwn(target,k)) target[k]=null; else target[k]={net:v};
    }
    converted.push(...byDate.values());
  }
  const archived = feed?.schema === 'tripwire-fiidii/1' && /\bNSE\b/.test(feed.source || '') && Array.isArray(feed.rows) ? feed.rows : [];
  const last=[...converted,...archived].filter(x=>validDay(x?.date)&&x.date<=expected&&number(x.fii?.net)&&number(x.dii?.net)).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
  if (!last) return null;
  return last.date===expected ? {date:last.date,fii:last.fii.net,dii:last.dii.net} : {date:last.date,stale:true};
}
export function weeklyBreadth(hp, last) {
  const stamp=hp?.as_of ?? hp?.built_on, b=hp?.breadth;
  if (!validDay(stamp)||stamp>last||![b?.up,b?.down,b?.counted].every(count)||b.counted<=0||b.up+b.down>b.counted) return null;
  return {date:stamp,up:b.up,down:b.down,counted:b.counted};
}

const ChartSymbols = Object.freeze({NIFTY:'^NSEI',BANKNIFTY:'^NSEBANK',VIX:'^INDIAVIX'});
export const chartUrl = k => 'https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(ChartSymbols[k]) + '?range=1mo&interval=1d';
/** Yahoo daily bars -> { 'YYYY-MM-DD': close } keyed by the bar's IST date. Unfinished bars
 *  (null close) and non-session dates are dropped; the caller picks the exact date it needs. */
export function chartCloses(json) {
  const r = json?.chart?.result?.[0];
  const ts = r?.timestamp, cs = r?.indicators?.quote?.[0]?.close;
  if (!Array.isArray(ts) || !Array.isArray(cs)) return {};
  const out = {};
  ts.forEach((t, i) => {
    if (!number(t) || t <= 0 || !positive(cs[i])) return;
    const d = istClock(t * 1000).day;
    if (validDay(d)) out[d] = cs[i];
  });
  return out;
}
/** Fallback prior-close source when the NSE archive cannot be read. One dead symbol never sinks the rest. */
export async function loadIndexDaily(getJSON) {
  if (!getJSON) return {};
  const out = {};
  await Promise.all(Object.keys(INDEX_KEYS).map(async k => {
    try {
      const closes = chartCloses(await getJSON(chartUrl(k)));
      for (const [d, v] of Object.entries(closes)) (out[d] ??= {})[k] = v;
    } catch { /* keep the other symbols */ }
  }));
  return out;
}

export async function loadIndexArchives(getText, now) {
  if (!getText) return {};
  const rows = await Promise.all(reportSessions(now).want.map(async d=>{
    try { return [d,archiveCloses(await getText(archiveUrl(d)),d)]; } catch { return [d,null]; }
  }));
  return Object.fromEntries(rows.filter(([,v])=>v&&Object.keys(v).length));
}

export function previousStockClose(bars,date) {
  if (!validDay(date)||!Array.isArray(bars?.t)||!Array.isArray(bars?.c)) return null;
  const previous=prevSession(date);
  if (bars.rebuilt?.includes(previous)) return null;
  const matches=bars.t.flatMap((t,i)=>number(t)&&t>0&&istClock(t*1000).day===previous&&positive(bars.c[i])?[bars.c[i]]:[]);
  return matches.length===1?matches[0]:null;
}
export function safeStockTick(q,now) {
  if (!positive(q?.px)||!positive(q?.pt)||q.pt*1000>now) return null;
  const x=istClock(q.pt*1000);
  if (!validDay(x.day)||x.mins<555||x.mins>945) return null;
  return {date:x.day,px:q.px,stamp:q.pt};
}
