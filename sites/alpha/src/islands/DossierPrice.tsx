import { useEffect, useRef } from 'react';
import { clearPriceGlow, glowPrice } from '@askakshay/ui/nse-quotes';
import { quoteStamp } from './live.ts';
import { useLiveQuote } from './useLiveQuote.ts';
import { quoteIsScreenPrice } from '../lib/screener-price.ts';
import { num, pct, dir, longDate } from '../lib/format.ts';
import { moveContext, type SectorMove } from '../lib/move-context.ts';

/** The dossier's headline price. The slot is server-rendered with the published screen price, so the page
    never waits on the quote feed; when the Worker's delayed quote for this session arrives it takes the
    headline, labelled with its own time, and the screen price steps down to a dated reference line. When no
    quote comes — feed down, symbol not carried, session not quotable — the screen price keeps the headline
    with its date and basis, exactly as before. A quote that prints the screen price itself is the same
    figure (the session's last trade IS the published close), so it never re-labels the headline: one
    figure, one label, on every page (review A5). No price is ever shown without the basis that dates it. */
export default function DossierPrice({ sym, price, closeDay, basisLabel, atHigh, closeMove, atrPct = null, sectorMove = null }: {
  sym: string;
  price: number | null;
  closeDay: string | null;
  basisLabel: string;
  atHigh: boolean;
  closeMove: number | null;
  atrPct?: number | null;
  sectorMove?: SectorMove | null;
}) {
  const { quote: rawQuote, afterHours } = useLiveQuote(sym);
  const quote = quoteIsScreenPrice(rawQuote, price) ? null : rawQuote;
  const priceRef = useRef<HTMLSpanElement>(null);
  const lastQuote = useRef<{ px: number; t: number } | null>(null);
  useEffect(() => {
    const el = priceRef.current, prior = lastQuote.current;
    if (el) {
      if (quote && prior && quote.t > prior.t && quoteStamp(quote.t).split(',')[0] === quoteStamp(prior.t).split(',')[0]) glowPrice(el, prior.px, quote.px);
      else if (!quote || !prior) clearPriceGlow(el);
    }
    lastQuote.current = quote ? { px: quote.px, t: quote.t } : null;
  }, [quote]);

  const screenKnown = price !== null && price > 0;
  const shown = quote ? quote.px : screenKnown ? price : null;
  const move = quote ? quote.pct : closeMove;
  /* The move in context: against its own usual daily range, and its sector's median at the same close. */
  const why = moveContext(move, atrPct, sectorMove, !!quote);
  return (
    <>
      <div className="dossier-price">
        <span className={`t-figure${shown !== null ? '' : ' is-empty'}`} ref={priceRef} data-price-pulse data-price-basis={quote ? (afterHours ? 'last-trade' : 'published') : 'published'}>
          {shown !== null ? `₹${num(shown, 2)}` : 'No price published'}
        </span>
        {move !== null && move !== undefined && (
          <span className={`num ${dir(move)}`}>{move > 0 ? '▲ ' : move < 0 ? '▼ ' : ''}{pct(move, 1)}</span>
        )}
      </div>
      {why.length > 0 && <p className="dossier-why">{why.join(' · ')}</p>}
      <p className="asof">
        {quote ? (
          <>
            {afterHours ? 'Delayed last trade' : 'Delayed quote'} · {quoteStamp(quote.t)}.
            {screenKnown && closeDay ? <> Screen price · {longDate(closeDay)}: ₹{num(price, 2)}{atHigh ? ', at its 52-week high' : ''}.</> : null}
          </>
        ) : closeDay ? (
          <>{basisLabel} · {longDate(closeDay)}{atHigh ? ', at its 52-week high' : ''}.</>
        ) : (
          'No dated screen price.'
        )}
      </p>
    </>
  );
}
