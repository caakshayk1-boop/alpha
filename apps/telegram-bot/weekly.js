// Saturday review: the same selected Tripwire book and consolidated Rulebook as the close scorecard.
import { esc } from './commands.js';
import { localParts } from './news.js';
import { TZ, LINKS, digestFeeds } from './briefs.js';
import { number, day } from './scorecard.js';

const n = (v,d=2) => number(v) ? v.toLocaleString('en-IN',{maximumFractionDigits:d}) : 'n/a';
const minus = (date,k) => new Date(Date.parse(date+'T00:00:00Z')-k*864e5).toISOString().slice(0,10);
export function composeWeekly(f, now) {
  const today=localParts(now,TZ).date, from=minus(today,7);
  const {tw,lf,hub}=digestFeeds(f,now);
  const out=[`<b>Weekly review · ${today} MYT</b>`,`<i>Window: ${from} to ${today}. Paper books only.</i>`,'','<b>Tripwire selected paper book</b>'];
  if (tw) {
    const inWindow = d => day(d) && d >= from && d <= tw.lastDay;
    const closed=tw.positions.filter(p=>p.state==='closed'&&inWindow(p.exitDay));
    const chosen=tw.positions.filter(p=>inWindow(p.asOf)).length;
    const rr=closed.map(p=>p.r).filter(number);
    out.push(`Through ${tw.lastDay}: ${chosen} selected in this window · ${tw.open} open · ${tw.awaiting} awaiting.`);
    out.push(`${closed.length} closed in this window${closed.length && closed.length===rr.length ? `: ${rr.filter(x=>x>0).length} winners · ${n(rr.reduce((a,b)=>a+b,0))}R net` : ''}.`);
  } else out.push('n/a (selected ledger unavailable)');
  out.push('','<b>Rulebook paper account</b>');
  if (lf) {
    const earlier=(f.rulebook.book_days||[]).filter(b=>b?.screen_id==='all'&&day(b.date)&&b.date<=from&&number(b.equity)).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
    const diff=number(lf.gain)&&earlier&&earlier.date!==lf.asOf ? lf.gain-earlier.equity:null;
    out.push(`${lf.asOf}: ${lf.open} open · ${lf.closed} closed · equity ₹${n(lf.equity)} · total P&L ₹${n(lf.gain)}${number(diff)?` (change ₹${n(diff)} since ${earlier.date})`:' (no earlier day to compare)'}.`);
  } else out.push('n/a (consolidated ledger unavailable)');
  out.push('','<b>Alpha Swing Registry</b>');
  if (hub?.fresh) {
    const hist=(Array.isArray(f.signals.gate_history)?f.signals.gate_history:[]).filter(x=>day(x?.d)&&x.d<=hub.gateDay).slice(-5);
    out.push(`Gate ${hub.gateOn?'ON':'OFF'} · ${hub.gateDay}${hist.length?` · ON on ${hist.filter(x=>x.on===true).length} of the last ${hist.length} published sessions`:''}.`);
    if (Number.isInteger(hub.record.closed)&&hub.record.closed>=0) out.push(hub.record.closed?`Record: ${hub.record.closed} closed, ${n(hub.record.wins,0)} wins, ${n(hub.record.total_r)}R net.`:'No closed positions yet.');
  } else out.push(`n/a (no current record${hub?.dataThrough?', data through '+esc(hub.dataThrough):''}).`);
  out.push('','<i>Educational, not advice.</i>');
  return {text:out.join('\n'),buttons:LINKS};
}
