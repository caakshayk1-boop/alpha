import { istClock, isTradingDay, prevSession } from '../../../../apps/tripwire/src/calendar.ts';
import { longDate } from './format.ts';
export type Quote = {px:number; t:number; prev:number|null; pct:number|null};
export function moreRecentScreenPrice(quote:Quote|undefined, published:number|null, publishedDay:string|null|undefined, session:string|undefined, flagged=false) {
  if (!quote || !Number.isFinite(quote.px) || quote.px<=0 || !Number.isFinite(quote.t) || quote.t<=0
    || !session || !/^\d{4}-\d{2}-\d{2}$/.test(session) || !isTradingDay(session)
    || istClock(quote.t*1000).day!==session || !publishedDay || publishedDay>=session) return undefined;
  const reference=!flagged && publishedDay===prevSession(session) && published!=null && Number.isFinite(published) && published>0 ? published:null;
  return {...quote,prev:reference,pct:reference===null?null:(quote.px/reference-1)*100};
}

/** The edition's Day column is comparable only for rows actually measured on its close. */
export function editionDayMove(move:unknown, priceDay:string|null, editionDay:string|null, flagged=false):number|null {
  return !flagged && editionDay!==null && priceDay===editionDay && typeof move==='number' && Number.isFinite(move) ? move : null;
}

/** ONE basis vocabulary for a published screen price (review A5 + the "as of 2 Dec" relabel): every
 *  surface — movers board, Catalogue, dossier — names a screen price through this helper and no other.
 *  A price dated to the edition's own close is the published screen price. A price dated earlier is
 *  what it is: the company's previous close, the close the edition's day move is measured against —
 *  never "earlier", which reads as stale data when the edition itself is current. A flagged price
 *  keeps its flag in its name. */
export function screenPriceBasisWord(close:string|null|undefined, editionDay:string|null|undefined, flagged=false):string {
  if (!close) return 'Screen price';
  if (flagged) return 'Flagged stale screen price';
  return editionDay && close < editionDay ? 'Previous close' : 'Published screen price';
}
export function screenPriceBasis(close:string|null|undefined, editionDay:string|null|undefined, flagged=false):string {
  return close ? `${screenPriceBasisWord(close, editionDay, flagged)} · ${longDate(close)}` : 'Screen price · date not published';
}

/** One figure, one label (review A5): a delayed quote that prints the same price as the published
 *  screen price IS that figure — the session's last trade and the published close are the same print —
 *  so it keeps the published basis on every surface. Only a genuinely different price is a new figure,
 *  and only that figure takes a cell under the Delayed label. Compared at paise precision, the
 *  precision every surface prints. */
export function quoteIsScreenPrice(quote:{px:number}|null|undefined, price:number|null|undefined):boolean {
  return !!quote && price != null && Number.isFinite(price) && Number.isFinite(quote.px)
    && Math.round(quote.px * 100) === Math.round(price * 100);
}

/** Input quotes have already passed the channel's time and session checks.
 * A dated prior trading close is the preferred denominator. If the edition is
 * behind, use only the quote's own previous close, never a multi-day delta. */
export function currentPrice(quote:Quote|undefined, published:number|null, day:string|null|undefined,
  session:string|undefined, flagged=false, closed=false):Quote|undefined {
  if(!quote || !session || !Number.isFinite(quote.px) || quote.px<=0 || !Number.isFinite(quote.t)
    || quote.t<=0 || quote.t>253402300799 || istClock(quote.t*1000).day!==session
    || (day && (day>session || (closed && day===session && !flagged && published!=null && published>0)))) return;
  const ref=moreRecentScreenPrice(quote,published,day,session,flagged)?.prev ?? quote.prev;
  const prev=ref!=null && Number.isFinite(ref) && ref>0 ? ref:null;
  return {...quote,prev,pct:prev===null?null:(quote.px/prev-1)*100};
}
