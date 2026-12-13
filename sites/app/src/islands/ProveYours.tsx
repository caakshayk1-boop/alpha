import { useLedger } from '../lib/client/device.ts';
import { discipline, exchangeDay } from '../lib/ledger/schema.ts';
import { Loading, ErrorBox } from './ui.tsx';
/* Prove: your own paper record in three lines. */
export default function ProveYours() {
  const { view } = useLedger();
  if (view.phase === 'loading') return <Loading lines={2} hold="prove" />;
  if (view.phase === 'error') return <ErrorBox error={view.error} />;
  const s = discipline(view.ledger, exchangeDay(new Date().toISOString()));
  return (
    <section className="sec">
      <p className="eyebrow">Your paper record · this device</p>
      <ul className="rows num">
        <li><span className="k">Locked decisions</span><span>{s.locked}</span></li>
        <li><span className="k">Rules followed</span><span>{s.score == null ? `withheld · ${s.outcomes} of ${s.needed} outcomes` : `${s.score}%`}</span></li>
        <li><span className="k">Streak</span><span>{s.streak} session{s.streak === 1 ? '' : 's'}</span></li>
      </ul>
      <a className="next" href="/prove/ledger/"><span>My ledger<span className="sub">Locked decisions, outcomes, export</span></span></a>
      <a className="next" href="/prove/discipline/"><span>Discipline<span className="sub">Process, not profit</span></span></a>
    </section>
  );
}
