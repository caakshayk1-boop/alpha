import { useEffect, useState } from 'react';
import { parseFlows, flowMonths, monthName, shortDay, signedCrore, type FlowFeed } from '../lib/flows.ts';

type State = { status: 'loading' | 'error' } | { status: 'ready'; data: FlowFeed; now: number };
type Period = 'mtd' | 'last';
const titles = { mtd: 'Current MTD', last: 'Last Month' } as const;
const names = { fii: 'FII / FPI', dii: 'DII' } as const;
const sides = ['fii', 'dii'] as const;

export default function InstitutionalFlows() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [period, setPeriod] = useState<Period>('mtd');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let stopped = false;
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    setState({ status: 'loading' });
    (async () => {
      try {
        const response = await fetch('/data/fiidii.json', { signal: controller.signal, headers: { accept: 'application/json' } });
        const data = response.ok ? parseFlows(await response.json()) : null;
        if (!stopped) setState(data ? { status: 'ready', data, now: Date.now() } : { status: 'error' });
      } catch {
        if (!stopped) setState({ status: 'error' });
      } finally { window.clearTimeout(timeout); }
    })();
    return () => { stopped = true; window.clearTimeout(timeout); controller.abort(); };
  }, [attempt]);

  const calc = state.status === 'ready' ? flowMonths(state.data, state.now) : null;
  const data = calc?.[period];
  // A shared scale stays fixed when switching periods; do not imply the two totals cover equal time.
  const scale = calc ? Math.max(1, ...[calc.mtd.fii, calc.mtd.dii, calc.last.fii, calc.last.dii].map((n) => Math.abs(n ?? 0))) : 1;
  const incomplete = data && (data.expected == null || data.observed < data.expected);
  return (
    <section className="panel flows-panel" aria-labelledby="flows-heading">
      <header className="flows-top">
        <div><p className="flows-kicker">Cash-market activity</p><h2 className="t-section" id="flows-heading">Net buying and selling</h2></div>
        <div className="flows-periods" role="group" aria-label="Periods">
          {(Object.keys(titles) as Period[]).map((id) => <button type="button" aria-pressed={period === id} aria-controls="flows-content" key={id} onClick={() => setPeriod(id)}>{titles[id]}</button>)}
        </div>
      </header>
      <div id="flows-content" className="flows-content" aria-busy={state.status === 'loading'}>
        {state.status === 'loading' && <p role="status">Loading reported sessions…</p>}
        {state.status === 'error' && <div className="flows-error"><p role="status">The flow feed could not be loaded. No values are shown.</p><button className="btn" type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button></div>}
        {data && calc && <>
          <div className="flows-meta" aria-live="polite">
            <h3 className="t-heading">{monthName(data.month)} <span className="flows-unit">₹ crore</span></h3>
            <p><strong>{data.expected == null ? `${data.observed} observed sessions` : `${data.observed} of ${data.expected} expected sessions`}</strong> {data.expected == null ? '· Calendar not verified for this period' : incomplete ? '· Incomplete coverage' : data.expected ? '· Complete coverage' : ''}</p>
            <p className="asof">{data.latest ? `Latest included: ${shortDay(data.latest)}` : data.expected === 0 ? 'No completed regular session in this month yet.' : 'No valid published figures for this period.'}{calc.latest && !data.latest && data.expected !== 0 ? ` Latest in the feed: ${shortDay(calc.latest)}.` : ''}</p>
          </div>
          {data.observed > 0 && <>
            {incomplete && <p className="flows-notice">These totals cover reported sessions only. They are not totals for the whole period.</p>}
            <div className="flows-scale" aria-hidden="true"><span>Net selling</span><span>Zero</span><span>Net buying</span></div>
            <dl className="flows-bars">
              {sides.map((side) => {
                const value = data[side];
                const bar = value == null ? 0 : (Math.abs(value) / scale) * 50;
                return <div className="flows-bar-row" key={side}>
                  <dt>{names[side]}</dt>
                  <dd><span className="flows-number">{value == null ? 'Unavailable' : signedCrore(value)}</span>
                    <span className="flows-track" aria-hidden="true">{value !== null && value !== 0 && <b className={value < 0 ? 'sold' : 'bought'} style={{ width: `${bar}%` }} />}</span>
                    <span className="flows-direction">{value === 0 ? 'Flat' : value == null ? '' : value < 0 ? 'Net seller' : 'Net buyer'}</span></dd>
                </div>;
              })}
            </dl>
          </>}
          {(data.rows.length > 0 || data.missing.length > 0) && <details className="flows-details">
            <summary>See session coverage</summary>
            {data.missing.length > 0 && <p><strong>Not in the feed:</strong> {data.missing.map(shortDay).join(', ')}. These dates were not counted as zero.</p>}
            {data.rows.length > 0 && <table className="flows-table">
              <caption className="flows-kicker">Published sessions · net ₹ crore</caption>
              <thead><tr><th scope="col">Session</th><th scope="col">FII / FPI</th><th scope="col">DII</th></tr></thead>
              <tbody>{data.rows.map((r) => <tr key={r.date}><th scope="row"><time dateTime={r.date}>{shortDay(r.date)}</time></th><td>{signedCrore(r.fii)}</td><td>{signedCrore(r.dii)}</td></tr>)}</tbody>
            </table>}
          </details>}
        </>}
      </div>
    </section>
  );
}
