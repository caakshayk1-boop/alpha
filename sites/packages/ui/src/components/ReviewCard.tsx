import { useId, useState } from 'react';
import './review-card.css';

/* The review card (28 Dec 2026, owner: "complete analysis of trades & rules … all available with a single click"): a dated
   read of a paper book in one place. One tap on a chip changes the view in place; one tap on a rule opens what it does now,
   what the record shows and the change suggested. Every figure is passed in by the caller from its own ledger; this file only
   lays them out. Nothing here changes a rule: a suggestion is text until the owner says yes. */
export type Tone = 'up' | 'down' | 'flat' | 'warn' | undefined;
export interface ReviewTable { head: string[]; rows: { key: string; cells: string[]; tones?: Tone[]; strong?: boolean }[]; note?: string }
export interface ReviewFact { k: string; v: string; tone?: Tone; sub?: string }
export interface ReviewItem { id: string; title: string; badge?: { text: string; tone?: Tone }; now: string; found: string; suggest?: string; table?: ReviewTable }
export interface ReviewTab { id: string; label: string; lead?: string; facts?: ReviewFact[]; table?: ReviewTable; items?: ReviewItem[]; after?: string }
export interface Review { title: string; basis: string; tabs: ReviewTab[]; caveat: string }

function Table({ t }: { t: ReviewTable }) {
  return (
    <div className="rv-tablewrap">
      <table className="rv-table">
        <thead><tr>{t.head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
        <tbody>{t.rows.map((r) => (
          <tr key={r.key} data-strong={r.strong || undefined}>{r.cells.map((c, i) => i === 0 ? <th key={i} scope="row">{c}</th> : <td key={i} data-tone={r.tones?.[i] || undefined}>{c}</td>)}</tr>
        ))}</tbody>
      </table>
      {t.note && <p className="rv-note">{t.note}</p>}
    </div>
  );
}

function Item({ it }: { it: ReviewItem }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li className="rv-item" data-open={open || undefined}>
      <button type="button" className="rv-item-head" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="rv-item-title">{it.title}</span>
        {it.badge && <span className="rv-badge" data-tone={it.badge.tone || undefined}>{it.badge.text}</span>}
        <svg className="rv-chev" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <div id={id} className="rv-item-body" hidden={!open}>
        <p><b>Rule now</b>{it.now}</p>
        <p><b>What the record shows</b>{it.found}</p>
        {it.suggest && <p className="rv-suggest"><b>Suggested</b>{it.suggest}</p>}
        {it.table && <Table t={it.table} />}
      </div>
    </li>
  );
}

export function ReviewCard({ review, id = 'review' }: { review: Review; id?: string }) {
  const [tab, setTab] = useState(review.tabs[0]?.id ?? '');
  const t = review.tabs.find((x) => x.id === tab) ?? review.tabs[0];
  if (!t) return null;
  return (
    <section className="card rv" aria-labelledby={`${id}-h`}>
      <div className="card-head"><h2 id={`${id}-h`}>{review.title}</h2></div>
      <p className="rv-basis">{review.basis}</p>
      <div className="rv-chips" role="tablist" aria-label={`${review.title}: views`}>
        {review.tabs.map((x) => (
          <button key={x.id} type="button" role="tab" id={`${id}-t-${x.id}`} aria-selected={x.id === t.id} aria-controls={`${id}-p`} onClick={() => setTab(x.id)}>{x.label}</button>
        ))}
      </div>
      <div className="rv-panel" id={`${id}-p`} role="tabpanel" aria-labelledby={`${id}-t-${t.id}`} key={t.id}>
        {t.lead && <p className="rv-lead">{t.lead}</p>}
        {t.facts && <dl className="rv-facts">{t.facts.map((f) => <div key={f.k}><dt>{f.k}</dt><dd data-tone={f.tone || undefined}>{f.v}{f.sub && <small>{f.sub}</small>}</dd></div>)}</dl>}
        {t.table && <Table t={t.table} />}
        {t.items && <ul className="rv-items">{t.items.map((it) => <Item key={it.id} it={it} />)}</ul>}
        {t.after && <p className="rv-note">{t.after}</p>}
      </div>
      <p className="rv-caveat">{review.caveat}</p>
    </section>
  );
}

/* The in-place detail list (owner: "when I click anything from this summary it should show details below here itself").
   A tapped summary row opens this panel right under it. Long lists show the first rows and one button for the rest. */
export interface DetailRow { key: string; label: string; note?: string; value?: string; tone?: Tone; onClick?: () => void }
export interface DetailGroup { key: string; label: string; count: number }
export function DetailPanel({ id, title, groups, rows, empty, foot, limit = 8 }: { id: string; title: string; groups?: DetailGroup[]; rows: DetailRow[]; empty?: string; foot?: string; limit?: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, limit);
  return (
    <div className="dp" id={id} role="region" aria-label={title}>
      {groups && groups.length > 0 && <ul className="dp-groups">{groups.map((g) => <li key={g.key}><b>{g.count}</b><span>{g.label}</span></li>)}</ul>}
      {!rows.length && <p className="dp-empty">{empty ?? 'Nothing recorded here at this close.'}</p>}
      {rows.length > 0 && <ul className="dp-rows">{shown.map((r) => {
        const body = <><span className="dp-name"><b>{r.label}</b>{r.note && <small>{r.note}</small>}</span>{r.value && <span className="dp-val" data-tone={r.tone || undefined}>{r.value}</span>}</>;
        return <li key={r.key}>{r.onClick ? <button type="button" onClick={r.onClick}>{body}</button> : <div>{body}</div>}</li>;
      })}</ul>}
      {rows.length > limit && <button type="button" className="dp-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>}
      {foot && <p className="dp-foot">{foot}</p>}
    </div>
  );
}
