import { settledBook } from '@askakshay/ui/components/price-list.ts';
import { markTotal, type Position } from '../lib/portfolio.ts';
import { clearPriceGlow, glowPrice, PAPER_QUOTE_REFRESH_MS, quoteChannel, quoteStamp, siteQuotes } from '@askakshay/ui/nse-quotes';
import { paperQuoteFor, tone } from '@askakshay/ui/components/paper-pnl.mjs';
import { px } from '../lib/fmt.ts';
import { mountNseCheck, SHOWN_EVENT } from '@askakshay/ui/nse-live';

/* Quote context is separate from every ledger number and never touches table sort.
   Navigation-aware (Wave 4): each page the router lands on gets its own subscription for its own rows, and
   the previous page's subscription is torn down first — on astro:before-swap and again at the next init —
   so channels never accumulate across a session of soft navigations. */
let unsubscribe: (() => void) | null = null;

function teardown() {
  unsubscribe?.();
  unsubscribe = null;
}

function init() {
  teardown();
  const rows = [...document.querySelectorAll<HTMLElement>('[data-book-quote]')].flatMap((el) => {
    const out = el.querySelector<HTMLElement>('[data-delayed-price]'), price = out?.querySelector<HTMLElement>('[data-quote-figure]'),
      stamp = out?.querySelector<HTMLElement>('[data-quote-at]');
    const { bookQuote: sym, bookEntry: entryDay, bookMark: markDay } = el.dataset;
    let input:Position & {entry?:number}={};
    try{input=JSON.parse(el.dataset.liveInput??'{}');}catch{/* retain dated marks */}
    return out && price && stamp && sym ? [{ el,input,sym, entryDay, markDay, out, price, stamp, previous: null as number|null, key: '' }] : [];
  });
  if (!rows.length) return;
  const symbols = rows.map((row) => row.sym);
  // NSE's own delayed prices beside the table: a match count against the prices shown here (nse-live.mjs). Never feeds a figure.
  const stopNse = mountNseCheck(symbols);
  const stopQuotes = quoteChannel(() => siteQuotes('tripwire', symbols), PAPER_QUOTE_REFRESH_MS, { closePreview: true, stream: () => symbols })((state: {
    markSession: string; phase: string; quotes: Map<string, {px: number; t: number; pct: number | null}>;
  }) => {
    const values:Position[]=[];
    for (const row of rows) {
      const q = paperQuoteFor(state, row, Date.now());
      const key = q ? state.markSession + ':' + state.phase : '';
      row.out.hidden = !q;
      values.push({...row.input,price:q?.px,t:q?.t});
      if (q) {
        if(row.el.firstElementChild!==row.out) row.el.prepend(row.out);
        row.price.textContent = px(q.px);
        row.price.dataset.posLastMove = q.pct == null ? 'unknown' : tone(q.pct);
        row.stamp.textContent = (state.phase === 'closed' ? 'Last trade, unofficial · ' : 'Delayed, unofficial · ') + quoteStamp(q.t)
          + (q.pct==null?'':' · '+(q.pct>0?'+':'')+q.pct.toFixed(2)+'% day')
          + (row.input.entry && row.input.entry>0?' · '+((q.px/row.input.entry-1)*100).toFixed(2)+'% since entry':'');
        if (row.key === key) glowPrice(row.price, row.previous, q.px); else clearPriceGlow(row.price);
      } else clearPriceGlow(row.price);
      row.key = key;
      row.previous = q?.px ?? null;
    }
    document.dispatchEvent(new CustomEvent(SHOWN_EVENT, { detail: { source: 'book', quotes: new Map(rows.flatMap((row) => { const q = paperQuoteFor(state, row, Date.now()); return q ? [[row.sym, q]] : []; })) } }));
    const total=markTotal(values);
    const label=document.querySelector('[data-current-value]'),note=document.querySelector('[data-current-detail]');
    const signed=(n:number)=>(n>0?'+':n<0?'−':'')+'₹'+px(Math.abs(n));
    if(settledBook(rows.map(r=>({mark:r.input.mark,markDay:r.markDay})),state)) {
      const net=values.every(v=>v.net!=null && Number.isFinite(v.net))?values.reduce((n,v)=>n+Math.round(v.net!*100),0)/100:null;
      if(label)label.textContent=net==null?'Market closed · latest marks':'Open P&L at close · '+signed(net);
      if(note)note.textContent=rows.length+'/'+rows.length+' positions · '+state.markSession+' close · prices resume next session';
      return;
    }
    if(label)label.textContent=total.net!=null?'Estimated open P&L · '+signed(total.net):total.delta!=null?'Move since recorded marks · '+signed(total.delta):'Current estimate unavailable';
    if(note)note.textContent=total.covered+'/'+total.count+' comparable positions · '+(total.delta==null?'Showing recorded marks until all positions are priced.'
      :(total.net!=null?signed(total.delta)+' since recorded marks · ':'')+'Charges held at close · Yahoo Finance · delayed · oldest '+quoteStamp(total.oldest));
  });
  unsubscribe = () => { stopNse(); stopQuotes?.(); };
}
init();
document.addEventListener('astro:page-load', init);
document.addEventListener('astro:before-swap', teardown);
