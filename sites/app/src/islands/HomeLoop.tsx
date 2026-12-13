import { useLedger, forcedState } from '../lib/client/device.ts';
import { openDecisions, exchangeDay } from '../lib/ledger/schema.ts';
import { Loading, ErrorBox } from './ui.tsx';
/* Home: the daily loop, each step with where you stand on it today. */
export default function HomeLoop({ marketLine, marketAsOf }: { marketLine: string; marketAsOf: string }) {
  const { view } = useLedger();
  if (view.phase === 'loading') return <Loading lines={4} hold="home" />;
  if (view.phase === 'error') return <ErrorBox error={view.error} />;
  const L = view.ledger, today = exchangeDay(new Date().toISOString());
  if (!L.rulebook || forcedState() === 'empty') {
    return (
      <section className="sec">
        <p className="eyebrow">Start here</p>
        <h2>Write your rulebook first</h2>
        <p className="lede">Three questions about your own limits and routine. Then lock your first paper decision. It takes under two minutes and stays on this device.</p>
        <div className="btns"><a className="btn primary" href="/decide/start/">Answer three questions</a><a className="btn quiet" href="/method/">How this works</a></div>
      </section>
    );
  }
  const lockedToday = L.decisions.filter((d) => d.day === today).length;
  const open = openDecisions(L);
  const pending = L.decisions.filter((d) => !L.outcomes.some((o) => o.decisionId === d.id));
  const steps = [
    { n: '1', t: 'Morning brief', s: `${marketLine} · ${marketAsOf}`, href: '/see/' },
    { n: '2', t: 'Check your rules', s: `${open.length} of ${L.rulebook.maxOpen} open · risk at most ${L.rulebook.riskPct}% each`, href: '/decide/' },
    { n: '3', t: 'Lock a paper decision, or sit out', s: lockedToday ? `${lockedToday} locked today` : 'Nothing locked today', href: '/decide/lock/' },
    { n: '4', t: 'Evening outcome', s: pending.length ? `${pending.length} waiting for an outcome` : 'Nothing waiting', href: '/prove/ledger/' },
  ];
  return (
    <section className="sec">
      <p className="eyebrow">Today's loop</p>
      <ol>{steps.map((x) => <li key={x.n}><a className="next" href={x.href}><span><span className="tag">Step {x.n}</span> {x.t}<span className="sub num">{x.s}</span></span></a></li>)}</ol>
    </section>
  );
}
