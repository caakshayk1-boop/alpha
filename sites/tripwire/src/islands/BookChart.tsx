import { useEffect, useMemo, useState } from 'react';
import SeriesChart, { type ChartLevel, type ChartMarker } from '@askakshay/ui/components/SeriesChart.tsx';
import { barPeriodKey, istDayKey, rollupBars, rsiAt, smaAt, validCandle, type OhlcBar } from '@askakshay/ui/chart-series';
import '../styles/book-chart.css';

/* The book chart for one name (5 Dec 2026): the family's one SeriesChart over the bars the
 * Tripwire Worker itself serves (/api/bars — six months of Yahoo daily bars, the same feed the
 * app day chart reads), with the paper book's own levels and dated events drawn on it: the entry
 * or signal close, the stop and the two ladder targets as labelled lines (computed at build time
 * by @tw/levels.ts, the book's one definition), and the fills, target hits and exits as markers.
 * Intervals are daily, weekly and monthly only — weekly and monthly candles combine the daily
 * bars (first open, highest high, lowest low, last close) — because the book's bar source serves
 * no intraday bars, and candles are never built from closes. */

type Period = 'daily' | 'weekly' | 'monthly';
const PERIODS: readonly (readonly [Period, string])[] = [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']];
const WIN: Record<Period, { counts: readonly number[]; def: number; unit: string }> = {
  daily: { counts: [30, 60, 120], def: 120, unit: 'sessions' },
  weekly: { counts: [8, 16, 26], def: 26, unit: 'weeks' },
  monthly: { counts: [3, 6], def: 6, unit: 'months' },
};
const fmt = (v: number) => '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dayLabel = (t: number) => new Date(t * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

interface BarsResponse { ok?: boolean; bars?: Record<string, { t?: unknown[]; o?: unknown[]; h?: unknown[]; l?: unknown[]; c?: unknown[] }> }

export default function BookChart({ sym, levels, markers }: {
  sym: string;
  levels: { value: number; label: string; tone: 'entry' | 'stop' | 'target' }[];
  markers: { date: string; label: string; tone: 'entry' | 'exit' | 'info' }[];
}) {
  const [period, setPeriod] = useState<Period>('daily');
  const [count, setCount] = useState<number>(WIN.daily.def);
  const [raw, setRaw] = useState<OhlcBar[] | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    setState('loading'); setRaw(null);
    fetch(`/api/bars?s=${encodeURIComponent(sym)}`, { signal: request.signal })
      .then((r) => { if (!r.ok) throw Error('bars'); return r.json() as Promise<BarsResponse>; })
      .then((j) => {
        if (request.signal.aborted) return;
        const b = j?.bars?.[sym.toUpperCase()];
        const bars: OhlcBar[] = [];
        if (b && Array.isArray(b.t)) for (let i = 0; i < b.t.length; i++) {
          const t = b.t[i], o = b.o?.[i], h = b.h?.[i], l = b.l?.[i], c = b.c?.[i];
          if (typeof t === 'number' && validCandle(o, h, l, c)) bars.push({ t, o: o as number, h: h as number, l: l as number, c: c as number });
        }
        bars.sort((a, b2) => a.t - b2.t);
        setRaw(bars); setState('ready');
      })
      .catch(() => { if (!request.signal.aborted) setState('error'); });
    return () => request.abort();
  }, [sym, retry]);

  const model = useMemo(() => {
    if (!raw || raw.length < 2) return null;
    const all = rollupBars(raw, period);
    const bars = all.slice(-count);
    if (bars.length < 2) return null;
    const closes = bars.map((b) => b.c);
    const chartLevels: ChartLevel[] = levels.map((l) => ({ value: l.value, label: `${l.label} ${fmt(l.value)}`, tone: l.tone }));
    const chartMarkers: ChartMarker[] = [];
    for (const m of markers) {
      /* A marker belongs to the bar whose period contains its date — never to the window's first
       * bar merely because the event predates the window (verification fix, 5 Dec 2026). */
      const idx = bars.findIndex((b) => istDayKey(b.t) >= m.date && barPeriodKey(istDayKey(b.t), period) <= m.date);
      if (idx >= 0) chartMarkers.push({ index: idx, label: m.label, tone: m.tone });
    }
    return {
      bars, closes, chartLevels, chartMarkers,
      labels: bars.map((b) => dayLabel(b.t)),
      overlays: [{ id: 'ma20', label: '20-bar average', values: smaAt(closes, 20) }],
      rsi: rsiAt(closes),
    };
  }, [raw, period, count, levels, markers]);

  return (
    <figure className="bc-panel" aria-label={`Price chart for ${sym} with the paper book's levels`}>
      <div className="bc-controls">
        <div className="bc-switch" role="group" aria-label="Chart interval">{PERIODS.map(([p, label]) => (
          <button key={p} type="button" aria-pressed={period === p} onClick={() => { setPeriod(p); setCount(WIN[p].def); }}>{label}</button>
        ))}</div>
        <label className="bc-range"><span>Window</span><select value={count} onChange={(e) => setCount(Number(e.target.value))}>{WIN[period].counts.map((n) => <option key={n} value={n}>{n} {WIN[period].unit}</option>)}</select></label>
      </div>
      {state === 'error' ? <div className="bc-message" role="status">The bars could not load. <button className="btn" type="button" onClick={() => setRetry((r) => r + 1)}>Try again</button></div>
        : state === 'loading' ? <p className="bc-message" role="status">Loading the bars…</p>
        : !model ? <p className="bc-message" role="status">The bar source returned too few complete bars for {sym} to draw this interval. The book’s levels below stand as published.</p>
        : <SeriesChart labels={model.labels} values={model.closes} seriesLabel="Close"
            candles={model.bars.map((b) => ({ o: b.o, h: b.h, l: b.l, c: b.c }))}
            overlays={model.overlays} rsi={model.rsi} levels={model.chartLevels} markers={model.chartMarkers}
            defaultLayers={['levels', 'markers']} levelsLabel="Book levels" markersLabel="Fills and exits"
            layersKey="tripwire-chart-layers-v1"
            rsiAbsence={`RSI needs 15 ${period} closes in the window; this window has ${model.closes.length}. Widen the window.`}
            formatValue={fmt} floorZero changePct ariaLabel={`${sym} ${period} chart with the paper book's levels`} />}
      <figcaption className="bc-cap">Daily bars · Yahoo Finance via the Tripwire Worker, delayed and unofficial — six months, which is what the source serves. Weekly and monthly candles combine those daily bars: first open, highest high, lowest low, last close. The book’s bar source serves no intraday bars, so this chart offers no intraday interval. The lines and markers are the paper book’s own levels and fills, listed below with their dates.</figcaption>
    </figure>
  );
}
