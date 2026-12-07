/* Alpha app: the small parts every screen shares: rolling digits, sparklines, the scrubbable chart,
   icons, the bottom sheet with drag-to-dismiss. Motion is transform and opacity only, and every part
   respects prefers-reduced-motion through the CSS (hub.css). */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from 'react';
import { fmt, tone } from './rules.ts';

/** A number whose digits roll to their new value, and whose row flashes green or red when it changes. */
export function Roll({ value, dp = 2, prefix = '', className = '' }: { value: number | null | undefined; dp?: number; prefix?: string; className?: string }) {
  const text = value == null || !Number.isFinite(value) ? '—' : prefix + fmt.px(value, dp);
  const prev = useRef<number | null | undefined>(value);
  const [flash, setFlash] = useState<'' | 'up' | 'down'>('');
  useEffect(() => {
    const p = prev.current; prev.current = value;
    if (p == null || value == null || p === value) return;
    setFlash(value > p ? 'up' : 'down');
    const id = window.setTimeout(() => setFlash(''), 900);
    return () => window.clearTimeout(id);
  }, [value]);
  const chars = [...text];
  return (
    <span className={`roll ${className}`} data-flash={flash || undefined}>
      <span className="sr">{text}</span>
      {chars.map((ch, i) => {
        const key = chars.length - i; // keyed from the right, so units stay units when the number grows
        return /\d/.test(ch)
          ? <span className="roll-col" key={key} aria-hidden="true"><span className="roll-stack" style={{ transform: `translateY(${-Number(ch) * 10}%)` }}>{'0123456789'.split('').map((d) => <span key={d}>{d}</span>)}</span></span>
          : <span className="roll-sym" key={key} aria-hidden="true">{ch}</span>;
      })}
    </span>
  );
}

export function Chg({ v, dp = 2, solid = false }: { v: number | null | undefined; dp?: number; solid?: boolean }) {
  return <span className={`chg ${solid ? 'chg-solid' : ''}`} data-tone={tone(v)}>{fmt.pct(v, dp)}</span>;
}

const pathOf = (vals: number[], w: number, h: number, pad = 2) => {
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  return vals.map((v, i) => [(i / (vals.length - 1)) * w, pad + (1 - (v - lo) / span) * (h - pad * 2)] as const);
};
export function Spark({ vals, w = 96, h = 32, toneOf }: { vals: number[] | undefined; w?: number; h?: number; toneOf?: number | null }) {
  if (!vals || vals.length < 2) return <svg className="spark" width={w} height={h} aria-hidden="true" />;
  const pts = pathOf(vals, w, h);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const t = tone(toneOf ?? vals[vals.length - 1] - vals[0]);
  return (
    <svg className="spark" data-tone={t} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={`${d}L${w},${h}L0,${h}Z`} className="spark-area" />
      <path d={d} className="spark-line" />
    </svg>
  );
}

/** A full-width chart you can scrub with a finger or the mouse; the readout shows the price and time under the pointer. */
export function Chart({ t, c, base, intraday, label }: { t: number[]; c: number[]; base?: number | null; intraday?: boolean; label: string }) {
  const W = 640, H = 220;
  const ref = useRef<SVGSVGElement>(null);
  const [i, setI] = useState<number | null>(null);
  const vals = base != null ? [...c, base] : c;
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const y = (v: number) => 8 + (1 - (v - lo) / span) * (H - 16);
  const x = (k: number) => (k / (c.length - 1)) * W;
  const d = c.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const first = base ?? c[0], last = c[c.length - 1];
  const t0 = tone(last - first);
  const at = (e: { clientX: number }) => { const r = ref.current?.getBoundingClientRect(); if (!r) return; setI(Math.max(0, Math.min(c.length - 1, Math.round(((e.clientX - r.left) / r.width) * (c.length - 1))))); };
  const when = (sec: number) => new Intl.DateTimeFormat('en-IN', intraday ? { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: '2-digit' }).format(sec * 1000);
  const k = i ?? c.length - 1;
  return (
    <figure className="chart" data-tone={t0}>
      <div className="chart-read" aria-live="off">
        <strong>₹{fmt.px(c[k])}</strong>
        <Chg v={(c[k] / first - 1) * 100} />
        <span>{i == null ? label : when(t[k])}</span>
      </div>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${label}: from ₹${fmt.px(first)} to ₹${fmt.px(last)}`}
        onPointerMove={at} onPointerDown={at} onPointerLeave={() => setI(null)}>
        <defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".22" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
        {base != null && <line className="chart-base" x1="0" x2={W} y1={y(base)} y2={y(base)} />}
        <path className="chart-area" d={`${d}L${W},${H}L0,${H}Z`} fill="url(#chart-fill)" />
        <path className="chart-line" d={d} pathLength={1} />
        {i != null && <><line className="chart-cross" x1={x(i)} x2={x(i)} y1="0" y2={H} /><circle className="chart-dot" cx={x(i)} cy={y(c[i])} r="5" /></>}
      </svg>
    </figure>
  );
}

const ICONS: Record<string, string> = {
  today: 'M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z',
  markets: 'M4 19V9m5.3 10V5m5.4 14v-7M20 19V8',
  watch: 'm12 4 2.5 5.2 5.5.8-4 3.9.9 5.6L12 16.8 7.1 19.5l.9-5.6-4-3.9 5.5-.8z',
  trips: 'M13 3 5 13.5h6L10 21l9-11h-6.2z',
  rules: 'M6 4h9l3 3v13H6zM9 10h6M9 14h6M9 18h3',
  search: 'm20 20-4.3-4.3M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  out: 'M14 5h5v5M19 5l-8 8M17 14v5H5V7h5',
  play: 'M8 5.5v13l10.5-6.5z',
  grid: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z',
};
export function Icon({ name, size = 22 }: { name: keyof typeof ICONS | string; size?: number }) {
  return <svg className="ico" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;
}

/** A sheet that rises from the bottom on a phone and slides in from the right on a wide screen. Drag it down
 *  (or flick it) to close; Escape closes it too. Focus moves into it on open and back on close. */
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) { setShown(true); return; }
    /* The close normally unmounts on transitionend; a transition that never runs (closed before it opened, a
       browser that skips it) must not leave an invisible dialog behind, so a timer finishes the job. */
    const id = window.setTimeout(() => setShown(false), 700);
    return () => window.clearTimeout(id);
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    back.current = document.activeElement as HTMLElement | null;
    const id = requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    document.documentElement.classList.add('hub-locked');
    return () => { cancelAnimationFrame(id); document.removeEventListener('keydown', key); document.documentElement.classList.remove('hub-locked'); back.current?.focus?.({ preventScroll: true }); };
  }, [open, onClose]);
  const down = (e: RPointerEvent) => {
    if (e.pointerType === 'mouse' || drag.current) return; // multi-touch: the first finger owns the drag
    const scroller = panel.current?.querySelector('.sheet-body');
    if (scroller && scroller.scrollTop > 0 && !(e.target as HTMLElement).closest('.sheet-grab')) return;
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
  };
  const move = (e: RPointerEvent) => {
    const d = drag.current; if (!d || !panel.current) return;
    const raw = e.clientY - d.y;
    d.dy = raw < 0 ? raw * 0.15 : raw; // friction past the top
    if (Math.abs(raw) > 6) panel.current.setAttribute('data-dragging', '');
    panel.current.style.transform = `translateY(${d.dy}px)`;
  };
  const up = () => {
    const d = drag.current; drag.current = null; if (!d || !panel.current) return;
    panel.current.removeAttribute('data-dragging');
    const v = d.dy / Math.max(1, performance.now() - d.t);
    panel.current.style.transform = '';
    if (d.dy > 140 || v > 0.5) onClose();
  };
  if (!shown) return null;
  return (
    <div className="sheet-wrap" data-open={open || undefined} onTransitionEnd={(e) => { if (!open && e.target === panel.current) setShown(false); }}>
      <div className="sheet-scrim" onClick={onClose} />
      <div ref={panel} className="sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="sheet-grab" aria-hidden="true"><span /></div>
        <button className="sheet-x" type="button" onClick={onClose} aria-label="Close"><Icon name="close" size={20} /></button>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

/** A thin bar split into up / flat / down, each part growing from the left. */
export function Split({ up, flat, down }: { up: number; flat: number; down: number }) {
  const n = up + flat + down || 1;
  return (
    <div className="split" role="img" aria-label={`${up} up, ${flat} flat, ${down} down`}>
      <span data-tone="up" style={{ flexGrow: up / n }} />
      <span data-tone="flat" style={{ flexGrow: flat / n }} />
      <span data-tone="down" style={{ flexGrow: down / n }} />
    </div>
  );
}

/** A 0–100 score as a bar that fills on mount. */
export function Meter({ label, v }: { label: string; v: number | null }) {
  return (
    <div className="meter">
      <span>{label}</span>
      <span className="meter-track"><span className="meter-fill" style={{ transform: `scaleX(${v == null ? 0 : Math.max(0, Math.min(100, v)) / 100})` }} /></span>
      <b>{v == null ? '—' : Math.round(v)}</b>
    </div>
  );
}

export function useNow(every = 30_000) {
  const [now, set] = useState<number | null>(null);
  useEffect(() => { set(Date.now()); const id = window.setInterval(() => set(Date.now()), every); return () => window.clearInterval(id); }, [every]);
  return now;
}

export function useMedia(q: string) {
  const [m, set] = useState(false);
  useEffect(() => { const mq = window.matchMedia(q); set(mq.matches); const on = () => set(mq.matches); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on); }, [q]);
  return m;
}

export const useStable = <T,>(f: () => T, deps: unknown[]) => useMemo(f, deps); // eslint-disable-line react-hooks/exhaustive-deps
