import { useLedger } from '../lib/client/device.ts';
import { discipline, exchangeDay } from '../lib/ledger/schema.ts';
import { Loading, ErrorBox, StateBox } from './ui.tsx';
/* Prove: the discipline score. It measures one thing, whether you followed your own rules, and never profit. */
export default function DisciplineView() {
  const { view } = useLedger();
  if (view.phase === 'loading') return <Loading hold="discipline" />;
  if (view.phase === 'error') return <ErrorBox error={view.error} />;
  const s = discipline(view.ledger, exchangeDay(new Date().toISOString()));
  if (!s.outcomes) return (
    <StateBox eyebrow="No outcomes yet" title="The score starts with your first evening outcome">
      <p>Each locked decision gets an outcome: did you follow your rules. After {s.needed} outcomes a score appears; until then it is withheld, because a few results say little.</p>
      <div className="btns"><a className="btn primary" href={view.ledger.decisions.length ? '/prove/ledger/' : '/decide/lock/'}>{view.ledger.decisions.length ? 'Add an outcome' : 'Lock a decision'}</a></div>
    </StateBox>
  );
  return (
    <>
      <section className="sec">
        <p className="eyebrow">Rules followed</p>
        <p className="big">{s.score == null ? 'Withheld' : `${s.score}%`}</p>
        <p className="note">{s.score == null ? `${s.outcomes} of ${s.needed} outcomes so far. The score shows at ${s.needed}.` : `${s.followed} of ${s.outcomes} outcomes followed your rules.`}</p>
      </section>
      <section className="sec">
        <p className="eyebrow">Streak</p>
        <p className="big">{s.streak} <span className="note">session{s.streak === 1 ? '' : 's'}</span></p>
        <p className="note">Exchange sessions in a row with every outcome following your rules. Weekends and NSE holidays don't break it; a missed session or a broken rule does.</p>
      </section>
      <section className="sec">
        <p className="eyebrow">Counts</p>
        <ul className="rows num">
          <li><span className="k">Decisions locked</span><span>{s.locked}</span></li>
          <li><span className="k">Outcomes logged</span><span>{s.outcomes}</span></li>
          <li><span className="k">Rules followed</span><span>{s.followed}</span></li>
          <li><span className="k">Rules broken</span><span>{s.broken}</span></li>
          <li><span className="k">Waiting for an outcome</span><span>{s.pending}</span></li>
        </ul>
        <a className="next" href="/method/#discipline"><span>How this is worked out<span className="sub">The score, the streak and why it waits for {s.needed} outcomes</span></span></a>
      </section>
    </>
  );
}
