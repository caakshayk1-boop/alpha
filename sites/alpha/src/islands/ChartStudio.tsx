import { useEffect, useMemo, useState } from 'react';
import { averageAt, chartBars, rsiAt, withScreenClose, type ChartFeed } from '../lib/chart-periods.ts';
import { intradaySeries, intradayLabel } from '../lib/intraday.ts';
import { chartView, readChartView, saveChartView } from '../lib/chart-view.ts';
import '../styles/price-chart.css';
import '../styles/chart-studio.css';
import SeriesChart, { type ChartLevel, type ChartMode, type ChartOverlay } from '@askakshay/ui/components/SeriesChart.tsx';
import { rsiAt as sharedRsiAt, smaAt } from '@askakshay/ui/chart-series';

/* The dedicated chart page's chart (5 Dec 2026): the family's one SeriesChart at full width, with
 * every interval the data honestly serves. Daily, weekly and monthly come from the same /api/chart
 * daily bars the dossier uses (completed by the screen's dated close); weekly and monthly candles
 * are those bars combined — first open, highest high, lowest low, last close. The 1-hour interval
 * is the Worker's one intraday feed (one month of Yahoo's 60-minute bars); the 4-hour interval is
 * four consecutive same-day 60-minute bars combined the same way, and the caption says so. No
 * other interval is offered: the source serves nothing finer, and candles are never built from
 * closes. The 52-week high and low are the screen's published fields, drawn as labelled levels. */

type IntervalId = 'daily' | 'weekly' | 'monthly' | 'h4' | 'h1';
const INTERVALS: readonly (readonly [IntervalId, string])[] = [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['h4', '4 hours'], ['h1', '1 hour']];
const WIN: Record<IntervalId, { counts: readonly number[]; def: number; unit: string }> = {
  daily: { counts: [66, 132, 252, 504], def: 252, unit: 'sessions' },
  weekly: { counts: [26, 52, 104], def: 104, unit: 'weeks' },
  monthly: { counts: [12, 24, 60], def: 60, unit: 'months' },
  h4: { counts: [20, 44], def: 44, unit: 'bars' },
  h1: { counts: [35, 77, 154], def: 77, unit: 'bars' },
};
const CAPTIONS: Record<IntervalId, string> = {
  daily: 'Daily bars · Yahoo Finance, delayed and unofficial, via Alpha — not an official NSE closing feed. Where Yahoo’s newest bar is still unfilled, the last close is the published screen’s, on the screen’s date.',
  weekly: 'Weekly candles are built from the same daily bars: the week’s first open, highest high, lowest low and last close. The latest week may still be in progress.',
  monthly: 'Monthly candles are built from the same daily bars: the month’s first open, highest high, lowest low and last close. The latest month may still be in progress.',
  h4: 'Each 4-hour candle combines four consecutive 60-minute bars of the same session day — first open, highest high, lowest low, last close. A day’s last bucket holds the day’s remaining bars. The source serves one month of 60-minute bars; that is the whole of this view.',
  h1: '60-minute bars · Yahoo Finance, delayed and unofficial, via Alpha. The source serves one month of them; that is the whole of this view.',
};
const fmt = (v: number) => '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (v: number) => new Date(v * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const pct = (v: number) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(2)}%`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (key: string) => { const m = /^(\d{4})-(\d{2})/.exec(key); return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : key; };

async function fetchFeed(sym: string, range: string, signal: AbortSignal): Promise<ChartFeed> {
  const r = await fetch(`/api/chart?s=${encodeURIComponent(sym)}&r=${range}`, { signal });
  if (!r.ok) throw Error('feed');
  const j = (await r.json()) as ChartFeed;
  if (!Array.isArray(j?.t) || !Array.isArray(j?.c) || j.t.length !== j.c.length) throw Error('feed');
  return j;
}

export default function ChartStudio({ sym, snapshotDay, price, priceAsOf, high52, low52 }: {
  sym: string; snapshotDay: string | null; price?: number | null; priceAsOf?: string | null; high52?: number | null; low52?: number | null;
}) {
  const [interval, setInterval] = useState<IntervalId>('daily');
  const [count, setCount] = useState<number>(WIN.daily.def);
  const [mode, setMode] = useState<ChartMode>('line');
  const [average, setAverage] = useState(true);
  const [ma200, setMa200] = useState(true);
  const [showRsi, setShowRsi] = useState(true);
  const [daily, setDaily] = useState<ChartFeed | null>(null);
  const [dailyErr, setDailyErr] = useState(false);
  const [intra, setIntra] = useState<ChartFeed | null>(null);
  const [intraState, setIntraState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [retry, setRetry] = useState(0);

  useEffect(() => { try { setMode(readChartView(window.localStorage).kind); } catch { /* restricted origin */ } }, []);
  const chooseMode = (m: ChartMode) => {
    setMode(m);
    try { const v = readChartView(window.localStorage); saveChartView(window.localStorage, chartView({ ...v, kind: m })); } catch { /* preference is optional */ }
  };
  useEffect(() => {
    const request = new AbortController();
    const timer = window.setTimeout(() => request.abort(), 12000);
    setDaily(null); setDailyErr(false);
    fetchFeed(sym, '2y', request.signal).then((j) => { if (!request.signal.aborted) setDaily(j); })
      .catch(() => { if (!request.signal.aborted) setDailyErr(true); })
      .finally(() => window.clearTimeout(timer));
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [sym, retry]);
  const intradayWanted = interval === 'h4' || interval === 'h1';
  /* The fetch is guarded by a liveness flag, not by the loading state: an earlier version keyed
   * the effect on that state, so setting it aborted the very fetch it had just started and the
   * intraday view hung on "Loading" forever. */
  useEffect(() => {
    if (!intradayWanted || intra) return;
    let live = true;
    setIntraState('loading');
    fetchFeed(sym, 'i1mo', new AbortController().signal).then((j) => { if (live) { setIntra(j); setIntraState('idle'); } })
      .catch(() => { if (live) setIntraState('error'); });
    return () => { live = false; };
  }, [intradayWanted, intra, sym, retry]);

  const feed = useMemo(() => withScreenClose(daily, price ?? null, priceAsOf ?? null), [daily, price, priceAsOf]);
  const intraSeries = useMemo(() => intradaySeries(intra), [intra]);

  const model = useMemo(() => {
    const levels: ChartLevel[] = [
      ...(typeof high52 === 'number' && Number.isFinite(high52) && high52 > 0 ? [{ value: high52, label: `52w high ${fmt(high52)}`, tone: 'ref' as const }] : []),
      ...(typeof low52 === 'number' && Number.isFinite(low52) && low52 > 0 ? [{ value: low52, label: `52w low ${fmt(low52)}`, tone: 'ref' as const }] : []),
    ];
    if (interval === 'h4' || interval === 'h1') {
      if (!intraSeries) return null;
      const bars = (interval === 'h1' ? intraSeries.hour : intraSeries.fourHour).slice(-count);
      if (bars.length < 2) return null;
      const closes = bars.map((b) => b.c);
      const overlays: ChartOverlay[] = average ? [{ label: '20-bar average', values: smaAt(closes, 20) }] : [];
      return {
        labels: bars.map((b) => intradayLabel(b.t)), values: closes,
        candles: bars.map((b) => ({ o: b.o, h: b.h, l: b.l, c: b.c })), overlays,
        rsi: showRsi ? sharedRsiAt(closes) : null, levels,
        lastText: `${fmt(closes[closes.length - 1])} · ${intradayLabel(bars[bars.length - 1].t)}`,
        changes: closes.length > 1 ? (closes[closes.length - 1] / closes[0] - 1) * 100 : null,
        rsiAbsence: `RSI needs 15 hourly closes in the window; this window has ${closes.length}. Widen the window.`,
        aria: `${sym} ${interval === 'h1' ? '1-hour' : '4-hour'} chart, ${bars.length} bars`,
      };
    }
    const period = interval;
    const all = chartBars(feed, snapshotDay, period);
    const bars = all.slice(-count);
    if (!bars.length) return null;
    const closes = bars.map((b) => b.close);
    const ma = average ? averageAt(all, 20).slice(-count) : [];
    let dailyMa: (number | null)[] = [];
    if (ma200) {
      const days = chartBars(feed, snapshotDay, 'daily');
      const avg = averageAt(days, 200);
      const map = new Map(days.map((d, i) => [d.t, avg[i]]));
      dailyMa = bars.map((b) => map.get(b.t) ?? null);
    }
    const overlays: ChartOverlay[] = [
      ...(average ? [{ label: '20-period average', values: ma }] : []),
      ...(ma200 ? [{ label: '200-day average', values: dailyMa }] : []),
    ];
    const last = bars[bars.length - 1];
    return {
      labels: bars.map((b) => (period === 'monthly' ? monthLabel(b.key) : day(b.t))), values: closes,
      candles: bars.map((b) => (b.candle ? { o: b.candle.open, h: b.candle.high, l: b.candle.low, c: b.close } : null)), overlays,
      rsi: showRsi ? rsiAt(all).slice(-count) : null, levels,
      lastText: `${fmt(last.close)} · ${day(last.t)}`,
      changes: bars.length > 1 ? (last.close / bars[0].close - 1) * 100 : null,
      rsiAbsence: `RSI needs 15 ${period} closes in the window; this window has ${closes.length}. Widen the window.`,
      aria: `${sym} ${period} chart, ${bars.length} bars through ${day(last.t)}`,
    };
  }, [interval, count, feed, snapshotDay, intraSeries, average, ma200, showRsi, high52, low52, sym]);

  const tone = model && model.values.length > 1 ? (model.values[model.values.length - 1] > model.values[0] ? 'up' : model.values[model.values.length - 1] < model.values[0] ? 'down' : 'flat') : 'plain';
  const loading = intradayWanted ? intraState === 'loading' || (!intra && intraState !== 'error') : !daily && !dailyErr;
  const failed = intradayWanted ? intraState === 'error' : dailyErr;
  const short = !loading && !failed && !model;
  return (
    <figure className="panel alpha-price cs-panel" aria-label={`Full price chart for ${sym}`}>
      <header className="ap-head">
        <div><p className="ap-label">Full chart · NSE</p><h2 className="t-heading">Price, every interval the data serves</h2></div>
        {/* The last-price block is rendered from the first paint — with the screen's published close
            while the bars load — so its arrival never pushes the controls down (CLS ≤ 0.01). */}
        <div className="ap-last">{model
          ? <><strong>{model.lastText.split(' · ')[0]}</strong><span className="asof">Last bar · {model.lastText.split(' · ').slice(1).join(' · ')}</span></>
          : typeof price === 'number' && Number.isFinite(price)
            ? <><strong>{fmt(price)}</strong><span className="asof">Screen close{priceAsOf ? ` · ${day(Date.parse(`${priceAsOf}T00:00:00Z`) / 1000)}` : ''}</span></>
            : <><strong>—</strong><span className="asof">Loading…</span></>}</div>
      </header>
      <div className="ap-controls">
        <div className="ap-switch" role="group" aria-label="Chart interval">{INTERVALS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={interval === id} onClick={() => { setInterval(id); setCount(WIN[id].def); }}>{label}</button>
        ))}</div>
        <label className="ap-range"><span>Window</span><select value={count} onChange={(e) => setCount(Number(e.target.value))}>{WIN[interval].counts.map((n) => <option key={n} value={n}>{n} {WIN[interval].unit}</option>)}</select></label>
      </div>
      {failed ? <div className="ap-message" role="status">This interval could not load. <button className="btn" type="button" onClick={() => { setIntraState('idle'); setIntra(null); setRetry((r) => r + 1); }}>Try again</button></div>
        : loading ? <p className="ap-message" role="status">Loading the chart…</p>
        : short ? <p className="ap-message" role="status">The source returned too few complete bars for this interval to draw. The other intervals stand as served.</p>
        : <>
          <SeriesChart labels={model.labels} values={model.values} seriesLabel="Close" candles={model.candles} mode={mode} onModeChange={chooseMode}
            overlays={model.overlays} rsi={model.rsi} rsiAbsence={model.rsiAbsence} levels={model.levels}
            formatValue={fmt} tone={tone} floorZero changePct ariaLabel={model.aria} />
          <div className="ap-foot">
            <label><input type="checkbox" checked={average} onChange={(e) => setAverage(e.target.checked)} /> 20-period average</label>
            {!intradayWanted && <label><input type="checkbox" checked={ma200} onChange={(e) => setMa200(e.target.checked)} /> 200-day MA</label>}
            <label><input type="checkbox" checked={showRsi} onChange={(e) => setShowRsi(e.target.checked)} /> RSI (14)</label>
            {model.changes != null && <span className="asof">Window change: {pct(model.changes)}</span>}
          </div>
        </>}
      <figcaption className="asof">{CAPTIONS[interval]} The 52-week high and low lines are the screen’s published fields. The averages and the RSI are computed from the bars drawn here, with the family’s one chart mathematics.</figcaption>
    </figure>
  );
}
