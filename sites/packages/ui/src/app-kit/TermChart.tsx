/* The terminal chart (2 Jan 2027), one component for Alpha and Rulebook. Its legend is the readout: every line's name sits beside its
   value, at the latest day until a finger, a mouse or the arrow keys pick another. One price axis, on the right; an optional second
   pane and a strip of states share the days, never the scale. Lines are told apart by dash as well as colour. */
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { average, bounds, dateMarks, dayWords, path, runs, ticks, type Vals } from './term-math.ts';
export { average };
export interface TermSeries { key: string; label: string; vals: Vals; say: (v: number) => string; main?: boolean }
export interface TermProps {
  name: string; days: string[]; series: TermSeries[]; axis: (v: number) => string; zero?: boolean;
  pane?: { label: string; vals: Vals; say: (v: number) => string };
  strip?: { label: string; keys: (string | null)[]; names: Record<string, string> };
  spans?: [string, number][]; span?: string;
}
const fin = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
export function TermChart({ name, days: allDays, series: allSeries, axis, zero, pane: allPane, strip: allStrip, spans, span }: TermProps) {
  const [pick, setPick] = useState(span ?? spans?.at(-1)?.[0] ?? '');
  const [at, setAt] = useState<number | null>(null);
  const take = Math.min(allDays.length, spans?.find((s) => s[0] === pick)?.[1] ?? allDays.length), from = allDays.length - take;
  const v = useMemo(() => {
    const days = allDays.slice(from), series = allSeries.map((s) => ({ ...s, vals: s.vals.slice(from) })), [lo, hi] = bounds(series.map((s) => s.vals), zero ? [0] : []);
    const pane = allPane && { ...allPane, vals: allPane.vals.slice(from) }, has = pane ? pane.vals.filter(fin) : [], top = Math.max(0, ...has), low = Math.min(0, ...has), big = Math.max(top, -low, 1e-9), base = !top && low ? 4 : top && !low ? 96 : 50, reach = base === 50 ? 46 : 92;
    return { days, series, lo, hi, pane, big, base, reach, strip: allStrip && { ...allStrip, keys: allStrip.keys.slice(from) }, y: ticks(lo, hi), x: dateMarks(days), lines: series.map((s) => path(s.vals, lo, hi)) };
  }, [allDays, allSeries, allPane, allStrip, from, zero]);
  const n = v.days.length; if (n < 2) return null;
  const i = Math.min(at ?? n - 1, n - 1), X = (k: number) => (k / (n - 1)) * 100, Y = (p: number) => (1 - (p - v.lo) / (v.hi - v.lo)) * 100;
  const point = (e: PointerEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.round(Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)) * (n - 1))); };
  const key = (e: KeyboardEvent) => {
    const to = { ArrowLeft: i - 1, ArrowRight: i + 1, PageUp: i - 20, PageDown: i + 20, Home: 0, End: n - 1 }[e.key];
    if (to == null) { if (e.key === 'Escape') setAt(null); return; }
    e.preventDefault(); setAt(Math.min(n - 1, Math.max(0, to)));
  };
  const state = v.strip?.keys[i], stateName = state ? v.strip!.names[state] : null;
  const words = [dayWords(v.days[i], true), ...v.series.map((s) => `${s.label} ${fin(s.vals[i]) ? s.say(s.vals[i]!) : 'no figure'}`), ...(v.pane ? [`${v.pane.label} ${fin(v.pane.vals[i]) ? v.pane.say(v.pane.vals[i]!) : 'no figure'}`] : []), ...(stateName ? [stateName] : [])].join(', ');
  const main = v.series.findIndex((s) => s.main), lead = v.series[main < 0 ? 0 : main], area = v.lines[main < 0 ? 0 : main], whole = lead.vals.every(fin), tag = lead.vals[i];
  const counts = v.strip ? Object.keys(v.strip.names).map((k) => [k, v.strip!.keys.filter((x) => x === k).length] as const).filter(([, c]) => c > 0) : [];
  return (
    <figure className="tc" data-at={at != null || undefined}>
      <ul className="tc-key" aria-hidden="true">
        {v.series.map((s, k) => <li key={s.key} data-k={k + 1}><i /><span>{s.label}</span><b>{fin(s.vals[i]) ? s.say(s.vals[i]!) : '—'}</b></li>)}
        {v.pane && <li data-k="pane"><i /><span>{v.pane.label}</span><b>{fin(v.pane.vals[i]) ? v.pane.say(v.pane.vals[i]!) : '—'}</b></li>}
      </ul>
      <div className="tc-body" role="slider" tabIndex={0} aria-label={`${name}. Arrow keys read each day.`} aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={i} aria-valuetext={words}
        onKeyDown={key} onBlur={() => setAt(null)}>
        <div className="tc-hit" onPointerDown={point} onPointerMove={point} onPointerUp={(e) => { if (e.pointerType !== 'mouse') setAt(null); }} onPointerCancel={() => setAt(null)} onPointerLeave={() => setAt(null)} aria-hidden="true">
          <div className="tc-plot">
            <svg className="tc-glow" viewBox="0 0 100 100" preserveAspectRatio="none"><path d={area} /></svg>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              {v.y.map((t) => <line key={t} className={zero && t === 0 ? 'tc-zero' : 'tc-grid'} x1="0" x2="100" y1={Y(t)} y2={Y(t)} />)}
              {whole && <path className="tc-area" d={`${area}L100,${zero ? Y(0) : 100}L0,${zero ? Y(0) : 100}Z`} />}
              {v.lines.map((d, k) => <path key={v.series[k].key} className="tc-line" data-k={k + 1} d={d} />).reverse()}
            </svg>
            {v.y.map((t) => <span key={t} className="tc-y" data-near={fin(tag) && Math.abs(Y(t) - Y(tag)) < 7 || undefined} style={{ top: `${Y(t)}%` }}>{axis(t)}</span>)}
            {v.series.map((s, k) => fin(s.vals[i]) && (at != null || s === lead) && <i key={s.key} className="tc-dot" data-k={k + 1} style={{ left: `${X(i)}%`, top: `${Y(s.vals[i]!)}%` }} />)}
            {fin(tag) && <b className="tc-tag" style={{ top: `${Y(tag)}%` }}>{axis(tag)}</b>}
          </div>
          {v.pane && <div className="tc-pane"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><line className="tc-zero" x1="0" x2="100" y1={v.base} y2={v.base} />
            {v.pane.vals.map((p, k) => fin(p) && p !== 0 && <rect key={k} data-tone={p > 0 ? 'up' : 'down'} data-on={at === k || undefined} x={Math.max(0, X(k) - 34 / n)} width={Math.min(68 / n, 100)} y={p > 0 ? v.base - (p / v.big) * v.reach : v.base} height={(Math.abs(p) / v.big) * v.reach} />)}</svg></div>}
          {v.strip && <div className="tc-strip">{runs(v.strip.keys).map((r) => <i key={r.from} data-state={r.key ?? undefined} style={{ flexGrow: r.to - r.from }} />)}</div>}
          {at != null && <i className="tc-hair" style={{ left: `${X(i)}%` }} />}
        </div>
        <div className="tc-x" aria-hidden="true">{at != null
          ? <b style={{ left: `clamp(34px, ${X(i)}%, calc(100% - 34px))` }}>{dayWords(v.days[i], true)}</b>
          : v.x.map((m) => <span key={m.i} style={{ left: `${X(m.i)}%` }}>{m.text}</span>)}</div>
      </div>
      {spans && <div className="tc-spans" role="group" aria-label="Period">{spans.filter((s, k) => k === 0 || spans[k - 1][1] < allDays.length).map(([t]) => <button key={t} type="button" aria-pressed={pick === t} onClick={() => { setPick(t); setAt(null); }}>{t}</button>)}</div>}
      {v.strip && <ul className="tc-states" aria-label={`${v.strip.label}: sessions in each state over this period`}>{counts.map(([k, c]) => <li key={k} data-on={at != null && k === state || undefined}><i data-state={k} aria-hidden="true" /><span>{v.strip!.names[k]}</span><b>{c} {c === 1 ? 'day' : 'days'}</b></li>)}</ul>}
    </figure>
  );
}
