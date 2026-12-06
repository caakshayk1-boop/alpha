import { useEffect, useMemo, useState } from 'react';
import SeriesChart, { type ChartLevel, type ChartMarker } from '@askakshay/ui/components/SeriesChart.tsx';
import { barPeriodKey, istDayKey, rollupBars, rsiAt, smaAt, validCandle, type OhlcBar } from '@askakshay/ui/chart-series';
import '../styles/name-chart.css';

/* The chart for one name in the ledger (5 Dec 2026): the family's one SeriesChart over the bars
 * the Rulebook Worker itself serves (/api/chart — Yahoo daily bars, the full history the source
 * serves at a daily interval, fetched live because the local price store keeps closes only and
 * candles are never built from closes). The rule's memory is drawn on it: the ledger's entry and
 * exit dates as markers, and the live call's entry, stop and target as labelled levels — all
 * computed at build time from the published ledger. Intervals are daily, weekly and monthly only:
 * the source serves daily bars, and no intraday interval is invented.
 * Layers (§8.7, 6 Dec 2026): this chart used to arrive with everything drawn — the average, the
 * RSI panel, the levels and the markers — and no way to take any of it out. The levels and
 * markers are the surface's subject, so they still default on; the average and the RSI now
 * default off, and every element is the reader's to remove or restore from Options. */

type Period = 'daily' | 'weekly' | 'monthly';
const PERIODS: readonly (readonly [Period, string])[] = [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']];
const WIN: Record<Period, { counts: readonly number[]; def: number; unit: string }> = {
  daily: { counts: [60, 120, 250], def: 250, unit: 'sessions' },
  weekly: { counts: [13, 26, 52], def: 52, unit: 'weeks' },
  monthly: { counts: [6, 12, 24], def: 24, unit: 'months' },
};
const fmt = (v: number) => '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dayLabel = (t: number) => new Date(t * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dayKey = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);

interface ChartResponse { ok?: boolean; points?: { t?: unknown; o?: unknown; h?: unknown; l?: unknown; c?: unknown }[] }

export default function NameChart({ sym, levels, markers }: {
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
    fetch(`/api/chart?s=${encodeURIComponent(sym)}`, { signal: request.signal })
      .then((r) => { if (!r.ok) throw Error('chart'); return r.json() as Promise<ChartResponse>; })
      .then((j) => {
        if (request.signal.aborted) return;
        const bars: OhlcBar[] = [];
        for (const p of j?.points ?? []) {
          if (typeof p.t !== 'string') continue;
          const t = Date.parse(`${p.t}T00:00:00Z`) / 1000;
          if (Number.isFinite(t) && validCandle(p.o, p.h, p.l, p.c)) bars.push({ t, o: p.o as number, h: p.h as number, l: p.l as number, c: p.c as number });
        }
        bars.sort((a, b) => a.t - b.t);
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
       * bar merely because the event predates the window (verification fix, 5 Dec 2026). Bars are
       * UTC-midnight stamps, so the IST day key is the same calendar date. */
      const idx = bars.findIndex((b) => dayKey(b.t) >= m.date && barPeriodKey(istDayKey(b.t), period) <= m.date);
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
    <figure className="nc-panel" aria-label={`Price chart for ${sym} with the ledger's calls on it`}>
      <div className="nc-controls">
        <div className="nc-switch" role="group" aria-label="Chart interval">{PERIODS.map(([p, label]) => (
          <button key={p} type="button" aria-pressed={period === p} onClick={() => { setPeriod(p); setCount(WIN[p].def); }}>{label}</button>
        ))}</div>
        <label className="nc-range"><span>Window</span><select value={count} onChange={(e) => setCount(Number(e.target.value))}>{WIN[period].counts.map((n) => <option key={n} value={n}>{n} {WIN[period].unit}</option>)}</select></label>
      </div>
      {state === 'error' ? <div className="nc-message" role="status">The bars could not load. <button className="btn" type="button" onClick={() => setRetry((r) => r + 1)}>Try again</button></div>
        : state === 'loading' ? <p className="nc-message" role="status">Loading the bars…</p>
        : !model ? <p className="nc-message" role="status">The bar source returned too few complete bars for {sym} to draw this interval. The calls and checks below stand as published.</p>
        : <SeriesChart labels={model.labels} values={model.closes} seriesLabel="Close"
            candles={model.bars.map((b) => ({ o: b.o, h: b.h, l: b.l, c: b.c }))}
            overlays={model.overlays} rsi={model.rsi} levels={model.chartLevels} markers={model.chartMarkers}
            defaultLayers={['levels', 'markers']} levelsLabel="Call levels" markersLabel="Ledger calls"
            layersKey="rulebook-chart-layers-v1"
            rsiAbsence={`RSI needs 15 ${period} closes in the window; this window has ${model.closes.length}. Widen the window.`}
            formatValue={fmt} floorZero changePct ariaLabel={`${sym} ${period} chart with the ledger's calls marked`} />}
      <figcaption className="nc-cap">Daily bars · Yahoo Finance, delayed and unofficial, via the Rulebook Worker — the full history the source serves at a daily interval. Weekly and monthly candles combine those daily bars: first open, highest high, lowest low, last close. The source serves daily bars only, so this chart offers no intraday interval. The markers and lines are the ledger’s own calls and levels, kept below in words.</figcaption>
    </figure>
  );
}
