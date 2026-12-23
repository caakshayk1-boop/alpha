/** Read-only market context for dated stock lists. No effects on selections, fills or exits. */
export type CloseRow={sym:string; price?:number|null; day?:string|null; move?:number|null};
type Source={sym?:unknown; price?:unknown; last_date?:unknown; r1d?:unknown; stale?:unknown};
type Print={px:number; t:number|null; prev?:number|null; pct?:number|null};
export type MarketState={phase:string; markSession?:string; quotes:Map<string,Print>; checkedAt?:number};
const valid=(v:unknown):v is number=>typeof v==='number' && Number.isFinite(v);
export function closeRow(sym:string,x?:Source,asOf?:string|null):CloseRow {
  const day=typeof x?.last_date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(x.last_date)?x.last_date:null;
  const price=day && valid(x?.price) && x.price>0 ? x.price:null;
  return {sym,day,price,move:price!=null && !x?.stale && day===asOf && valid(x?.r1d)?x.r1d:null};
}
export function priceLine(row:CloseRow,state?:MarketState|null,close=false) {
  const q=state?.quotes.get(row.sym);
  if(!close && state?.markSession && q && valid(q.t) && q.t>0 && valid(q.px) && q.px>0 &&
     (!row.price || !row.day || row.day<state.markSession || (row.day===state.markSession && state.phase!=='closed'))) {
    const move=valid(q.pct)?q.pct:valid(q.prev)&&q.prev>0?(q.px/q.prev-1)*100:null;
    return {sym:row.sym,price:q.px,move,t:q.t,day:state.markSession};
  }
  return {...row,t:null};
}
export const money=(p?:number|null)=>valid(p)&&p>0?'₹'+p.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}):'Unavailable';
export const percent=(p?:number|null)=>valid(p)?(p>0?'+':'')+p.toFixed(2)+'%':'—';
/** 2026-12-23 as people write it. */
export const plainDay=(d:string)=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(d); return m?`${+m[3]} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m[2]-1]} ${m[1]}`:d;};
export const prefix=(phase?:string)=>phase==='closed'?'Last trade':phase==='auction'?'Auction':'Delayed';

// Never attach a move from a different date or an adjusted price to a ledger mark.
export function datedMove(source:CloseRow,mark:number|null,day?:string|null) {
  return day && day===source.day && valid(mark) && mark>0 && valid(source.price)
    && Math.abs(mark-source.price)<0.005 && valid(source.move) ? source.move:null;
}
export function settledBook(rows:{markDay?:string|null; mark?:number|null}[],state?:Pick<MarketState,'phase'|'markSession'>|null) {
  return !!state?.markSession && state.phase==='closed' && rows.length>0 &&
    rows.every(x=>x.markDay===state.markSession && valid(x.mark) && x.mark>0);
}
