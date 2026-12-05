import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { areaSegments, lineSegments, valueDomain, type SeriesValue } from '../chart-series.ts';
import './series-chart.css';

/** The family's one chart (5 Dec 2026, AK's direction: the same chart on all three sites —
 *  TradingView's layout, simplified). A price or index line over a soft area — or, where the feed
 *  publishes real OHLC bars, candles — with moving-average overlays, an RSI(14) sub-panel sharing
 *  the time axis, reference levels drawn from published figures, markers for dated events on the
 *  series (a book's entry, a rule's exit), and a crosshair whose readout carries the date, the
 *  value, every average, the RSI and, in candle mode, the pointed bar's open/high/low/close.
 *  Mouse scrubs by hovering, touch by pressing and dragging, the keyboard by arrows — the readout
 *  is the same for all three.
 *
 *  The component computes nothing of its own: the caller passes the published series, the candles
 *  the feed itself published (never synthesised from closes — a bar without a valid candle is
 *  null and draws as line only), and the indicator series derived from them by packages/ui's
 *  chart-series (the family's one mathematics). A series the data does not support is passed as
 *  all-null and renders its designed absence — a sentence in the space the panel would have taken,
 *  never a fabricated line. Fixed geometry (viewBox + CSS heights reserved in series-chart.css)
 *  means the chart never moves the page. */

export interface ChartOverlay { label: string; values: SeriesValue[] }
/** One bar's published open/high/low/close (chart-series' OhlcBar satisfies this shape). */
export interface CandleShape { o: number; h: number; l: number; c: number }
export type ChartMode = 'line' | 'candles';
export interface ChartLevel { value: number; label: string; tone?: 'plain' | 'entry' | 'stop' | 'target' | 'ref' }
export interface ChartMarker { index: number; label: string; tone?: 'entry' | 'exit' | 'info' }
export interface SeriesChartProps {
  /** Per-bar readout label (a date for a daily chart, a time for a session chart). */
  labels: string[];
  /** The main series, aligned with labels; nulls break the line and are never interpolated. */
  values: SeriesValue[];
  seriesLabel: string;
  /** The feed's own OHLC bars, aligned with values; a null entry has no valid candle and draws
   *  nothing in candle mode. When any candle exists the Line/Candles toggle is offered. */
  candles?: readonly (CandleShape | null)[] | null;
  /** Controlled candle mode; omit to let the chart hold its own (defaultMode, then 'line'). */
  mode?: ChartMode;
  defaultMode?: ChartMode;
  onModeChange?: (m: ChartMode) => void;
  /** Published reference levels (a 52-week high, a book's stop): dashed lines counted in the
   *  domain, each labelled on the price axis. Never a hand-drawn line. */
  levels?: readonly ChartLevel[];
  /** Dated events on the series (an entry fill, an exit): a triangle at the bar, and the label
   *  joins the readout when the crosshair reaches that bar. */
  markers?: readonly ChartMarker[];
  /** A second published line on the same axis (Rulebook's benchmark). */
  compare?: { label: string; values: SeriesValue[] } | null;
  /** Moving-average overlays, computed by the caller from the same series (chart-series smaAt). */
  overlays?: ChartOverlay[];
  /** RSI(14) values aligned with the series, or null to have no RSI panel at all. An all-null
   *  array keeps the panel's space and states the absence (rsiAbsence). */
  rsi?: SeriesValue[] | null;
  rsiAbsence?: string;
  /** A dashed reference level (a session's previous close), drawn and counted in the domain. */
  prevClose?: number | null;
  /** Draw the zero line when zero falls inside the domain (a return curve's baseline). */
  zeroLine?: boolean;
  /** Epoch seconds per bar: when given, the horizontal axis is true time (a session chart);
   *  otherwise bars are evenly spaced (a daily chart). */
  times?: number[] | null;
  formatValue: (v: number) => string;
  /** Extra readout items at the pointed bar (a session's change against its previous close,
   *  a curve point's drawdown) — values from the same published series, formatted by the caller. */
  extra?: (i: number) => React.ReactNode;
  /** Main line colour: 'plain' (the ink line) or a direction against the series' own start. */
  tone?: 'plain' | 'up' | 'down' | 'flat';
  /** Prices never draw below zero; return/index series leave this off. */
  floorZero?: boolean;
  ariaLabel: string;
}

const W = 720, PH = 248, RH = 72;
const fin = (v: SeriesValue): v is number => typeof v === 'number' && Number.isFinite(v);

export default function SeriesChart(props: SeriesChartProps) {
  const { labels, values, compare, overlays = [], rsi, prevClose, times, formatValue, candles, levels = [], markers = [] } = props;
  const [sel, setSel] = useState<number | null>(null);
  const [innerMode, setInnerMode] = useState<ChartMode>(props.defaultMode ?? 'line');
  const plotRef = useRef<HTMLDivElement>(null);
  const n = values.length;
  const hasCandles = !!candles && candles.some((c) => c != null);
  const mode: ChartMode = (props.mode ?? innerMode) === 'candles' && hasCandles ? 'candles' : 'line';
  const setMode = (m: ChartMode) => { setInnerMode(m); props.onModeChange?.(m); };
  const lastIdx = useMemo(() => { for (let i = n - 1; i >= 0; i--) if (fin(values[i])) return i; return -1; }, [values, n]);
  const at = sel == null ? lastIdx : Math.min(sel, n - 1);

  const geo = useMemo(() => {
    const highs = candles ? candles.map((c) => c?.h ?? null) : [];
    const lows = candles ? candles.map((c) => c?.l ?? null) : [];
    const dom = valueDomain([values, compare?.values ?? [], ...overlays.map((o) => o.values), highs, lows], [prevClose, ...levels.map((l) => l.value)]);
    const lo = props.floorZero ? Math.max(0, dom.lo) : dom.lo, hi = dom.hi;
    const t0 = times && times.length ? times[0] : 0, t1 = times && times.length ? Math.max(times[times.length - 1], t0 + 1) : 1;
    const x = (i: number) => (times && times.length ? 4 + ((times[i] - t0) / (t1 - t0)) * (W - 8) : n < 2 ? W / 2 : 4 + (i / (n - 1)) * (W - 8));
    const y = (v: number) => PH - ((v - lo) / (hi - lo || 1)) * PH;
    const ry = (v: number) => RH - (v / 100) * RH;
    let slot = n > 1 ? (W - 8) / (n - 1) : W - 8;
    if (times && times.length && n > 1) { let g = Infinity; for (let i = 1; i < n; i++) { const d = x(i) - x(i - 1); if (d > 0 && d < g) g = d; } if (Number.isFinite(g)) slot = g; }
    return { lo, hi, x, y, ry, bodyW: Math.max(1.4, Math.min(26, slot * 0.62)) };
  }, [values, compare, overlays, prevClose, times, n, props.floorZero, candles, levels]);

  if (lastIdx < 0) return null;
  const { lo, hi, x, y, ry, bodyW } = geo;
  const mid = (hi + lo) / 2;
  const tone = props.tone ?? 'plain';
  const scrub = (clientX: number) => {
    const el = plotRef.current; if (!el || n < 1) return;
    const rect = el.getBoundingClientRect(); if (!rect.width) return;
    const px = ((clientX - rect.left) / rect.width) * W;
    if (times && times.length) {
      let best = 0, bd = Infinity;
      for (let i = 0; i < n; i++) { const d = Math.abs(x(i) - px); if (d < bd) { bd = d; best = i; } }
      setSel(best);
    } else setSel(Math.max(0, Math.min(n - 1, Math.round(((px - 4) / (W - 8)) * (n - 1)))));
  };
  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    if (e.type === 'pointermove' && e.pointerType === 'touch' && e.buttons === 0) return;
    scrub(e.clientX);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (at < 0) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); setSel(Math.max(0, at - 1)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setSel(Math.min(n - 1, at + 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setSel(0); }
    else if (e.key === 'End') { e.preventDefault(); setSel(n - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); setSel(null); }
  };
  const vAt = fin(values[at]) ? values[at] : null;
  const cAt = mode === 'candles' && candles ? candles[at] ?? null : null;
  const rsiAt = rsi && at >= 0 && fin(rsi[at]) ? rsi[at] : null;
  const rsiDrawn = !!rsi && rsi.some(fin);
  const marksAt = markers.filter((m) => m.index === at);
  /* Level chips sit on the price axis, de-collided: sorted by value, each pushed at least 7% of
   *  the panel below the one above it, so two close levels stay two readable labels. */
  const chips = (() => {
    const sorted = levels.filter((l) => Number.isFinite(l.value)).map((l) => ({ ...l, top: (1 - (l.value - lo) / (hi - lo || 1)) * 100 })).sort((a, b) => a.top - b.top);
    let prev = -Infinity;
    for (const c of sorted) { c.top = Math.max(c.top, prev + 7); prev = c.top; }
    return sorted;
  })();
  return (
    <div className="sc">
      <div className="sc-read" aria-live="polite">
        <b className="sc-read-when">{sel == null ? 'Last' : ''} {labels[at] ?? ''}</b>
        <span className="sc-read-item"><span className="sc-read-k">{props.seriesLabel}</span> <b>{vAt != null ? formatValue(vAt) : '—'}</b></span>
        {cAt && <>
          <span className="sc-read-item"><span className="sc-read-k">Open</span> <b>{formatValue(cAt.o)}</b></span>
          <span className="sc-read-item"><span className="sc-read-k">High</span> <b>{formatValue(cAt.h)}</b></span>
          <span className="sc-read-item"><span className="sc-read-k">Low</span> <b>{formatValue(cAt.l)}</b></span>
        </>}
        {compare && <span className="sc-read-item"><span className="sc-read-k">{compare.label}</span> <b>{fin(compare.values[at]) ? formatValue(compare.values[at]) : '—'}</b></span>}
        {overlays.map((o) => <span className="sc-read-item" key={o.label}><span className="sc-read-k">{o.label}</span> <b>{fin(o.values[at]) ? formatValue(o.values[at]) : '—'}</b></span>)}
        {rsi && <span className="sc-read-item"><span className="sc-read-k">RSI (14)</span> <b>{rsiAt != null ? rsiAt.toFixed(1) : '—'}</b></span>}
        {marksAt.map((m, i) => <span className="sc-read-item sc-read-mark" key={i}><b>{m.label}</b></span>)}
        {props.extra && <span className="sc-read-item">{props.extra(at)}</span>}
        {hasCandles && <span className="sc-mode" role="group" aria-label="Chart style">
          <button type="button" aria-pressed={mode === 'line'} onClick={() => setMode('line')}>Line</button>
          <button type="button" aria-pressed={mode === 'candles'} onClick={() => setMode('candles')}>Candles</button>
        </span>}
      </div>
      <div className="sc-panels" ref={plotRef} tabIndex={0} role="img" aria-label={props.ariaLabel}
        onPointerDown={onPointer} onPointerMove={onPointer} onPointerLeave={() => setSel(null)} onKeyDown={onKey}>
        <div className="sc-row">
          <div className="sc-plotwrap">
            <svg className="sc-svg" viewBox={`0 0 ${W} ${PH}`} preserveAspectRatio="none" aria-hidden="true">
              {[0, 0.25, 0.5, 0.75, 1].map((f) => <line className="sc-grid" key={f} x1="0" x2={W} y1={PH * f} y2={PH * f} vectorEffect="non-scaling-stroke" />)}
              {mode === 'line' && areaSegments(values, x, y, PH).map((d, i) => <polygon className={`sc-area tone-${tone}`} key={i} points={d} />)}
              {levels.map((l, i) => <line className={`sc-level lv-${l.tone ?? 'plain'}`} key={i} x1="0" x2={W} y1={y(l.value)} y2={y(l.value)} vectorEffect="non-scaling-stroke" />)}
              {prevClose != null && Number.isFinite(prevClose) && <line className="sc-prev" x1="0" x2={W} y1={y(prevClose)} y2={y(prevClose)} vectorEffect="non-scaling-stroke" />}
              {props.zeroLine && lo < 0 && hi > 0 && <line className="sc-zero" x1="0" x2={W} y1={y(0)} y2={y(0)} vectorEffect="non-scaling-stroke" />}
              {compare && lineSegments(compare.values, x, y).map((d, i) => <polyline className="sc-compare" key={i} points={d} vectorEffect="non-scaling-stroke" />)}
              {mode === 'candles' && candles ? candles.map((cd, i) => cd == null ? null : (
                <g className={`sc-candle ${cd.c >= cd.o ? 'cd-up' : 'cd-down'}`} key={i}>
                  <line x1={x(i)} x2={x(i)} y1={y(cd.h)} y2={y(cd.l)} vectorEffect="non-scaling-stroke" />
                  <rect x={x(i) - bodyW / 2} width={bodyW} y={y(Math.max(cd.o, cd.c))} height={Math.max(1.2, Math.abs(y(cd.o) - y(cd.c)))} />
                </g>
              )) : lineSegments(values, x, y).map((d, i) => <polyline className={`sc-line tone-${tone}`} key={i} points={d} vectorEffect="non-scaling-stroke" />)}
              {overlays.map((o, oi) => lineSegments(o.values, x, y).map((d, i) => <polyline className={`sc-ma sc-ma-${oi % 3}`} key={`${oi}-${i}`} points={d} vectorEffect="non-scaling-stroke" />))}
              {markers.map((m, i) => {
                const cd = candles?.[m.index] ?? null;
                const base = m.tone === 'exit' ? (cd ? cd.h : values[m.index]) : (cd ? cd.l : values[m.index]);
                if (typeof base !== 'number' || !Number.isFinite(base)) return null;
                const cx = x(m.index), cy = y(base) + (m.tone === 'exit' ? -7 : 7);
                const pts = m.tone === 'exit' ? `${cx},${cy + 6} ${cx - 4.5},${cy - 2} ${cx + 4.5},${cy - 2}` : `${cx},${cy - 6} ${cx - 4.5},${cy + 2} ${cx + 4.5},${cy + 2}`;
                return <polygon className={`sc-marker mk-${m.tone ?? 'info'}`} key={i} points={pts} />;
              })}
              {at >= 0 && vAt != null && <>
                <line className="sc-guide" x1={x(at)} x2={x(at)} y1="0" y2={PH} vectorEffect="non-scaling-stroke" />
                <line className="sc-guide" x1="0" x2={W} y1={y(vAt)} y2={y(vAt)} vectorEffect="non-scaling-stroke" />
                <circle className={`sc-dot tone-${tone}`} cx={x(at)} cy={y(vAt)} r="4" />
                {compare && fin(compare.values[at]) && <circle className="sc-dot-compare" cx={x(at)} cy={y(compare.values[at])} r="3.5" />}
              </>}
            </svg>
            {chips.map((l, i) => <span className={`sc-lvchip lv-${l.tone ?? 'plain'}`} key={i} style={{ top: `${Math.min(97, Math.max(3, l.top))}%` }}>{l.label}</span>)}
          </div>
          <div className="sc-axis" aria-hidden="true"><span>{formatValue(hi)}</span><span>{formatValue(mid)}</span><span>{formatValue(lo)}</span></div>
        </div>
        {rsi && <div className="sc-row sc-rsi-row">
          {rsiDrawn ? <svg className="sc-svg sc-rsi-svg" viewBox={`0 0 ${W} ${RH}`} preserveAspectRatio="none" aria-hidden="true">
            <rect className="sc-rsi-band" x="0" width={W} y={ry(70)} height={ry(30) - ry(70)} />
            <line className="sc-grid" x1="0" x2={W} y1={ry(70)} y2={ry(70)} vectorEffect="non-scaling-stroke" />
            <line className="sc-grid" x1="0" x2={W} y1={ry(30)} y2={ry(30)} vectorEffect="non-scaling-stroke" />
            {lineSegments(rsi, x, ry).map((d, i) => <polyline className="sc-rsi-line" key={i} points={d} vectorEffect="non-scaling-stroke" />)}
            {at >= 0 && <line className="sc-guide" x1={x(at)} x2={x(at)} y1="0" y2={RH} vectorEffect="non-scaling-stroke" />}
            {at >= 0 && rsiAt != null && <circle className="sc-dot-rsi" cx={x(at)} cy={ry(rsiAt)} r="3.5" />}
          </svg> : <p className="sc-rsi-absence">{props.rsiAbsence ?? 'RSI (14) is not available for this series.'}</p>}
          <div className="sc-axis sc-axis-rsi" aria-hidden="true"><span>100</span><span>50</span><span>0</span></div>
        </div>}
      </div>
      <div className="sc-foot">
        <span>{labels[0] ?? ''}</span>
        <span className="sc-legend" aria-hidden="true">
          <span className="sc-chip"><i className={`sc-sw tone-${tone}`}></i>{props.seriesLabel}</span>
          {compare && <span className="sc-chip"><i className="sc-sw sw-compare"></i>{compare.label}</span>}
          {overlays.map((o, oi) => <span className="sc-chip" key={o.label}><i className={`sc-sw sw-ma-${oi % 3}`}></i>{o.label}</span>)}
          {markers.some((m) => m.tone === 'entry') && <span className="sc-chip"><i className="sc-sw sw-mk-entry"></i>Entry</span>}
          {markers.some((m) => m.tone === 'exit') && <span className="sc-chip"><i className="sc-sw sw-mk-exit"></i>Exit</span>}
          {rsiDrawn && <span className="sc-chip"><i className="sc-sw sw-rsi"></i>RSI (14)</span>}
        </span>
        <span>{labels[n - 1] ?? ''}</span>
      </div>
    </div>
  );
}
