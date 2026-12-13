import { useLedger } from '../lib/client/device.ts';
import { openDecisions } from '../lib/ledger/schema.ts';
/* Synopsis cell 2: your rules, from this device. */
export default function SynRules() {
  const { view } = useLedger();
  const L = view.ledger, r = L.rulebook;
  let v = '…', s = 'Reading this device';
  if (view.phase === 'error') { v = 'Not readable'; s = 'Saved data is blocked here'; }
  else if (view.phase !== 'loading' && !r) { v = 'Not set'; s = 'Three questions to start'; }
  else if (r) { v = `${openDecisions(L).length} of ${r.maxOpen} open`; s = `Risk at most ${r.riskPct}% each`; }
  return <a className="cell" href={r ? '/decide/' : '/decide/start/'}><span className="eyebrow">Your rules</span><span className="v num">{v}</span><span className="s">{s}</span></a>;
}
