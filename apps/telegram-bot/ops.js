import {localParts} from './news.js';
import {reportSessions,day,paperTripwire,paperRulebook,moneyFlows} from './scorecard.js';
import {SOURCES,esc} from './commands.js';
const TZ='Asia/Kuala_Lumpur';
export const OPS_UNTIL='2026-12-05';

export function opsSlot(now,until=OPS_UNTIL) {
  const x=localParts(now,TZ);
  const w=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,weekday:'short'}).format(new Date(now));
  if (day(until)&&x.date>= '2026-12-03' && x.date<=until && w!=='Sun' && x.hour===3)
    return {date:x.date,key:x.date+':ops'};
  return null;
}
const paths={
  alpha:'https://alpha.askakshay.com/data/summary.json',
  tw:SOURCES.ledger, rb:SOURCES.rulebook,
  flow:'https://tripwire.askakshay.com/api/fiidii',
};
export async function getOpsInputs(get) {
  const pairs=await Promise.all(Object.entries(paths).map(async ([key,url])=>{
    try {return [key,await get(url)];} catch {return [key,null];}
  }));
  return Object.fromEntries(pairs);
}
export function composeOps(f,now) {
  const expected=reportSessions(now).last;
  const today=localParts(now,TZ).date;
  const tw=paperTripwire(f.tw), rb=paperRulebook(f.rb);
  const ready=[], issues=[];
  const use=(name,stamp,step,valid=true)=>{
    if (stamp===expected && valid) ready.push(name);
    else if (!day(stamp)) issues.push(`${name}: no usable publication. ${step}`);
    else if (stamp>expected) issues.push(`${name}: rejected future date ${stamp}; expected ${expected}. ${step}`);
    else if (stamp===expected) issues.push(`${name}: ${stamp} failed a data check. ${step}`);
    else issues.push(`${name}: ${stamp} instead of ${expected}. ${step}`);
  };
  use('Alpha screen',f.alpha?.as_of,'Check the screen publish job.',Number.isFinite(f.alpha?.count)&&f.alpha.count>0);
  use('Tripwire book',tw?.lastDay,'Check the nightly ledger job.');
  use('Rulebook account',rb?.asOf,'Check the ledger/mark build.',Number.isFinite(rb?.equity));
  const flows=moneyFlows(f.flow,expected);
  use('NSE flows',flows?.date,'Check the official provisional feed and collector; do not fill missing dates.',!flows?.stale);
  return [`<b>Operations check · ${today} 03:00 MYT</b>`,
    `Expected NSE session: ${expected}`,
    ready.length?`Working: ${ready.join(' · ')}.`:'',
    issues.length?'<b>Needs attention</b>':'No action needed.',
    ...issues.map(x=>'• '+esc(x))].filter(Boolean).join('\n');
}
