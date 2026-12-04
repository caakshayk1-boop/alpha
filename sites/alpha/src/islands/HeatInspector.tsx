import { lazy, Suspense, useEffect, useRef, useState, type MouseEvent } from 'react';
import { companyHref, longDate, num, pct } from '../lib/format.ts';
import type { HeatRow, Movement } from '../lib/heat-map.ts';
import { quoteStamp } from './live.ts';
import '../styles/heat-inspector.css';

const PriceChart = lazy(() => import('./PriceChart.tsx'));
export const INSPECTOR_ID = 'hm-company-inspector';
const sheetQuery = '(max-width: 850px)';

export default function HeatInspector({row, movement, view, asOf, price, quoteAt, checkedAt, outsideFilters, onClose, colourLabel, colourFigure, colourProse}: {
  row: HeatRow;
  movement: Movement | undefined;
  view: 'live' | 'close' | 'week';
  price: number | null;
  quoteAt: number | null;
  checkedAt: number | null;
  asOf: string | null;
  outsideFilters: boolean;
  onClose: () => void;
  /* When the map's colour shows a non-change basis (52-week-high distance or RSI), the figure
     named here is that basis figure, formatted by the map — never re-dressed as a day change. */
  colourLabel?: string | null;
  colourFigure?: string | null;
  colourProse?: string | null;
}) {
  const el = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [showChart,setShowChart] = useState(false);
  const [sym,name,sector,size,cap] = row;
  const at = quoteAt;
  const delayed = view === 'live';
  const weekly = view === 'week';
  const age = delayed && at !== null && checkedAt !== null ? Math.max(0, Math.floor((checkedAt / 1000 - at) / 60)) : null;
  useEffect(() => {
    const dialog = el.current;
    if (!dialog) return;
    const sheet = window.matchMedia(sheetQuery);
    const present = () => {
      const alreadyOpen = dialog.open;
      const prior = document.activeElement;
      if (alreadyOpen && dialog.matches(':modal') === sheet.matches) return;
      if (alreadyOpen) dialog.close();
      if (sheet.matches) dialog.showModal();
      else dialog.show();
      if (!alreadyOpen || (sheet.matches && !dialog.contains(prior))) heading.current?.focus({preventScroll:true});
      else if (prior instanceof HTMLElement) prior.focus({preventScroll:true});
    };
    present();
    sheet.addEventListener('change',present);
    return () => sheet.removeEventListener('change',present);
  }, []);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
    heading.current?.focus({preventScroll:true});
  }, [sym]);

  function backdrop(event: MouseEvent<HTMLDialogElement>) {
    const dialog = event.currentTarget;
    if (event.target !== dialog || !dialog.matches(':modal')) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX >= bounds.right ||
        event.clientY < bounds.top || event.clientY >= bounds.bottom) onClose();
  }
  return <dialog id={INSPECTOR_ID} ref={el} className="panel hm-inspector"
    aria-labelledby="hm-company-heading" onClick={backdrop}
    onCancel={e=>{e.preventDefault();onClose();}}
    onKeyDown={e=>{if(e.key==='Escape' && !e.currentTarget.matches(':modal')){e.preventDefault();onClose();}}}>
    <header className="hm-inspector-head">
      <div>
        <p className="asof">Company inspection · NSE</p>
        <h2 ref={heading} tabIndex={-1} className="t-heading" id="hm-company-heading">{sym}</h2>
        {name!==sym && <p className="t-small">{name}</p>}
      </div>
      <button type="button" className="btn hm-inspector-close" onClick={onClose} aria-label="Close company inspection">
        <span aria-hidden="true">×</span>
      </button>
    </header>
    <div className="hm-inspector-scroll" ref={body}>
      <section className="hm-inspector-quote" aria-label="Heat map price move">
        <p className="asof">{sector}{size!=='unknown' ? ' · '+size+' cap' : ''} · ₹{num(cap)} crore published market value</p>
        {outsideFilters && <p className="asof">Selected company is outside the current map results.</p>}
        <div data-inspector-basis={view}>
          <h3 className="t-small">{delayed?'Current session, delayed':weekly?'Last 5 completed sessions':'Last published close'}</h3>
          <dl className="hm-inspector-values">
            <div><dt>{delayed?'Last quoted price':'Published close price'}</dt>
              <dd data-inspector-price>{price!=null?`₹${num(price,2)}`:'Unavailable'}</dd></div>
            <div><dt>{colourLabel ?? (weekly?'Five-session return':'Change')}</dt>
              <dd data-inspector-move className={!colourLabel && movement ? movement.move>0?'up':movement.move<0?'down':'flat' : undefined}>{colourLabel ? (colourFigure ?? 'Unavailable') : movement?pct(movement.move,2):'Unavailable'}</dd></div>
          </dl>
          {delayed
            ? at!=null
              ? <p className="asof">Alpha delayed NSE quote feed · <time dateTime={new Date(at*1000).toISOString()}>{quoteStamp(at)}</time>{age!==null ? ` · ${age===0?'less than 1 min':`${age} min`} old when checked` : ''}. {movement?'Change from the feed’s previous-close reference; not an exchange-confirmed close.':'Previous-close comparison unavailable.'}</p>
              : <p className="asof">No usable current-session quote for {sym}. An earlier quote or close is not substituted.</p>
            : <p className="asof">Alpha screen snapshot{asOf && <> · <time dateTime={asOf}>{longDate(asOf)}</time></>}.{colourLabel
              ? movement?` The ${colourProse ?? colourLabel} the screen published at that close; the rupee price is the published close.`:` The screen did not publish a ${colourProse ?? colourLabel} for this company at that close.`
              : weekly
              ? movement?' Five-session return from adjusted closes; the rupee price is the published close.':' No matching five-session return for this company.'
              : movement?' Published daily move, not a live quote.':' No matching daily move for this company.'}</p>}
        </div>
      </section>
      <a className="btn hm-inspector-evidence" href={companyHref(sym)}>Open full company evidence <span aria-hidden="true">↗</span></a>
      <details className="hm-inspector-history" onToggle={e=>{if(e.currentTarget.open)setShowChart(true);}}>
        <summary>Price history</summary>
        {showChart&&<Suspense fallback={<p className="asof" role="status">Loading price history…</p>}>
          <PriceChart key={sym} sym={sym} snapshotDay={asOf}/>
        </Suspense>}
      </details>
    </div>
  </dialog>;
}
