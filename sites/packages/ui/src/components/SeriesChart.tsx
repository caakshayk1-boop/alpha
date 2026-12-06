import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { areaSegments, layerOn, lineSegments, parseLayerPrefs, valueDomain, type SeriesValue } from '../chart-series.ts';
import { readStored, saveVerified } from '../storage.mjs';
import './series-chart.css';

/** The family's one chart (5 Dec 2026; charts v2 design pass, same day — AK: sharper, cleaner,
 *  unmistakably ours). A price or index line over a fading area — or, where the feed publishes
 *  real OHLC bars, candles — with moving-average overlays, an RSI(14) sub-panel sharing the time
 *  axis, reference levels drawn from published figures, markers for dated events on the series
 *  (a book's entry, a rule's exit), and a crosshair whose readout carries the date, the value,
 *  every average, the RSI and, in candle mode, the pointed bar's open/high/low/close.
 *  Mouse scrubs by hovering, touch by pressing and dragging, the keyboard by arrows — the readout
 *  is the same for all three.
 *
 *  Charts v2 (the design, stated once): the mathematics is untouched — the caller passes the
 *  published series and the indicators derived by packages/ui's chart-series (the family's one
 *  mathematics), and the domain is valueDomain's, exactly as before. What changed is the drawing:
 *  - Measured geometry. The first paint uses the reserved 720×248 box (fixed CSS heights mean the
 *    chart never moves the page); on mount the plot is measured and the viewBox becomes the
 *    element's own pixel size, so the scale is 1:1 — strokes are true hairlines, the scrub dot is
 *    a circle not an ellipse, candle bodies are true pixel widths, at every width and density.
 *  - One decision line. The readout's main line carries only the date, the value (in candle mode
 *    the bar's O/H/L/C), the bar's change against the previous bar — signed, in the series' own
 *    units, with its word (up / down / flat), and a percentage too where the caller says the
 *    series is a price (changePct) — plus any marker that falls on the pointed bar. The averages,
 *    the comparison line, the RSI and the caller's extras move to a quiet sub-line beneath it.
 *  - Less ink. No grid but one dotted midline (the frame and the axis labels carry the scale);
 *    the crosshair is a single vertical hairline (the readout carries the value); the legend keys
 *    only what the readout does not already name (the comparison, the averages, the markers, RSI).
 *  - The signature. The last value wears a filled pill on the price axis in the series' tone,
 *    with a dotted last line across the plot at its height, and the area under a line fades from
 *    the tone colour to nothing. Quiet, and the same on all three sites.
 *  - Colours route through chart variables: --chart-line / --chart-up / --chart-down /
 *    --chart-accent / --chart-compare / --chart-ma / --chart-grid, each falling back to the
 *    family token the chart has always used, so a site palette can dress the chart by setting
 *    the --chart-* variables alone.
 *  A series the data does not support is passed as all-null and renders its designed absence —
 *  a sentence in the space the panel would have taken, never a fabricated line.
 *
 *  Layers (6 Dec 2026, DESIGN.md §8.7 — AK: charts clean, with options): the resting chart is
 *  the price, the axes and the last-value pill, nothing else. Every additional element the
 *  caller passes — each average, the RSI panel, the comparison, the levels, the markers, the
 *  previous-close line — is a layer behind the chart's one Options control, each switchable on
 *  its own, the choices kept per site under layersKey. Indicators default off on every surface;
 *  a caller names in defaultLayers only the elements that are its surface's published subject.
 *  A hidden layer leaves the domain too: the axis is the drawn series' own, never stretched by
 *  an element that is not drawn. Turning every layer off returns the chart to the clean
 *  default, exactly. */

export interface ChartOverlay { label: string; values: SeriesValue[]; /** Stable layer id for the
   *  Options control and the kept choice; defaults to one derived from the label. */ id?: string }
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
  /** The pointed bar's change may also carry a percentage (a price series). Off for series whose
   *  own unit is already a rate or a multiple (a return curve, a running R total), where a
   *  percentage of the value would misstate the change. */
  changePct?: boolean;
  /** Extra readout items at the pointed bar (a session's change against its previous close,
   *  a curve point's drawdown) — values from the same published series, formatted by the caller. */
  extra?: (i: number) => React.ReactNode;
  /** Layers (DESIGN.md §8.7): the ids of the optional elements drawn before the reader has
   *  kept a choice of their own. Indicators are never in this list; only a surface's published
   *  subject is (a book chart's 'levels' and 'markers', a curve's 'compare'). Layer ids: each
   *  overlay's id (or `ma:<label>`), 'rsi', 'compare', 'levels', 'markers', 'prevclose'. */
  defaultLayers?: readonly string[];
  /** The per-site localStorage key the reader's layer choices are kept under (the inventory's
   *  chart-layers keys). Omit it and the choices last for the page only. */
  layersKey?: string;
  /** The Options label for the reference levels as a group (default 'Reference levels'). */
  levelsLabel?: string;
  /** The Options label for the event markers as a group (default 'Events'). */
  markersLabel?: string;
  /** Main line colour: 'plain' (the ink line) or a direction against the series' own start. */
  tone?: 'plain' | 'up' | 'down' | 'flat';
  /** Prices never draw below zero; return/index series leave this off. */
  floorZero?: boolean;
  ariaLabel: string;
}

/* The reserved first-paint box; after mount the measured size replaces it (see the header). */
const DW = 720, DH = 248, DRH = 72;
const fin = (v: SeriesValue): v is number => typeof v === 'number' && Number.isFinite(v);
/* A hairline sits on a pixel boundary, not across two: horizontal rules and the crosshair are
 *  placed at half-pixel coordinates so a 1px stroke renders at full strength. */
const crisp = (v: number) => Math.round(v - 0.5) + 0.5;

export default function SeriesChart(props: SeriesChartProps) {
  const { labels, values, compare, overlays = [], rsi, prevClose, times, formatValue, candles, levels = [], markers = [] } = props;
  const [sel, setSel] = useState<number | null>(null);
  const [innerMode, setInnerMode] = useState<ChartMode>(props.defaultMode ?? 'line');
  const [plot, setPlot] = useState({ w: DW, h: DH });
  const [rsiPlot, setRsiPlot] = useState({ w: DW, h: DRH });
  /* Layers (§8.7): the optional elements this chart was given, each with its Options label.
   *  prefs is the reader's kept choice (null until storage has been read, and on surfaces
   *  without a layersKey); layerOn falls back to the surface's defaults until a choice exists. */
  const layerOptions = [
    ...overlays.map((o) => ({ id: o.id ?? `ma:${o.label}`, label: o.label })),
    ...(compare ? [{ id: 'compare', label: compare.label }] : []),
    ...(levels.length ? [{ id: 'levels', label: props.levelsLabel ?? 'Reference levels' }] : []),
    ...(markers.length ? [{ id: 'markers', label: props.markersLabel ?? 'Events' }] : []),
    ...(prevClose != null ? [{ id: 'prevclose', label: 'Previous close' }] : []),
    ...(rsi ? [{ id: 'rsi', label: 'RSI (14)' }] : []),
  ];
  const [prefs, setPrefs] = useState<Record<string, boolean> | null>(null);
  const [optsOpen, setOptsOpen] = useState(false);
  useEffect(() => {
    if (!props.layersKey) return;
    try { setPrefs(parseLayerPrefs(readStored(props.layersKey, window.localStorage), layerOptions.map((o) => o.id))); } catch { /* restricted origin: the defaults stand */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the layer ids are fixed by the caller's props for the life of the chart
  }, [props.layersKey]);
  const layerVisible = (id: string) => layerOn(prefs, props.defaultLayers ?? [], id);
  const toggleLayer = (id: string, v: boolean) => {
    const next: Record<string, boolean> = {};
    for (const o of layerOptions) next[o.id] = o.id === id ? v : layerVisible(o.id);
    setPrefs(next);
    if (props.layersKey) { try { saveVerified(props.layersKey, JSON.stringify({ version: 1, layers: next }), window.localStorage); } catch { /* preference is optional; the chart stays interactive */ } }
  };
  const visOverlays = overlays.filter((o) => layerVisible(o.id ?? `ma:${o.label}`));
  const visCompare = compare && layerVisible('compare') ? compare : null;
  const visLevels = layerVisible('levels') ? levels : [];
  const visMarkers = layerVisible('markers') ? markers : [];
  const visPrev = prevClose != null && layerVisible('prevclose') ? prevClose : null;
  const visRsi = rsi && layerVisible('rsi') ? rsi : null;
  const svgRef = useRef<SVGSVGElement>(null);
  const rsiSvgRef = useRef<SVGSVGElement>(null);
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const n = values.length;
  const hasCandles = !!candles && candles.some((c) => c != null);
  const mode: ChartMode = (props.mode ?? innerMode) === 'candles' && hasCandles ? 'candles' : 'line';
  const setMode = (m: ChartMode) => { setInnerMode(m); props.onModeChange?.(m); };
  const lastIdx = useMemo(() => { for (let i = n - 1; i >= 0; i--) if (fin(values[i])) return i; return -1; }, [values, n]);
  const at = sel == null ? lastIdx : Math.min(sel, n - 1);

  /* Measured geometry: observe both plots; when a plot's CSS size changes, adopt it (rounded)
   *  as the viewBox so the drawing scale is 1:1. The elements' CSS size never depends on the
   *  viewBox, so this cannot loop. */
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const watch = (el: SVGSVGElement | null, set: (s: { w: number; h: number }) => void) => {
      if (!el) return undefined;
      const ro = new ResizeObserver(() => {
        const r = el.getBoundingClientRect();
        const w = Math.round(r.width), h = Math.round(r.height);
        if (w > 0 && h > 0) set((p) => (p.w === w && p.h === h ? p : { w, h }));
      });
      ro.observe(el);
      return ro;
    };
    const a = watch(svgRef.current, setPlot);
    const b = watch(rsiSvgRef.current, setRsiPlot);
    return () => { a?.disconnect(); b?.disconnect(); };
  }, [visRsi != null]);

  const W = plot.w, PH = plot.h;
  const geo = useMemo(() => {
    const highs = candles ? candles.map((c) => c?.h ?? null) : [];
    const lows = candles ? candles.map((c) => c?.l ?? null) : [];
    const dom = valueDomain([values, visCompare?.values ?? [], ...visOverlays.map((o) => o.values), highs, lows], [visPrev, ...visLevels.map((l) => l.value)]);
    const lo = props.floorZero ? Math.max(0, dom.lo) : dom.lo, hi = dom.hi;
    const t0 = times && times.length ? times[0] : 0, t1 = times && times.length ? Math.max(times[times.length - 1], t0 + 1) : 1;
    const x = (i: number) => (times && times.length ? 6 + ((times[i] - t0) / (t1 - t0)) * (W - 12) : n < 2 ? W / 2 : 6 + (i / (n - 1)) * (W - 12));
    const y = (v: number) => PH - ((v - lo) / (hi - lo || 1)) * PH;
    const ry = (v: number) => rsiPlot.h - (v / 100) * rsiPlot.h;
    let slot = n > 1 ? (W - 12) / (n - 1) : W - 12;
    if (times && times.length && n > 1) { let g = Infinity; for (let i = 1; i < n; i++) { const d = x(i) - x(i - 1); if (d > 0 && d < g) g = d; } if (Number.isFinite(g)) slot = g; }
    return { lo, hi, x, y, ry, bodyW: Math.max(1.5, Math.min(22, slot * 0.62)) };
  }, [values, visCompare, visOverlays, visPrev, times, n, props.floorZero, candles, visLevels, W, PH, rsiPlot.h]);

  if (lastIdx < 0) return null;
  const { lo, hi, x, y, ry, bodyW } = geo;
  const mid = (hi + lo) / 2;
  const tone = props.tone ?? 'plain';
  const scrub = (clientX: number) => {
    const el = svgRef.current; if (!el || n < 1) return;
    const rect = el.getBoundingClientRect(); if (!rect.width) return;
    const px = ((clientX - rect.left) / rect.width) * W;
    if (times && times.length) {
      let best = 0, bd = Infinity;
      for (let i = 0; i < n; i++) { const d = Math.abs(x(i) - px); if (d < bd) { bd = d; best = i; } }
      setSel(best);
    } else setSel(Math.max(0, Math.min(n - 1, Math.round(((px - 6) / (W - 12)) * (n - 1)))));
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
  const lastVal = fin(values[lastIdx]) ? values[lastIdx] : null;
  const cAt = mode === 'candles' && candles ? candles[at] ?? null : null;
  const rsiAt = visRsi && at >= 0 && fin(visRsi[at]) ? visRsi[at] : null;
  const rsiDrawn = !!visRsi && visRsi.some(fin);
  const marksAt = visMarkers.filter((m) => m.index === at);
  /* The pointed bar's change against the previous drawn bar: signed, in the series' own units
   *  (the caller's formatValue, its own sign stripped so the chip carries exactly one), with its
   *  word; a percentage joins it only where the caller marks the series a price (changePct). */
  const change = (() => {
    if (vAt == null) return null;
    let p = -1;
    for (let i = at - 1; i >= 0; i--) if (fin(values[i])) { p = i; break; }
    if (p < 0) return null;
    const prev = values[p] as number;
    const d = vAt - prev;
    const dir = d > 0 ? 'up' : d < 0 ? 'down' : 'flat';
    const abs = formatValue(Math.abs(d)).replace(/^[+−-]/, '');
    const pct = props.changePct && prev !== 0 ? ` (${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs((d / prev) * 100).toFixed(2)}%)` : '';
    return { dir, text: `${d > 0 ? '+' : d < 0 ? '−' : ''}${abs}${pct}`, word: dir };
  })();
  const hasSub = !!visCompare || visOverlays.length > 0 || !!visRsi || !!props.extra;
  /* Level chips sit on the price axis, de-collided: sorted by value, each pushed at least 7% of
   *  the panel below the one above it, so two close levels stay two readable labels. */
  const chips = (() => {
    const sorted = visLevels.filter((l) => Number.isFinite(l.value)).map((l) => ({ ...l, top: (1 - (l.value - lo) / (hi - lo || 1)) * 100 })).sort((a, b) => a.top - b.top);
    let prev = -Infinity;
    for (const c of sorted) { c.top = Math.max(c.top, prev + 7); prev = c.top; }
    /* The last-value pill sits exactly at the last value; a chip the de-collision left within
     *  a chip-height of it moves below it, so the two never print over each other (a chip is a
     *  label and may travel, the pill is the value and may not). */
    if (lastVal != null) {
      const pillTop = (1 - (lastVal - lo) / (hi - lo || 1)) * 100;
      for (const c of sorted) if (Math.abs(c.top - pillTop) < 7) c.top = pillTop + 7;
    }
    return sorted;
  })();
  return (
    <div className={`sc tone-${tone}`}>
      <div className="sc-read" aria-live="polite">
        <div className="sc-read-main">
          <b className="sc-read-when">{sel == null ? 'Last' : ''} {labels[at] ?? ''}</b>
          <span className="sc-read-item sc-read-val"><span className="sc-read-k">{props.seriesLabel}</span> <b>{vAt != null ? formatValue(vAt) : '—'}</b></span>
          {change && <span className={`sc-change ch-${change.dir}`}><b>{change.text}</b> {change.word}</span>}
          {cAt && <>
            <span className="sc-read-item"><span className="sc-read-k">Open</span> <b>{formatValue(cAt.o)}</b></span>
            <span className="sc-read-item"><span className="sc-read-k">High</span> <b>{formatValue(cAt.h)}</b></span>
            <span className="sc-read-item"><span className="sc-read-k">Low</span> <b>{formatValue(cAt.l)}</b></span>
          </>}
          {marksAt.map((m, i) => <span className="sc-read-item sc-read-mark" key={i}><b>{m.label}</b></span>)}
          {(hasCandles || layerOptions.length > 0) && <span className="sc-tools">
            {layerOptions.length > 0 && <button type="button" className="sc-opts-btn" aria-expanded={optsOpen} aria-controls={`sc-opts-${gid}`} onClick={() => setOptsOpen((o) => !o)}>Options</button>}
            {hasCandles && <span className="sc-mode" role="group" aria-label="Chart style">
              <button type="button" aria-pressed={mode === 'line'} onClick={() => setMode('line')}>Line</button>
              <button type="button" aria-pressed={mode === 'candles'} onClick={() => setMode('candles')}>Candles</button>
            </span>}
          </span>}
        </div>
        {hasSub && <div className="sc-read-sub">
          {visCompare && <span className="sc-read-item"><span className="sc-read-k">{visCompare.label}</span> <b>{fin(visCompare.values[at]) ? formatValue(visCompare.values[at]) : '—'}</b></span>}
          {visOverlays.map((o) => <span className="sc-read-item" key={o.label}><span className="sc-read-k">{o.label}</span> <b>{fin(o.values[at]) ? formatValue(o.values[at]) : '—'}</b></span>)}
          {visRsi && <span className="sc-read-item"><span className="sc-read-k">RSI (14)</span> <b>{rsiAt != null ? rsiAt.toFixed(1) : '—'}</b></span>}
          {props.extra && <span className="sc-read-item">{props.extra(at)}</span>}
        </div>}
      </div>
      {optsOpen && layerOptions.length > 0 && <div className="sc-opts" id={`sc-opts-${gid}`} role="group" aria-label="Chart options">
        {layerOptions.map((o) => <label className="sc-opt" key={o.id}>
          <input type="checkbox" checked={layerVisible(o.id)} onChange={(e) => toggleLayer(o.id, e.target.checked)} />
          <span>{o.label}</span>
        </label>)}
      </div>}
      <div className="sc-panels" tabIndex={0} role="img" aria-label={props.ariaLabel}
        onPointerDown={onPointer} onPointerMove={onPointer} onPointerLeave={() => setSel(null)} onKeyDown={onKey}>
        <div className="sc-row">
          <div className="sc-plotwrap">
            <svg className="sc-svg" ref={svgRef} viewBox={`0 0 ${W} ${PH}`} preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id={`scfade-${gid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop className="sc-stop-a" offset="0" />
                  <stop className="sc-stop-b" offset="1" />
                </linearGradient>
              </defs>
              <line className="sc-grid" x1="0" x2={W} y1={crisp(y(mid))} y2={crisp(y(mid))} vectorEffect="non-scaling-stroke" />
              {mode === 'line' && areaSegments(values, x, y, PH).map((d, i) => <polygon className="sc-area" key={i} points={d} fill={`url(#scfade-${gid})`} />)}
              {visLevels.map((l, i) => <line className={`sc-level lv-${l.tone ?? 'plain'}`} key={i} x1="0" x2={W} y1={crisp(y(l.value))} y2={crisp(y(l.value))} vectorEffect="non-scaling-stroke" />)}
              {visPrev != null && Number.isFinite(visPrev) && <line className="sc-prev" x1="0" x2={W} y1={crisp(y(visPrev))} y2={crisp(y(visPrev))} vectorEffect="non-scaling-stroke" />}
              {props.zeroLine && lo < 0 && hi > 0 && <line className="sc-zero" x1="0" x2={W} y1={crisp(y(0))} y2={crisp(y(0))} vectorEffect="non-scaling-stroke" />}
              {lastVal != null && <line className="sc-lastline" x1="0" x2={W} y1={crisp(y(lastVal))} y2={crisp(y(lastVal))} vectorEffect="non-scaling-stroke" />}
              {visCompare && lineSegments(visCompare.values, x, y).map((d, i) => <polyline className="sc-compare" key={i} points={d} vectorEffect="non-scaling-stroke" />)}
              {mode === 'candles' && candles ? candles.map((cd, i) => cd == null ? null : (
                <g className={`sc-candle ${cd.c >= cd.o ? 'cd-up' : 'cd-down'}`} key={i}>
                  <line x1={crisp(x(i))} x2={crisp(x(i))} y1={y(cd.h)} y2={y(cd.l)} vectorEffect="non-scaling-stroke" />
                  <rect x={crisp(x(i)) - bodyW / 2} width={bodyW} y={y(Math.max(cd.o, cd.c))} height={Math.max(1.2, Math.abs(y(cd.o) - y(cd.c)))} />
                </g>
              )) : lineSegments(values, x, y).map((d, i) => <polyline className={`sc-line tone-${tone}`} key={i} points={d} vectorEffect="non-scaling-stroke" />)}
              {visOverlays.map((o, oi) => lineSegments(o.values, x, y).map((d, i) => <polyline className={`sc-ma sc-ma-${oi % 3}`} key={`${oi}-${i}`} points={d} vectorEffect="non-scaling-stroke" />))}
              {visMarkers.map((m, i) => {
                const cd = candles?.[m.index] ?? null;
                const base = m.tone === 'exit' ? (cd ? cd.h : values[m.index]) : (cd ? cd.l : values[m.index]);
                if (typeof base !== 'number' || !Number.isFinite(base)) return null;
                const cx = x(m.index), cy = y(base) + (m.tone === 'exit' ? -7 : 7);
                const pts = m.tone === 'exit' ? `${cx},${cy + 6} ${cx - 4.5},${cy - 2} ${cx + 4.5},${cy - 2}` : `${cx},${cy - 6} ${cx - 4.5},${cy + 2} ${cx + 4.5},${cy + 2}`;
                return <polygon className={`sc-marker mk-${m.tone ?? 'info'}`} key={i} points={pts} />;
              })}
              {sel != null && at >= 0 && vAt != null && <>
                <line className="sc-guide" x1={crisp(x(at))} x2={crisp(x(at))} y1="0" y2={PH} vectorEffect="non-scaling-stroke" />
                <circle className={`sc-dot tone-${tone}`} cx={x(at)} cy={y(vAt)} r="4" />
                {visCompare && fin(visCompare.values[at]) && <circle className="sc-dot-compare" cx={x(at)} cy={y(visCompare.values[at])} r="3" />}
              </>}
              {sel == null && lastVal != null && <circle className={`sc-dot tone-${tone}`} cx={x(lastIdx)} cy={y(lastVal)} r="4" />}
              {/* The level chips and the last-value pill are drawn in the SVG, not HTML: their
                  positions are attributes, so no inline style is needed — a site whose CSP refuses
                  inline styles (Tripwire's style-src) renders them exactly as the others do. Chip
                  widths are estimated from the label at the micro size (tabular figures), the same
                  estimate the pill uses. */}
              {chips.map((l, i) => {
                const wpx = l.label.length * 6.1 + 11;
                const cy = (Math.min(97, Math.max(3, l.top)) / 100) * PH;
                return <g className={`sc-lvchip lv-${l.tone ?? 'plain'}`} key={i}>
                  <rect x={W - 3 - wpx} y={cy - 7.5} width={wpx} height={15} rx={3} />
                  <text x={W - 3 - wpx / 2} y={cy} textAnchor="middle" dominantBaseline="central">{l.label}</text>
                </g>;
              })}
              {lastVal != null && (() => {
                const label = formatValue(lastVal);
                const wpx = label.length * 6.4 + 11;
                const cy = Math.min(PH - 9, Math.max(9, y(lastVal)));
                return <g className="sc-pill">
                  <rect x={W - 2 - wpx} y={cy - 8} width={wpx} height={16} rx={3} />
                  <text x={W - 2 - wpx / 2} y={cy} textAnchor="middle" dominantBaseline="central">{label}</text>
                </g>;
              })()}
            </svg>
          </div>
          <div className="sc-axis" aria-hidden="true">
            <span>{formatValue(hi)}</span><span>{formatValue(mid)}</span><span>{formatValue(lo)}</span>
          </div>
        </div>
        {visRsi && <div className="sc-row sc-rsi-row">
          {rsiDrawn ? <svg className="sc-svg sc-rsi-svg" ref={rsiSvgRef} viewBox={`0 0 ${rsiPlot.w} ${rsiPlot.h}`} preserveAspectRatio="none" aria-hidden="true">
            <rect className="sc-rsi-band" x="0" width={rsiPlot.w} y={ry(70)} height={ry(30) - ry(70)} />
            <line className="sc-grid" x1="0" x2={rsiPlot.w} y1={crisp(ry(70))} y2={crisp(ry(70))} vectorEffect="non-scaling-stroke" />
            <line className="sc-grid" x1="0" x2={rsiPlot.w} y1={crisp(ry(30))} y2={crisp(ry(30))} vectorEffect="non-scaling-stroke" />
            {lineSegments(visRsi, x, ry).map((d, i) => <polyline className="sc-rsi-line" key={i} points={d} vectorEffect="non-scaling-stroke" />)}
            {sel != null && at >= 0 && <line className="sc-guide" x1={crisp(x(at))} x2={crisp(x(at))} y1="0" y2={rsiPlot.h} vectorEffect="non-scaling-stroke" />}
            {sel != null && at >= 0 && rsiAt != null && <circle className="sc-dot-rsi" cx={x(at)} cy={ry(rsiAt)} r="3.5" />}
          </svg> : <p className="sc-rsi-absence">{props.rsiAbsence ?? 'RSI (14) is not available for this series.'}</p>}
          <div className="sc-axis sc-axis-rsi" aria-hidden="true"><span>100</span><span>50</span><span>0</span></div>
        </div>}
      </div>
      <div className="sc-foot">
        <span>{labels[0] ?? ''}</span>
        <span className="sc-legend" aria-hidden="true">
          {visCompare && <span className="sc-chip"><i className="sc-sw sw-compare"></i>{visCompare.label}</span>}
          {visOverlays.map((o, oi) => <span className="sc-chip" key={o.label}><i className={`sc-sw sw-ma-${oi % 3}`}></i>{o.label}</span>)}
          {visMarkers.some((m) => m.tone === 'entry') && <span className="sc-chip"><i className="sc-sw sw-mk-entry"></i>Entry</span>}
          {visMarkers.some((m) => m.tone === 'exit') && <span className="sc-chip"><i className="sc-sw sw-mk-exit"></i>Exit</span>}
          {rsiDrawn && <span className="sc-chip"><i className="sc-sw sw-rsi"></i>RSI (14)</span>}
        </span>
        <span>{labels[n - 1] ?? ''}</span>
      </div>
    </div>
  );
}
