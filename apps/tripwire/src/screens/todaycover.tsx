import { SIGNAL_ENGINES } from '../quant.ts';
import { dayWord } from '../fmt.ts';

type Funnel = { universe: number; eligible: number; passed: number; picked: number };
type RunLike = { id: string; funnel: Funnel };

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekday = (iso: string | null) => { if (!iso) return null; const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return y && m && d ? WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] : null; };
/** a bar width as a percentage of the largest pass count, one decimal place (geometry, not a figure a reader sees) */
const w = (n: number, of: number) => `${of > 0 ? Math.round((n / of) * 1000) / 10 : 0}%`;

/** The cover (Tripwire 8, 1 Dec 2026; the approved family blueprint, docs/family/BLUEPRINT.md). A night slab inset in the page: how many
 *  rules wrote paper entries at the last close, in one headline, and beside it each rule's funnel from the eligible companies. Every figure is
 *  the engine run the board and the entries list below read; nothing is counted twice. The headline's lines rise once a session (tw8.css),
 *  off with reduced motion or Effects off. */
export function TodayCover({ runs, day }: { runs: RunLike[] | null; day: string | null }) {
  // until the engine run is ready the cover keeps its full shape (the same three rule rows, the same two headline lines) so nothing below it moves
  const ready = !!runs;
  const ZERO: Funnel = { universe: 0, eligible: 0, passed: 0, picked: 0 };
  const rows = (ready ? SIGNAL_ENGINES.map((e) => ({ e, r: runs!.find((x) => x.id === e.id) ?? null })).filter((x) => x.r) : SIGNAL_ENGINES.map((e) => ({ e, r: { id: e.id, funnel: ZERO } }))) as { e: (typeof SIGNAL_ENGINES)[number]; r: RunLike }[];
  if (!rows.length) return null;
  const entries = rows.reduce((a, x) => a + x.r.funnel.picked, 0);
  const fired = rows.filter((x) => x.r.funnel.picked > 0).length;
  const eligible = Math.max(...rows.map((x) => x.r.funnel.eligible));
  const most = Math.max(1, ...rows.map((x) => x.r.funnel.passed));
  const wd = weekday(day);
  const when = wd ? `at ${wd}’s close.` : 'at the last close.';
  const fig = (n: number) => (ready ? n.toLocaleString('en-IN') : '—');
  return <section className="tw8-cover" aria-labelledby="tw8-h" aria-busy={ready ? undefined : true}>
    <div className="tw8-beams" aria-hidden="true"><i /><i /><i /></div>
    <div className="tw8-in">
      <div className="tw8-copy">
        <h2 id="tw8-h" className="tw8-h1">
          {!ready
            ? <><span className="tw8-line"><span>— rules wrote — paper entries</span></span><span className="tw8-line"><span>{when}</span></span></>
            : entries > 0
            ? <><span className="tw8-line"><span>{fired} {fired === 1 ? 'rule' : 'rules'} wrote {entries} paper {entries === 1 ? 'entry' : 'entries'}</span></span><span className="tw8-line"><span>{when}</span></span></>
            : <><span className="tw8-line"><span>No rule wrote a paper entry</span></span><span className="tw8-line"><span>{when}</span></span></>}
        </h2>
        <p className="tw8-deck">{rows.length} written rules ran over {fig(eligible)} eligible companies at the last close. Each records its strongest names with a reference price and a stop set before anything happens; every entry is confirmed or skipped at the next session by the same rules.</p>
        <div className="tw8-act">
          <a className="tw8-btn pri" href="#t-rules">See the board</a>
          <a className="tw8-btn" href="#/signals">Open the Book</a>
        </div>
      </div>
      <aside className="tw8-funnel" aria-label={ready ? `From ${fig(eligible)} eligible to ${entries} entries` : 'Each rule’s funnel, loading'}>
        <div className="tw8-f-top"><h3>From {fig(eligible)} to {ready ? entries : '—'}</h3><p>Close of {day ? dayWord(day) : '—'}</p></div>
        {rows.map(({ e, r }) => <div key={e.id} className="tw8-f-row">
          <p><b>{e.name}</b><span>{fig(r.funnel.passed)} passed, {fig(r.funnel.picked)} recorded</span></p>
          <div className="tw8-f-bar" aria-hidden="true"><b className="rec" style={{ width: w(r.funnel.picked, most) }} /><b className="pass" style={{ width: w(Math.max(0, r.funnel.passed - r.funnel.picked), most) }} /><b className="rest" /></div>
        </div>)}
        <p className="tw8-f-note">Each bar is the companies that passed, against the rule with the most; the solid part was recorded.</p>
      </aside>
    </div>
  </section>;
}
