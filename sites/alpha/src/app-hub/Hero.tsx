/* Alpha's market hero (1 Jan 2027, design step 1 of 6: visual hierarchy). One thing first: the market's state at the last
   close, as the regime feed names it. Then the index. Then the three figures the label rests on. Then the date and basis.
   Alpha is research, not a trading desk, so the hero names a condition and never an action: no "trade" or "no trade". */
import type { Quote } from '../islands/quotes.ts';
import type { IndexYear, Regime } from './store.ts';
import { useMemo } from 'react';
import { fmt, tone } from './rules.ts';
import { TermChart, average } from '@askakshay/ui/app-kit/term-chart';

const day = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const stamp = (at: number | null | undefined) => { if (!at) return null; const d = new Date(at < 1e12 ? at * 1000 : at); return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + ' IST'; };
const ord = (v: number) => { const r = Math.round(v), t = r % 100; return `${r}${t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][r % 10] ?? 'th'}`; };

/* The chart (2 Jan 2027, terminal wave): the Nifty with the two averages the label is read from, drawn as they moved rather than as
   flat lines at today's value, over a strip of each session's own label. Two years of closes are read so that the 200-day average
   exists for every day shown. These are past prices, not targets or forecasts. */
const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
const SPANS: [string, number][] = [['3M', 63], ['6M', 125], ['1Y', 250]];
const px0 = (v: number) => fmt.px(v, 0);
function HeroChart({ regime, year }: { regime: Regime; year: IndexYear }) {
  const v = useMemo(() => {
    const keep = 250, days = year.t.map((t) => DAY.format(new Date(t * 1000))).slice(-keep);
    return { days, strip: regime.history.size ? { label: 'Market state', names: regime.names, keys: days.map((d) => regime.history.get(d) ?? null) } : undefined,
      series: [{ key: 'nifty', label: 'Nifty 50', vals: year.c.slice(-keep), say: px0, main: true }, { key: 'a50', label: '50-day', vals: average(year.c, 50).slice(-keep), say: px0 }, { key: 'a200', label: '200-day', vals: average(year.c, 200).slice(-keep), say: px0 }] };
  }, [regime, year]);
  return <TermChart name="Nifty 50, daily closes, with its 50-day and 200-day averages" days={v.days} series={v.series} strip={v.strip} axis={px0} spans={SPANS} span="1Y" />;
}

export function MarketHero({ regime, failed, nifty, open, year }: { regime: Regime | null; failed: boolean; nifty?: Quote; open: boolean; year?: IndexYear | null }) {
  if (!regime) {
    return (
      <section className="mh" aria-labelledby="mh-state" data-wait={failed ? undefined : ''}>
        <p className="mh-cap">Market state</p>
        <h2 className="mh-state" id="mh-state">{failed ? 'Not available just now' : 'Reading the last close…'}</h2>
      </section>
    );
  }
  const livePx = nifty?.price != null && Number.isFinite(nifty.price) ? nifty.price : null;
  const px = livePx ?? regime.close;
  const pct = livePx != null && nifty?.pct != null ? nifty.pct : null;
  const stats: [string, string, string?][] = [
    ['Volatility', regime.volPct != null ? `${fmt.px(regime.volPct, 1)}%` : '—', regime.volRank != null ? `${ord(regime.volRank)} percentile` : undefined],
    ['From the high', regime.drawdown != null ? fmt.pct(-regime.drawdown, 1) : '—', 'Nifty 50'],
    ['200-day line', regime.above200 == null ? '—' : regime.above200 ? 'Above' : 'Below', regime.days != null ? `${regime.days} ${regime.days === 1 ? 'day' : 'days'} in this state` : undefined],
  ];
  return (
    <section className="mh" aria-labelledby="mh-state" data-regime={regime.key} data-canvas="">
      <p className="mh-cap"><span>Market state</span>{regime.date && <span> · at the {day(regime.date)} close</span>}<span className="mh-gate">Research only</span></p>
      <h2 className="mh-state" id="mh-state">{regime.label}</h2>
      {regime.note && <p className="mh-note">{regime.note}</p>}
      <p className="mh-index">
        <span className="mh-index-k">Nifty 50</span>
        <b className="mh-index-v">{px != null ? fmt.px(px) : '—'}</b>
        {pct != null && <span className="mh-index-c" data-tone={tone(pct)}>{fmt.pct(pct)}</span>}
        <span className="mh-index-b">{livePx != null ? `${open ? 'delayed quote' : 'last quote'}${stamp(nifty?.at) ? ` · ${stamp(nifty?.at)}` : ''}` : regime.date ? `${day(regime.date)} close` : 'close'}</span>
      </p>
      {/* The chart's room is held while it loads, so the figures below do not jump. */}
      <div className="mh-chart">{year && <HeroChart regime={regime} year={year} />}</div>
      <dl className="mh-stats">
        {stats.map(([k, v, sub]) => <div key={k}><dt>{k}</dt><dd>{v}</dd>{sub && <dd className="mh-sub">{sub}</dd>}</div>)}
      </dl>
      <p className="mh-foot">Daily closes, Yahoo Finance, unofficial. A description of past prices, not a forecast, a signal or advice.</p>
    </section>
  );
}
