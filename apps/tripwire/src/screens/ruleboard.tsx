import { useState } from 'react';
import { SIGNAL_ENGINES } from '../quant.ts';
import { dayWord, inr0 } from '../fmt.ts';

type Funnel = { universe: number; eligible: number; passed: number; picked: number };
type PickLike = { sym: string; sector?: string | null; ref: number; stop: number; stopPct: number; score: number; rank: number };
type RunLike = { id: string; funnel: Funnel; picks?: PickLike[] };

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
    {/* the board (Tripwire 8, the family blueprint): one column per rule, its entries ranked, each with its reference price, written stop and distance to it */}
    {rows.some((x) => (x.r!.picks ?? []).length > 0) && <div className="rb-cols">{rows.map(({ e, r }) => { const ps = [...(r!.picks ?? [])].sort((a, b) => a.rank - b.rank);
      return <section key={e.id} className="rb-col" aria-label={e.name}>
        <header><h3>{e.name}</h3><p>{e.line}</p></header>
        {ps.length ? <ol>{ps.map((p) => <li key={p.sym}><a href={`#/c/${p.sym}`}>
          <span className="rb-rk" aria-hidden="true">{p.rank}</span>
          <span className="rb-who"><b>{p.sym}</b><span>{p.sector ? `${p.sector}, ` : ''}score {Math.round(p.score)}</span></span>
          <span className="rb-lv"><b className="num">{inr0(p.ref)}</b><span className="num">stop {inr0(p.stop)}, −{Math.abs(p.stopPct).toLocaleString('en-IN', { maximumFractionDigits: 1 })}%</span></span>
        </a></li>)}</ol> : <p className="rb-none">No entry at this close.</p>}
      </section>; })}</div>}
  </section>;
}
