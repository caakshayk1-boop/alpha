import { istClock, isTradingDay, prevSession } from '../../../../apps/tripwire/src/calendar.ts';
export type Quote = {px:number; t:number; prev:number|null; pct:number|null};
export function moreRecentScreenPrice(quote:Quote|undefined, published:number|null, publishedDay:string|null|undefined, session:string|undefined) {
  if (!quote || !Number.isFinite(quote.px) || quote.px<=0 || !Number.isFinite(quote.t) || quote.t<=0
    || !session || !/^\d{4}-\d{2}-\d{2}$/.test(session) || !isTradingDay(session)
    || istClock(quote.t*1000).day!==session || !publishedDay || publishedDay>=session) return undefined;
  const reference=publishedDay===prevSession(session) && published!=null && Number.isFinite(published) && published>0 ? published:null;
  return {...quote,prev:reference,pct:reference===null?null:(quote.px/reference-1)*100};
}
