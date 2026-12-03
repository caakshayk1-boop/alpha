import { cadenceMin } from '../../../../apps/tripwire/news/schedule.js';

export const DAY = 86_400_000;
const bounds = { fresh: DAY, week: 7*DAY };
const CUES: Record<string, [string,string]> = {
  Filing: ['Company filing','Check the original exchange filing for the effective date, amount, and any conditions.'],
  Results: ['Results','Compare the reporting period and scope before comparing sales, profit, or cash flow.'],
  Order: ['Orders','Check whether this is a signed order, the delivery period, and what the headline value includes.'],
  Deal: ['Deals','Look for the deal terms, approvals and expected completion date in the company disclosure.'],
  Policy: ['Policy','Check the official release: proposal versus final decision, scope and start date.'],
  Regulator: ['Policy','Check the regulator’s actual order, who it applies to, and when it takes effect.'],
  Macro: ['Economy','Compare the same release period and check whether the figures were revised.'],
  Rating: ['Ratings','Check the instrument, rating action, and stated reasons in the agency’s release.'],
  Payout: ['Company filing','Check the declared amount, record date, and approvals in the filing.'],
  IPO: ['Company filing','Check the exchange notice or offer document for dates, terms and risks.'],
};
const PROMO=/\b(?:stocks? to (?:buy|sell)|(?:buy|sell) (?:or sell|recommendation)|recommends? (?:\w+ )?stocks?|top (?:\w+ )?picks?|multibagger)\b/i;
const safeText=(v:unknown,n:number)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
export type RawItem=Record<string,unknown>;
export type DeskItem={ id:string; title:string; link:string; source:string; timestamp:number; topic:string; cue:string|null; symbols:string[]; primary:boolean; promo:boolean; related:{link:string;source:string}[] };
export type DeskEvent={ at:number|null; items:RawItem[]; next:number|null; healthy:boolean };
export type DeskCatchup = { at:number; items:RawItem[]; partial:boolean };
function date(v:unknown) { return typeof v==='string' && /(?:Z|[+-]\d{2}:\d{2})$/i.test(v) ? Date.parse(v) : NaN; }
export function newsUrl(v:unknown) {
  if(typeof v!=='string' || v.length>1800) return '';
  try {const u=new URL(v); if(u.protocol!=='https:'||u.username||u.password)return '';u.hash='';for(const k of [...u.searchParams.keys()]) if(/^utm_|^(gclid|fbclid)$/i.test(k))u.searchParams.delete(k);return u.href;}catch{return '';}
}
function raw(r:unknown):r is RawItem {return !!r&&typeof r==='object'&&!Array.isArray(r);}
export function eventSnapshot(input:unknown, now:number):DeskEvent|null {
  if(!raw(input)||input.schema!=='tripwire-news/1'||!Array.isArray(input.events))return null;
  const checked=date(input.lastSuccessfulAt), next=date(input.nextScheduledAt);
  const at=Number.isFinite(checked)&&checked<=now ? checked : null;
  return {at,items:input.events.slice(0,250).filter(raw),next:at!==null&&Number.isFinite(next)&&next>=at?next:null,healthy:input.status==='ok'};
}
export function isEventOverdue(event:DeskEvent,now:number) {
  return !event.healthy||event.at===null||
    (event.next!==null?now>event.next+30*60000:now-event.at>2*3600000);
}
/** Only an explicitly requested check may use this rule. Unknown/future publications are not proof of delay. */
export function isNewsCheckDue(published:DeskEvent|null,now:number) {
  return published?.at!=null && Math.round((now-published.at)/60_000)>2*cadenceMin(now);
}
export function newsCheckSnapshot(input:unknown,now:number):DeskCatchup|null {
  if(!raw(input)||input.ok!==true||input.schema!=='tripwire-news-ondemand/1'||input.onDemand!==true||input.scope!=='market'||
    (input.status!=='ok'&&input.status!=='partial')||!Array.isArray(input.events)||input.events.length>30)return null;
  const at=date(input.refreshedAt);
  if(!Number.isFinite(at)||at>now||now-at>DAY)return null;
  return {at,partial:input.status==='partial',items:input.events.filter((r):r is RawItem=>raw(r)&&
    typeof r.eventClusterId==='string'&&r.eventClusterId.length>0&&r.eventClusterId.length<=100)};
}
function story(r:RawItem,now:number):DeskItem|null {
  const structured=typeof r.eventClusterId==='string', title=safeText(r.headline??r.title,280);
  const link=newsUrl(r.canonicalUrl??r.link), source=safeText(r.sourceTitle??r.source,80);
  const timestamp=date(r.publishedAt??r.published);
  if(!title||!link||!source||!Number.isFinite(timestamp)||timestamp>now)return null;
  const cls=structured&&typeof r.eventType==='string'&&Object.hasOwn(CUES,r.eventType)?CUES[r.eventType]:undefined;
  const symbols=structured&&Array.isArray(r.entities)?[...new Set(r.entities.filter(raw).filter(x=>typeof x.sym==='string'&&/^[A-Z0-9&-]{1,20}$/.test(x.sym)&&typeof x.confidence==='number'&&x.confidence>=0.85).map(x=>String(x.sym)))].slice(0,4):[];
  const related=structured&&Array.isArray(r.sources)?r.sources.filter(raw).flatMap(x=>{const l=newsUrl(x.canonicalUrl),s=safeText(x.sourceTitle,80);return l&&s&&l!==link?[{link:l,source:s}]:[];}).filter((x,i,a)=>i===a.findIndex(y=>x.link===y.link&&x.source===y.source)).slice(0,3):[];
  return {id:structured?String(r.eventClusterId):link,title,source,link,timestamp,topic:cls?.[0]??'Headlines',cue:cls?.[1]??null,symbols,primary:structured&&r.sourceTier==='primary',promo:PROMO.test(title),related};
}
const compact=(x:string)=>x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const sameStory=(a:DeskItem,b:DeskItem)=>a.id===b.id||a.link===b.link||
  (compact(a.title)===compact(b.title)&&Math.abs(a.timestamp-b.timestamp)<2*DAY);
export function buildNewsDesk(wire:unknown, events:DeskEvent|null, now:number) {
  const rows=[...(Array.isArray(wire)?wire.slice(0,80).filter(raw):[]),...(events?.items??[])];
  const all=rows.flatMap(x=>{const item=story(x,now);return item?[item]:[];})
    .sort((a,b)=>b.timestamp-a.timestamp||Number(!!b.cue)-Number(!!a.cue));
  const groups:DeskItem[][]=[];
  for(const item of all){
    const group=groups.find(g=>g.some(x=>sameStory(x,item)));
    if(group)group.push(item);else groups.push([item]);
  }
  return groups.map(g=>{
    const [main,...duplicates]=g.sort((a,b)=>
      Number(b.primary)-Number(a.primary)||Number(!!b.cue)-Number(!!a.cue)||b.timestamp-a.timestamp);
    const known=new Set([main.link]);
    const related=[...main.related,...duplicates.flatMap(x=>[{link:x.link,source:x.source},...x.related])]
      .filter(x=>{if(known.has(x.link))return false;known.add(x.link);return true;}).slice(0,3);
    return {...main,related};
  }).sort((a,b)=>b.timestamp-a.timestamp||a.title.localeCompare(b.title));
}
/** These results cannot alter the scheduled stories, their order, sources or publication stamps. */
export function checkedNewsRows(check:DeskCatchup|null,published:DeskItem[],now:number) {
  if(!check)return [];
  return buildNewsDesk([], {at:check.at,items:check.items,next:null,healthy:!check.partial},now)
    .filter(row=>!row.promo&&now-row.timestamp<=DAY&&row.timestamp<=check.at&&
      !published.some(item=>sameStory(row,item)||item.related.some(link=>link.link===row.link))).slice(0,8);
}
export function newsPeriod(row:DeskItem,now:number) {
  const age=now-row.timestamp;
  return age<=bounds.fresh?'fresh':age<=bounds.week?'week':'older';
}
export function focusStories(rows:DeskItem[],now:number) {
  return rows.filter(x=>!x.promo&&newsPeriod(x,now)==='fresh'&&x.cue!==null)
    .sort((a,b)=>Number(b.primary)-Number(a.primary)||b.timestamp-a.timestamp||a.title.localeCompare(b.title)).slice(0,3);
}
