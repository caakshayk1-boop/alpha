/* Smart P&L summary card (24 Dec 2026, owner: "summary of P&L, smart version, in Radar and Alpha"). Shows each paper book's
   pnl-brief/1 (published by the book itself at /data/pnl.json, from the same view its own pages render): the total, what changed
   at the latest close, a short plain read, how far it sits from its best, the hit rate and the closes that helped and hurt most.
   Compact by design: the full view lives on each book's own page. A book whose figures did not tie to its ledger says so. */
import './pnl-brief.css';
import { money, tone, rupeesShort, rText, shortDate, sparkPath } from './pnl-smart.mjs';

export interface Brief {
  schema: 'pnl-brief/1'; site: string; name: string; href: string | null; asOf: string; total: number | null; share: number | null; capital: number | null; r: number | null;
  open: { n: number; value: number | null }; booked: { n: number; value: number | null };
  day: { value: number; label: string } | null; fromPeak: { value: number; peak: number; peakDate: string } | null;
  drawdown: { value: number; unit: string; from: string; to: string; basis: string } | null; hit: { text: string; note: string } | null;
  up: { sym: string; value: number; group: string | null } | null; down: { sym: string; value: number; group: string | null } | null;
  read: string; reconciles: boolean; mismatch: string | null; curve: [string, number][]; curveUnit: string | null; curveKind: string | null;
}

const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;
const short = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${rupeesShort(v)}`;

export function BookBrief({ b, link = true, linkLabel }: { b: Brief; link?: boolean; linkLabel?: string }) {
  const spark = b.curve.length > 1 ? sparkPath(b.curve, 28) : null;
  const dd = b.drawdown && (b.drawdown.unit === 'R' ? rText(b.drawdown.value) : money(b.drawdown.value));
  return (
    <article className="pb-book" data-ok={b.reconciles ? 'yes' : 'no'} aria-label={`${b.name} paper P&L`}>
      <header className="pb-top">
        <span className="pb-name">{b.name}<small>Paper · close of {shortDate(b.asOf)}</small></span>
        <span className="pb-tick" data-ok={b.reconciles ? 'yes' : 'no'}>{b.reconciles ? 'Ties to its ledger' : 'Does not tie'}</span>
      </header>
      <div className="pb-hero">
        <b className="pb-total" data-tone={tone(b.total)}>{b.total == null ? 'Withheld' : money(b.total)}</b>
        <span className="pb-alt">{[b.share != null ? `${pct(b.share)} of ${rupeesShort(b.capital)}` : null, b.r != null ? rText(b.r) : null].filter(Boolean).join(' · ')}{b.day && <> · <span data-tone={tone(b.day.value)}>{short(b.day.value)}</span> {b.curveKind === 'total' ? 'since previous close' : 'booked at the close'}</>}</span>
        {spark && <svg className="pb-spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          {spark.zero != null && <line x1="0" x2="100" y1={spark.zero} y2={spark.zero} className="pb-zero" />}
          <path d={spark.d} className="pb-line" data-tone={spark.tone} vectorEffect="non-scaling-stroke" />
        </svg>}
      </div>
      <p className="pb-read">{b.read}</p>
      {!b.reconciles && b.mismatch && <p className="pb-warn">{b.mismatch}</p>}
      <dl className="pb-facts">
        <div><dt>Open · {b.open.n}</dt><dd data-tone={tone(b.open.value)}>{b.open.value == null ? 'Withheld' : short(b.open.value)}</dd></div>
        <div><dt>Booked · {b.booked.n}</dt><dd data-tone={tone(b.booked.value)}>{b.booked.value == null ? 'Withheld' : short(b.booked.value)}</dd></div>
        {b.fromPeak ? <div><dt>From best close</dt><dd data-tone={tone(b.fromPeak.value)}>{b.fromPeak.value === 0 ? 'At best' : short(b.fromPeak.value)}</dd></div>
          : dd ? <div><dt>Deepest fall</dt><dd data-tone="down">{dd}</dd></div> : null}
        {b.hit && <div><dt>Hit rate</dt><dd>{b.hit.text}</dd></div>}
      </dl>
      {(b.up || b.down) && <p className="pb-movers">{b.up && <span>Helped most <b>{b.up.sym}</b> <b data-tone="up">{short(b.up.value)}</b></span>}{b.down && <span>Hurt most <b>{b.down.sym}</b> <b data-tone="down">{short(b.down.value)}</b></span>}</p>}
      {link && b.href && <a className="pb-link" href={b.href}>{linkLabel ?? `Full P&L on ${b.name}`}</a>}
    </article>
  );
}

/** Several books in one card (Alpha). `state` is the fetch state; a book that could not be read is named, never guessed. */
export function PnlBrief({ books, state, title = 'Paper books, P&L', missing = [] }: { books: Brief[]; state: 'loading' | 'ready' | 'failed'; title?: string; missing?: string[] }) {
  return (
    <section className="card pnl-brief" aria-labelledby="pb-h">
      <div className="card-head"><h2 id="pb-h">{title}</h2></div>
      {state === 'loading' && <p className="muted">Reading each book's own P&amp;L…</p>}
      {state === 'failed' && <p className="muted">The paper books did not answer. Their own pages still show the P&amp;L.</p>}
      {state === 'ready' && books.map((b) => <BookBrief key={b.site} b={b} />)}
      {state === 'ready' && missing.length > 0 && <p className="muted">{missing.join(' and ')} did not answer just now.</p>}
      <p className="pb-foot">Paper portfolios, simulated with no real money. Each figure is read from the book's own published P&amp;L, and the read is written by rules from those figures. Not advice.</p>
    </section>
  );
}
