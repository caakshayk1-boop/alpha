import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { areaSegments, lineSegments, valueDomain, type SeriesValue } from '../chart-series.ts';
import './series-chart.css';

/** The family's one chart (5 Dec 2026, AK's direction: the same chart on all three sites —
 *  TradingView's layout, simplified). A price or index line over a soft area, moving-average
 *  overlays, an RSI(14) sub-panel sharing the time axis, and a crosshair whose readout carries
 *  the date, the value, every average and the RSI at the pointed bar. Mouse scrubs by hovering,
 *  touch by pressing and dragging, the keyboard by arrows — the readout is the same for all three.
 *
 *  The component computes nothing of its own: the caller passes the published series and the
 *  indicator series derived from it by packages/ui's chart-series (the family's one mathematics).
 *  A series the data does not support is passed as all-null and renders its designed absence —
 *  a sentence in the space the panel would have taken, never a fabricated line. Fixed geometry
 *  (viewBox + CSS heights reserved in series-chart.css) means the chart never moves the page. */

export interface ChartOverlay { label: string; values: SeriesValue[] }
export interface SeriesChartProps {
  /** Per-bar readout label (a date for a daily chart, a time for a session chart). */
  labels: string[];
  /** The main series, aligned with labels; nulls break the line and are never interpolated. */
  values: SeriesValue[];
  seriesLabel: string;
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
  const { labels, values, compare, overlays = [], rsi, prevClose, times, formatValue } = props;
  const [sel, setSel] = useState<number | null>(null);
  const plotRef = useRef<HTMLDivElement>(null);
  const n = values.length;
  const lastIdx = useMemo(() => { for (let i = n - 1; i >= 0; i--) if (fin(values[i])) return i; return -1; }, [values, n]);
  const at = sel == null ? lastIdx : Math.min(sel, n - 1);

  const geo = useMemo(() => {
    const dom = valueDomain([values, compare?.values ?? [], ...overlays.map((o) => o.values)], [prevClose]);
    const lo = props.floorZero ? Math.max(0, dom.lo) : dom.lo, hi = dom.hi;
    const t0 = times && times.length ? times[0] : 0, t1 = times && times.length ? Math.max(times[times.length - 1], t0 + 1) : 1;
    const x = (i: number) => (times && times.length ? 4 + ((times[i] - t0) / (t1 - t0)) * (W - 8) : n < 2 ? W / 2 : 4 + (i / (n - 1)) * (W - 8));
    const y = (v: number) => PH - ((v - lo) / (hi - lo || 1)) * PH;
    const ry = (v: number) => RH - (v / 100) * RH;
    return { lo, hi, x, y, ry };
  }, [values, compare, overlays, prevClose, times, n, props.floorZero]);

  if (lastIdx < 0) return null;
  const { lo, hi, x, y, ry } = geo;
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
  const rsiAt = rsi && at >= 0 && fin(rsi[at]) ? rsi[at] : null;
  const rsiDrawn = !!rsi && rsi.some(fin);
  return (
    <div className="sc">
      <div className="sc-read" aria-live="polite">
        <b className="sc-read-when">{sel == null ? 'Last' : ''} {labels[at] ?? ''}</b>
        <span className="sc-read-item"><span className="sc-read-k">{props.seriesLabel}</span> <b>{vAt != null ? formatValue(vAt) : '—'}</b></span>
        {compare && <span className="sc-read-item"><span className="sc-read-k">{compare.label}</span> <b>{fin(compare.values[at]) ? formatValue(compare.values[at]) : '—'}</b></span>}
        {overlays.map((o) => <span className="sc-read-item" key={o.label}><span className="sc-read-k">{o.label}</span> <b>{fin(o.values[at]) ? formatValue(o.values[at]) : '—'}</b></span>)}
        {rsi && <span className="sc-read-item"><span className="sc-read-k">RSI (14)</span> <b>{rsiAt != null ? rsiAt.toFixed(1) : '—'}</b></span>}
        {props.extra && <span className="sc-read-item">{props.extra(at)}</span>}
      </div>
      <div className="sc-panels" ref={plotRef} tabIndex={0} role="img" aria-label={props.ariaLabel}
        onPointerDown={onPointer} onPointerMove={onPointer} onPointerLeave={() => setSel(null)} onKeyDown={onKey}>
        <div className="sc-row">
          <svg className="sc-svg" viewBox={`0 0 ${W} ${PH}`} preserveAspectRatio="none" aria-hidden="true">
            {[0, 0.25, 0.5, 0.75, 1].map((f) => <line className="sc-grid" key={f} x1="0" x2={W} y1={PH * f} y2={PH * f} vectorEffect="non-scaling-stroke" />)}
            {areaSegments(values, x, y, PH).map((d, i) => <polygon className={`sc-area tone-${tone}`} key={i} points={d} />)}
            {prevClose != null && Number.isFinite(prevClose) && <line className="sc-prev" x1="0" x2={W} y1={y(prevClose)} y2={y(prevClose)} vectorEffect="non-scaling-stroke" />}
            {props.zeroLine && lo < 0 && hi > 0 && <line className="sc-zero" x1="0" x2={W} y1={y(0)} y2={y(0)} vectorEffect="non-scaling-stroke" />}
            {compare && lineSegments(compare.values, x, y).map((d, i) => <polyline className="sc-compare" key={i} points={d} vectorEffect="non-scaling-stroke" />)}
            {overlays.map((o, oi) => lineSegments(o.values, x, y).map((d, i) => <polyline className={`sc-ma sc-ma-${oi % 3}`} key={`${oi}-${i}`} points={d} vectorEffect="non-scaling-stroke" />))}
            {lineSegments(values, x, y).map((d, i) => <polyline className={`sc-line tone-${tone}`} key={i} points={d} vectorEffect="non-scaling-stroke" />)}
            {at >= 0 && vAt != null && <>
              <line className="sc-guide" x1={x(at)} x2={x(at)} y1="0" y2={PH} vectorEffect="non-scaling-stroke" />
              <line className="sc-guide" x1="0" x2={W} y1={y(vAt)} y2={y(vAt)} vectorEffect="non-scaling-stroke" />
              <circle className={`sc-dot tone-${tone}`} cx={x(at)} cy={y(vAt)} r="4" />
              {compare && fin(compare.values[at]) && <circle className="sc-dot-compare" cx={x(at)} cy={y(compare.values[at])} r="3.5" />}
            </>}
          </svg>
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
          {rsiDrawn && <span className="sc-chip"><i className="sc-sw sw-rsi"></i>RSI (14)</span>}
        </span>
        <span>{labels[n - 1] ?? ''}</span>
      </div>
    </div>
  );
}
