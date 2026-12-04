import { quoteStamp } from './live.ts';
import { useLiveQuote } from './useLiveQuote.ts';
import { num, pct, longDate, companyHref } from '../lib/format.ts';
import type { PlacedStar } from '../lib/sky.ts';

/** The teaser's price follows the dossier's rule: the Worker's delayed quote for the current session takes
    the headline with its own time, and the published screen price steps down to a dated reference line.
    Without a quote, the screen price keeps the headline with its date. The day move is always the screen's
    dated move; when a quote from a different day is on the card, the move's close is named so the two dates
    can never be mistaken for one another. */
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const istDay = (sec: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(sec * 1000);

export default function SkyTeaser({ star, onClose, onOpen }: { star: PlacedStar; onClose: () => void; onOpen: () => void }) {
  const { quote, afterHours } = useLiveQuote(star.sym);
  const moveDated = quote && star.lastDate && istDay(quote.t) !== star.lastDate;
  return (
    <aside className="sky-teaser" aria-label={`Dossier teaser for ${star.name}`}>
      <button type="button" className="sky-teaser-x" aria-label="Close teaser" onClick={onClose}>×</button>
      <p className="sky-teaser-sym">{star.sym} · {star.sector ?? 'Unclassified'}</p>
      <h2 className="sky-teaser-name">{star.name}</h2>
      <dl className="sky-teaser-grid">
        <div><dt>Price</dt><dd>{quote ? <>₹{num(quote.px, 2)}<small> {afterHours ? 'Delayed last trade' : 'Delayed quote'} · {quoteStamp(quote.t)}</small></> : fin(star.price) ? <>₹{num(star.price, 2)}{star.lastDate ? <small> {longDate(star.lastDate)}{star.stale ? ' · flagged stale' : ''}</small> : ''}</> : 'Not published'}</dd></div>
        {quote && fin(star.price) && <div><dt>Screen price</dt><dd>₹{num(star.price, 2)}{star.lastDate ? <small> {longDate(star.lastDate)}{star.stale ? ' · flagged stale' : ''}</small> : ''}</dd></div>}
        <div><dt>Alpha score</dt><dd>{fin(star.comp) ? num(star.comp, 1) : 'Not published'}</dd></div>
        <div><dt>RSI</dt><dd>{fin(star.rsi) ? num(star.rsi, 1) : 'Not published'}</dd></div>
        <div><dt>Day move</dt><dd>{fin(star.r1d) ? <>{pct(star.r1d, 1)}{moveDated ? <small> at the {longDate(star.lastDate)} close</small> : ''}</> : 'Not published'}</dd></div>
        <div><dt>Score change</dt><dd>{fin(star.dComp) ? `${star.dComp > 0 ? '+' : ''}${num(star.dComp, 1)}` : 'Not published'}</dd></div>
      </dl>
      <p className="sky-teaser-note">Score 0–100: a weighted ranking of the company’s published financial strength — not a forecast. <a href="/about/#screen">What the score means</a></p>
      <a className="sky-teaser-link" href={companyHref(star.sym)} onClick={onOpen}>Open the full dossier</a>
    </aside>
  );
}
