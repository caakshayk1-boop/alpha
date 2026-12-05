// Alerts between the briefs: Tripwire ledger events, Alpha gate flips, and your watchlist. Pure functions (node --test runs them).
// A snapshot is compared with the feed; with no snapshot yet the first run only records a baseline and says nothing.
import { esc } from './commands.js';
import { localParts } from './news.js';
import { TZ } from './briefs.js';
import {day,previousStockClose,reportSessions,safeStockTick} from './scorecard.js';
import {marketActiveNow,prevSession} from '../tripwire/src/calendar.ts';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const n = (v, d = 2) => (isNum(v) ? v.toLocaleString('en-IN', { maximumFractionDigits: d }) : 'n/a');
const sgn = (p) => (isNum(p) ? `${p >= 0 ? '+' : ''}${p.toFixed(2)}%` : 'n/a');

export const MAX_ALERT_MSGS_PER_HOUR = 6;
export const MOVE_PCT = 3;
export const RSI_HI = 70;
export const RSI_LO = 30;

const minutes = (nowMs) => { const p = localParts(nowMs, TZ); return p.hour * 60 + p.minute; };
/** 23:00 to 07:30 Malaysia time: alerts wait for the morning. */
export const isQuiet = (nowMs) => { const m = minutes(nowMs); return m >= 23 * 60 || m < 7 * 60 + 30; };
/** Indian cash market: 09:15-15:30 IST is 11:45-18:00 Malaysia time, Mon-Fri — and from 7 Dec 2026 the closing auction
 *  keeps the market active to 15:40 IST (18:10 MYT). Price alerts run while the market is active, auction included. */
export const isMarketHours = (nowMs) => marketActiveNow(nowMs);

/** Tripwire ledger -> a small comparable snapshot. */
export function ledgerSnap(ledger) {
  const l = ledger && ledger.ledger;
  if (!l || !Array.isArray(l.picks)) return null;
  const out = {};
  for (const [id, o] of Object.entries(l.outcomes || {})) out[id] = [o && o.status, o && o.t1Hit ? 1 : 0];
  const through = (l.days || []).filter(x=>day(x?.asOf)).map(x=>x.asOf).sort().at(-1) ?? null;
  return {version:2,through,updated:Date.parse(l.updated || '') || null,ids:[...new Set(l.picks.map(p=>p.id).filter(Boolean))],out};
}

export function ledgerAlerts(prev, ledger, now) {
  const snap=ledgerSnap(ledger);
  if (!snap || !snap.through || !snap.updated || (Number.isFinite(now) && (snap.updated>now || snap.through>reportSessions(now).last || snap.through<prevSession(reportSessions(now).last))))
    return {lines:[],snap:null};
  if (!prev || prev.version!==2) return {lines:[],snap};
  if ((prev.through && snap.through<prev.through)||snap.updated<=prev.updated) return {lines:[],snap:null};
  const l = ledger.ledger;
  const byId = new Map(l.picks.map((p) => [p.id, p]));
  const known = new Set(prev.ids);
  const lines = [];
  const emitted=new Set();
  const fresh = l.picks.filter(p=>p?.asOf===snap.through&&!known.has(p.id)&&!emitted.has(p.id)&&emitted.add(p.id));
  if (fresh.length && fresh.length <= 4) for (const p of fresh) lines.push(`Tripwire new engine observation: <b>${esc(p.sym)}</b> (${esc(p.engine)} rank ${n(p.rank, 0)}, score ${n(p.score, 0)})`);
  else if (fresh.length) {
    const by = {};
    for (const p of fresh) by[p.engine] = (by[p.engine] || 0) + 1;
    const top = fresh.filter((p) => p.rank === 1).map((p) => esc(p.sym)).slice(0, 3);
    lines.push(`Tripwire ${fresh.length} new engine observations (${Object.entries(by).map(([k, v]) => `${esc(k)} ${v}`).join(', ')})${top.length ? `; rank 1: ${top.join(', ')}` : ''}`);
  }
  for (const [id, o] of Object.entries(l.outcomes || {})) {
    const pv = prev.out[id];
    if (!pv || !o) continue;
    const p = byId.get(id);
    const name = p ? `<b>${esc(p.sym)}</b> (${esc(p.engine)}, picked ${esc(p.asOf)})` : esc(id);
    if (o.status === 'closed' && pv[0] !== 'closed') lines.push(`Tripwire observation closed: ${name} · ${esc(o.reason || 'n/a')} · ${sgn(o.pct)} · ${n(o.r, 1)} R`);
    else if (o.status === 'open' && o.t1Hit && !pv[1]) lines.push(`Tripwire observation target 1 hit: ${name} · ${sgn(o.pct)} since entry ${n(o.entry)} · ${n(o.r, 1)} R${p && isNum(p.stop) ? ` · stop ${n(p.stop)}` : ''}`);
  }
  return { lines, snap };
}

export function gateSnap(signals,now) {
  const g=signals?.gate, expected=reportSessions(now).last;
  if (typeof g?.on!=='boolean'||!day(g.date)||g.date!==expected||signals.data_through!==expected||!Array.isArray(signals.signals)) return null;
  return {date:g.date,on:g.on,syms:[...new Set(signals.signals.map(x=>String(x?.sym||x?.symbol||x?.s||'').toUpperCase()).filter(Boolean))]};
}
export function gateAlerts(prev, signals, now=Date.now()) {
  const snap=gateSnap(signals,now);
  if (!snap) return {lines:[],snap:null};
  if (!day(prev?.date)) return {lines:[],snap};
  if (snap.date<=prev.date) return {lines:[],snap:null};
  const lines = [];
  const word = (v) => (v === true ? 'ON' : v === false ? 'OFF' : 'n/a');
  if (prev.on !== snap.on) lines.push(`Alpha gate flipped ${word(prev.on)} → ${word(snap.on)} (${snap.date})`);
  const added = snap.syms.filter((x) => !prev.syms.includes(x));
  const gone = prev.syms.filter((x) => !snap.syms.includes(x));
  if (added.length) lines.push(`Alpha new signal: ${added.map(esc).join(', ')}`);
  if (gone.length) lines.push(`Alpha signal no longer open: ${gone.map(esc).join(', ')}`);
  if (lines.length && signals.alertable !== true) lines.push('<i>The hub says its own alerts are off, so treat this as research, not a trade call.</i>');
  return { lines, snap };
}

/** Watchlist: price move, RSI crossing, new stories. State in/out is plain data so the Worker can store it. */
export function watchAlerts({ watch, tick, bars, rsi, events, sentNews = [], capacity = 8, alerted = {}, wrsi = {}, nowMs, market }) {
  const lines = [];
  const nextAlerted = { ...alerted };
  const nextRsi = { ...wrsi };
  const {today:session,last:finished}=reportSessions(nowMs);
  const newsSeen=new Set(sentNews);
  const newsIds = [];
  for (const w of watch) {
    const sym = w.sym;
    const q=safeStockTick(tick?.quotes?.[sym],nowMs);
    const reference=q && q.date===session && nowMs-q.stamp*1000<=25*60000 ? previousStockClose(bars?.bars?.[sym],session) : null;
    if (market && q && reference!==null && lines.length<capacity) {
      const p=(q.px/reference-1)*100, key=`mv:${sym}:${session}:${p>0?'u':'d'}`;
      if (Math.abs(p)>=MOVE_PCT&&!nextAlerted[key]) { lines.push(`Watch: <b>${esc(sym)}</b> ${sgn(p)} vs dated prior close (${n(q.px)}, delayed)`);nextAlerted[key]=nowMs; }
    }
    const v=rsi?.rows?.[sym]?.[0], was=nextRsi[sym], date=rsi?.as_of;
    if (market&&date===finished&&isNum(v)&&v>=0&&v<=100&&(!was?.day||was.day<date)) {
      const key=`rsi:${sym}:${date}`;
      const crossing=typeof was?.value==='number'&&was.day===prevSession(date) ?
        (was.value<RSI_HI&&v>=RSI_HI?'above '+RSI_HI:was.value>RSI_LO&&v<=RSI_LO?'below '+RSI_LO:null):null;
      if (crossing&&!nextAlerted[key]&&lines.length>=capacity) continue;
      if (crossing&&!nextAlerted[key]) {lines.push(`Watch: <b>${esc(sym)}</b> daily RSI 14 crossed ${crossing} (${n(v,1)}, ${date})`);nextAlerted[key]=nowMs;}
      nextRsi[sym]={day:date,value:v};
    }
  }
  const bySym=new Map(watch.map(w=>[w.sym,w]));
  for (const e of Array.isArray(events)?events:[]) {
    if (lines.length>=capacity||newsIds.length>=5) break;
    if (typeof e?.eventClusterId!=='string'||!e.eventClusterId||typeof e.headline!=='string'||!Array.isArray(e.entities)) continue;
    const key=`ev:${e.eventClusterId}`, published=Date.parse(e.publishedAt);
    if (nextAlerted[key]||newsSeen.has(e.eventClusterId)||!Number.isFinite(published)||published>nowMs||published<nowMs-7*864e5) continue;
    const hit=e.entities.map(x=>bySym.get(String(x?.sym||'').toUpperCase())).find(w=>w&&published>=w.since);
    if (!hit) continue;
    nextAlerted[key]=nowMs;newsIds.push(e.eventClusterId);
    lines.push(`Watch news on <b>${esc(hit.sym)}</b>: ${esc(e.headline.slice(0,220))} <i>(${esc((e.sourceTitle||'source n/a').slice(0,80))})</i>`);
  }
  for (const k of Object.keys(nextAlerted)) if (nextAlerted[k] < nowMs - 14 * 864e5) delete nextAlerted[k];
  return { lines, alerted: nextAlerted, wrsi: nextRsi, newsIds };
}

/** One message per check, so five alerts in one tick are one ping. */
export function alertMessage(lines, nowMs) {
  const when = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(nowMs)).replace(',', '');
  const shown = lines.slice(0, 8);
  const more = lines.length > shown.length ? [`+${lines.length - shown.length} more`] : [];
  return `<b>Alerts (${lines.length}) · ${esc(when)} MYT</b>\n${[...shown, ...more].map((x) => (x.startsWith('<i>') || x.startsWith('+') ? x : `• ${x}`)).join('\n')}\n<i>Paper research, educational, not advice.</i>`;
}
