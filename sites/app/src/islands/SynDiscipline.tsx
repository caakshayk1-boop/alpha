import { useLedger } from '../lib/client/device.ts';
import { discipline, exchangeDay } from '../lib/ledger/schema.ts';
/* Synopsis cell 4: your discipline, process not profit. */
export default function SynDiscipline() {
  const { view } = useLedger();
  let v = '…', s = 'Reading this device';
  if (view.phase === 'error') { v = 'Not readable'; s = 'Export or load a file'; }
  else if (view.phase !== 'loading') {
    const d = discipline(view.ledger, exchangeDay(new Date().toISOString()));
    v = d.streak ? `${d.streak} session${d.streak === 1 ? '' : 's'} streak` : 'No streak yet';
    s = d.score == null ? `${d.outcomes} of ${d.needed} outcomes to a score` : `Rules followed ${d.score}%`;
  }
  return <a className="cell" href="/prove/discipline/"><span className="eyebrow">Discipline</span><span className="v num">{v}</span><span className="s">{s}</span></a>;
}
