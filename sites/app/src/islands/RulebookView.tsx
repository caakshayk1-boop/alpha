import { useLedger } from '../lib/client/device.ts';
import { openDecisions } from '../lib/ledger/schema.ts';
import { Loading, ErrorBox, StateBox, dayLabel } from './ui.tsx';
/* Decide: your rulebook and how the open book stands against it. */
export default function RulebookView() {
  const { view } = useLedger();
  if (view.phase === 'loading') return <Loading hold="rulebook" />;
  if (view.phase === 'error') return <ErrorBox error={view.error} />;
  const L = view.ledger, r = L.rulebook;
  if (!r) return (
    <StateBox eyebrow="No rulebook yet" title="Write your rules before any decision">
      <p>Three questions set your own limits: how many paper decisions you hold at once, how much of the paper account you risk on one, and when you check in.</p>
      <div className="btns"><a className="btn primary" href="/decide/start/">Answer three questions</a></div>
    </StateBox>
  );
  const open = openDecisions(L);
  return (
    <>
      <section className="sec">
        <p className="eyebrow">Rulebook v{r.version} · since {dayLabel(r.createdAt)}</p>
        <ol className="rows">{r.rules.map((t, i) => <li key={i}><span><span className="tag">Rule {i + 1}</span><br />{t}</span><span className="num">{i === 0 ? `${open.length}/${r.maxOpen}` : ''}</span></li>)}</ol>
      </section>
      <section className="sec">
        <p className="eyebrow">Open on paper</p>
        {open.length ? <ul className="rows">{open.map((d) => <li key={d.id}><span><b>{d.symbol}</b> <span className="note">locked {dayLabel(d.day)}</span></span><span className="num">level {d.level}</span></li>)}</ul>
          : <p className="note">Nothing open. A sit-out never opens anything.</p>}
        <div className="btns"><a className="btn primary" href="/decide/lock/">Lock a decision</a><a className="btn" href="/decide/review/">Monthly review</a></div>
      </section>
    </>
  );
}
