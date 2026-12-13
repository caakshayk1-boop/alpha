import { useLedger } from '../lib/client/device.ts';
import { Loading, ErrorBox, StateBox, dayLabel } from './ui.tsx';
/* Decide: the monthly review. What you decided this month, where you kept your rules and where you didn't, in your own notes. */
export default function Review() {
  const { view } = useLedger();
  if (view.phase === 'loading') return <Loading hold="review" />;
  if (view.phase === 'error') return <ErrorBox error={view.error} />;
  const L = view.ledger, month = new Date().toISOString().slice(0, 7);
  const ds = L.decisions.filter((d) => d.day.startsWith(month));
  const os = L.outcomes.filter((o) => o.day.startsWith(month));
  if (!ds.length && !os.length) return (
    <StateBox eyebrow={`${dayLabel(`${month}-01`).slice(2)}`} title="Nothing to review this month yet">
      <p>The review reads this month's locked decisions and outcomes. Lock one, log its outcome, and it shows here.</p>
      <div className="btns"><a className="btn primary" href={L.rulebook ? '/decide/lock/' : '/decide/start/'}>{L.rulebook ? 'Lock a decision' : 'Answer three questions'}</a></div>
    </StateBox>
  );
  const broken = os.filter((o) => !o.followed);
  const sym = (id: string) => L.decisions.find((d) => d.id === id)?.symbol ?? id;
  return (
    <>
      <section className="sec">
        <p className="eyebrow">This month</p>
        <ul className="rows num">
          <li><span className="k">Paper decisions</span><span>{ds.filter((d) => d.action === 'paper-take').length}</span></li>
          <li><span className="k">Sit-outs</span><span>{ds.filter((d) => d.action === 'sit-out').length}</span></li>
          <li><span className="k">Outcomes, rules followed</span><span>{os.length - broken.length} of {os.length}</span></li>
        </ul>
      </section>
      <section className="sec">
        <p className="eyebrow">Where a rule broke</p>
        {broken.length ? <ul className="rows">{broken.map((o) => <li key={o.id}><span><b>{sym(o.decisionId)}</b> <span className="note">{o.note || 'No note written'}</span></span><span className="num">{dayLabel(o.day)}</span></li>)}</ul>
          : <p className="note">No broken rules logged this month.</p>}
      </section>
      <section className="sec">
        <p className="eyebrow">Questions to answer for yourself</p>
        <ol className="rows">
          <li><span>Which rule was hardest to keep, and why?</span><span /></li>
          <li><span>Did any sit-out turn out to be the right call by your own rules?</span><span /></li>
          <li><span>Is there a rule you would write differently next month?</span><span /></li>
        </ol>
      </section>
    </>
  );
}
