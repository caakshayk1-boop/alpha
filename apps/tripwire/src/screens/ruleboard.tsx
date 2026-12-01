import { useState } from 'react';
import { SIGNAL_ENGINES } from '../quant.ts';
import { dayWord } from '../fmt.ts';

type Funnel = { universe: number; eligible: number; passed: number; picked: number };
type RunLike = { id: string; funnel: Funnel };

/** The rule board (Tripwire 7, 30 Nov 2026; docs/family/NEW-SITES.md §4): the live rules as one board, each with its funnel at the last close,
 *  screened → eligible → passed → entered. A rule that wrote a paper entry is marked; one that wrote none says so in words, never as an empty
 *  panel. The trip line sweeps the board once a session (pro7.css), off with Effects off or reduced motion. Figures come from the same engine
 *  run as the entries list below it; nothing here is computed twice. */
export function RuleBoard({ runs, day }: { runs: RunLike[]; day: string | null }) {
  const [sweep] = useState(() => { try { if (sessionStorage.getItem('tw:tripline')) return false; sessionStorage.setItem('tw:tripline', '1'); return true; } catch { return false; } });
  const rows = SIGNAL_ENGINES.map((e) => ({ e, r: runs.find((x) => x.id === e.id) ?? null })).filter((x) => x.r);
  if (!rows.length) return null;
  const fired = rows.filter((x) => x.r!.funnel.picked > 0).length;
  return <section className="tsec ruleboard tripline" data-sec="rules" data-sweep={sweep ? '' : undefined} aria-labelledby="t-rules">
    <div className="rb-head">
      <h2 id="t-rules" className="sec">Rules at the close{day ? ` of ${dayWord(day)}` : ''}</h2>
      <span className="rb-sum">{fired === 0 ? 'No rule wrote a paper entry' : `${fired} of ${rows.length} ${rows.length === 1 ? 'rule' : 'rules'} wrote paper entries`}</span>
    </div>
    <table className="rb-table">
      <thead><tr><th scope="col">Rule</th><th scope="col" className="r">Screened</th><th scope="col" className="r">Eligible</th><th scope="col" className="r">Passed</th><th scope="col" className="r">Entered</th></tr></thead>
      <tbody>{rows.map(({ e, r }) => { const f = r!.funnel; const on = f.picked > 0;
        return <tr key={e.id} data-fired={on ? '' : undefined}>
          <th scope="row"><a href="#/signals?v=picks"><span className="rb-name">{e.name}</span><span className="rb-line">{e.line}</span></a></th>
          <td className="r num">{f.universe.toLocaleString('en-IN')}</td>
          <td className="r num">{f.eligible.toLocaleString('en-IN')}</td>
          <td className="r num">{f.passed.toLocaleString('en-IN')}</td>
          <td className="r num rb-n">{on ? f.picked : <span className="rb-none">none</span>}</td>
        </tr>; })}</tbody>
    </table>
  </section>;
}
