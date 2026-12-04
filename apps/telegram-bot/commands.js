// Pure command logic for the Telegram bot. No Cloudflare imports, so node --test can run it.
// deps = { getJSON(url) -> parsed JSON or throws, notes: { add(text), list(), del(n) } }
// Rule: a missing value is shown as "n/a", never as zero and never guessed.

import {loadIndexArchives,loadIndexDaily,marketState,marketRows,paperRulebook,paperTripwire,reportSessions} from './scorecard.js';

export const SOURCES = {
  pulse: 'https://tripwire.askakshay.com/api/pulse',
  ledger: 'https://tripwire.askakshay.com/api/ledger',
  // The hub host is alpha.askakshay.com. alphavision.askakshay.com does not resolve (docs/PLATFORM.md, 19 Nov 2026).
  signals: 'https://alpha.askakshay.com/signals.json',
  hubPulse: 'https://alpha.askakshay.com/data/pulse.json',
  // pulse.json carries only built_on (the build date); summary.json is written by the same
  // Alpha build and carries the screen's true data date as as_of. briefs.js stamps the pulse
  // with it when the built_on values match.
  hubSummary: 'https://alpha.askakshay.com/data/summary.json',
  company: (sym) => `https://alpha.askakshay.com/c/${encodeURIComponent(sym)}.json`,
  rulebook: 'https://raw.githubusercontent.com/caakshayk1-boop/alpha/main/apps/lockedfree/ledger/ledger.json',
};

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const num = (v, d = 2) => (typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('en-IN', { maximumFractionDigits: d }) : 'n/a');
export const SYMBOL = /^[A-Z0-9][A-Z0-9&.\-]{0,24}$/;

export const HELP = [
  '<b>Commands</b>',
  '/pulse  Nifty, Bank Nifty, VIX (Tripwire)',
  '/signals  Alphavision gate and open signals',
  '/tripwire  Tripwire paper ledger, last day',
  '/rulebook  lockedfree screens and book',
  '/stock SYMBOL  full brief: price, trend, RSI, Tripwire picks, news, e.g. /stock INFY',
  '/news  top 10 new stories now (no repeats)',
  '/morning  /open  /close  /weekly  the briefs, on demand',
  '/watch SYMBOL ...  alert me on big moves, RSI 70/30 and news (also /unwatch, /watchlist)',
  '/remind 18:00 text  one-time reminder, Malaysia time (also /reminders, /unremind N)',
  '/digest  pulse + signals + tripwire + rulebook',
  '/note TEXT  save a note',
  '/notes  list notes',
  '/del N  delete note N',
].join('\n');

export async function pulse(deps) {
  const now=deps.now ? deps.now() : Date.now();
  const [d, archives, daily]=await Promise.all([deps.getJSON(SOURCES.pulse).catch(()=>null),loadIndexArchives(deps.getText,now),loadIndexDaily(deps.getJSON)]);
  const hour=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(now));
  const session=reportSessions(now);
  const results=marketRows(marketState(d,archives,now,daily),session.active&&hour>='09:15'&&hour<'16:00'?'open':'close');
  const labels={NIFTY:'Nifty',BANKNIFTY:'Bank Nifty',VIX:'India VIX'};
  if (!results.some(r=>r.px!==null)) return '<b>Market pulse</b>\nPrice source unavailable for '+results[0].date+'.';
  return '<b>Market pulse · '+results[0].date+' IST</b>\n'+results.map(r=>r.px===null?`${labels[r.k]}: unavailable`:`${labels[r.k]}: ${num(r.px)} · ${r.pct==null?'prior close unavailable':(r.pct>=0?'+':'')+r.pct.toFixed(2)+'%'} · ${r.official?'NSE published close':'delayed print'}`).join('\n');
}

export async function signals(deps) {
  const d=await deps.getJSON(SOURCES.signals);
  const now=deps.now ? deps.now() : Date.now(), expected=reportSessions(now).last;
  const g=d?.gate || {}, r=d?.record || {};
  const level=g.on===true?'ON':g.on===false?'OFF':'unavailable';
  const dated=`Gate: ${level} · ${esc(g.date || 'date unavailable')}`;
  if (g.date!==expected||d?.data_through!==expected||!Array.isArray(d.signals)||typeof g.on!=='boolean') return '<b>Alpha Swing Registry</b>\n'+dated+' (not current)\nNo current signal or record data.';
  const names=d.signals.slice(0,5).map(s=>esc(s?.sym||s?.symbol||s?.s||'?'));
  return ['<b>Alpha Swing Registry</b>',dated,names.length?`Open signals (${d.signals.length}): ${names.join(', ')}`:'Open signals: none',
    Number.isInteger(r.closed)&&r.closed>=0 ? r.closed===0?'Record: no closed positions yet.':`Record: ${num(r.closed,0)} closed, ${num(r.wins,0)} wins, ${num(r.total_r)} R net.`:'Record unavailable.',
    '<i>Educational research, not advice.</i>'].join('\n');
}

export async function tripwire(deps) {
  const d=await deps.getJSON(SOURCES.ledger), b=paperTripwire(d);
  if (!b) return '<b>Tripwire selected paper book</b>\nNo usable ledger is published yet.';
  return `<b>Tripwire selected paper book · ${b.lastDay}</b>\n${b.open} open · ${b.awaiting} awaiting · ${b.closed} closed${b.openR===null?'':` · open ${num(b.openR)}R net (${b.marks.join(' to ')})`}.`;
}

export async function rulebook(deps) {
  let d;
  try { d=await deps.getJSON(SOURCES.rulebook); } catch { return '<b>Rulebook paper account</b>\nLedger not published yet.'; }
  const b=paperRulebook(d);
  if (!b) return '<b>Rulebook paper account</b>\nUsable ledger not published yet.';
  const amounts=b.equity===null?'Equity not verified.':`Equity ₹${num(b.equity)} · Total P&L ₹${num(b.gain)} · Open P&L ₹${num(b.unreal)}.`;
  return `<b>Rulebook paper account · ${b.asOf}</b>\n${b.open} open · ${b.closed} closed.\n${amounts}\n<i>Simulated, not advice.</i>`;
}

export async function stock(deps, arg) {
  const sym = String(arg || '').trim().toUpperCase();
  if (!SYMBOL.test(sym)) return 'Usage: /stock SYMBOL (letters and digits, e.g. /stock TCS)';
  let d;
  try { d = await deps.getJSON(SOURCES.company(sym)); } catch { return `No data for ${esc(sym)}.`; }
  const r = d.row || {};
  return `<b>${esc(r.name || sym)}</b> (${esc(sym)})\n${esc(r.sector || 'n/a')} · ${esc(r.tier || 'n/a')}\nPrice ${num(r.price)} (${esc(r.fy || 'n/a')} fundamentals)\nROCE ${num(r.roce, 1)}% · ROE ${num(r.roe, 1)}% · D/E ${num(r.de)} · Rev CAGR ${num(r.rev_cagr, 1)}%\n<i>Source: Alphavision. Not advice.</i>`;
}

export async function digest(deps) {
  const parts = [];
  for (const f of [pulse, signals, tripwire, rulebook]) {
    try { parts.push(await f(deps)); } catch { parts.push(`<i>${f.name}: source unavailable</i>`); }
  }
  return parts.join('\n\n');
}

export async function notes(deps, cmd, arg) {
  if (cmd === 'note') {
    const t = String(arg || '').trim();
    if (!t) return 'Usage: /note TEXT';
    if (t.length > 500) return 'Note too long (500 characters max).';
    const n = await deps.notes.add(t);
    return `Saved as note ${n}.`;
  }
  if (cmd === 'del') {
    const n = Number(String(arg || '').trim());
    if (!Number.isInteger(n) || n < 1) return 'Usage: /del N';
    return (await deps.notes.del(n)) ? `Deleted note ${n}.` : `No note ${n}.`;
  }
  const list = await deps.notes.list();
  return list.length ? '<b>Notes</b>\n' + list.map((x, i) => `${i + 1}. ${esc(x.text)} <i>(${esc(x.at.slice(0, 10))})</i>`).join('\n') : 'No notes yet.';
}

/** Parse "/cmd@bot arg" and run it. Returns the HTML reply, or null for non-commands. */
export async function handle(text, deps) {
  const m = /^\/([a-z]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i.exec(String(text || '').trim());
  if (!m) return null;
  const cmd = m[1].toLowerCase();
  const arg = m[2] || '';
  try {
    switch (cmd) {
      case 'start': case 'help': return HELP;
      case 'pulse': return await pulse(deps);
      case 'signals': return await signals(deps);
      case 'tripwire': return await tripwire(deps);
      case 'rulebook': case 'lockedfree': return await rulebook(deps);
      case 'stock': return deps.stockBrief ? await deps.stockBrief(deps, arg) : await stock(deps, arg);
      case 'digest': return await digest(deps);
      case 'note': case 'notes': case 'del': return await notes(deps, cmd, arg);
      default: return 'Unknown command. Send /help.';
    }
  } catch {
    return 'That source is unavailable right now. Try again shortly.';
  }
}
