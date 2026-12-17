/* The askakshay app kit (from the Alpha app, Dec 2026): the small parts every screen shares: tabular figures, sparklines, the scrubbable chart,
   icons, the bottom sheet with drag-to-dismiss. Motion is transform and opacity only, and every part
   respects prefers-reduced-motion through the CSS (kit.css). One copy, used by Alpha, Tripwire and LockedFree. */
import { ICONS } from './icons.ts';
import { useId, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from 'react';
const fin = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
export const fmt = {
  px: (v: number | null | undefined, dp = 2) => (fin(v) ? v.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp }) : '—'),
  pct: (v: number | null | undefined, dp = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}%` : '—'),
  ago: (ms: number, now: number) => { const m = Math.max(0, Math.round((now - ms) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; },
};
export const tone = (v: number | null | undefined) => (fin(v) ? (v > 0.05 ? 'up' : v < -0.05 ? 'down' : 'flat') : 'flat');

/** True after the first client render. Inline style attributes are set only then, through the DOM (CSSOM), never in the
 *  server's HTML: Tripwire's and LockedFree's CSP (style-src 'self') blocks a style attribute in markup, not one set by script. */
export function useHydrated() {
  const [h, set] = useState(false);
  useEffect(() => set(true), []);
  return h;
}

/** One text node per value. Keep the change flash without rendering ten copies of each digit. */
export function Roll({ value, dp = 2, prefix = '', className = '' }: { value: number | null | undefined; dp?: number; prefix?: string; className?: string }) {
  const text = value == null || !Number.isFinite(value) ? '—' : prefix + fmt.px(value, dp);
  const prev = useRef<number | null | undefined>(value);
  const [flash, setFlash] = useState<'' | 'up' | 'down'>('');
  useEffect(() => {
    const p = prev.current; prev.current = value;
    if (!fin(p) || !fin(value) || p === value) { setFlash(''); return; }
    setFlash(value > p ? 'up' : 'down');
    const id = window.setTimeout(() => setFlash(''), 900);
    return () => window.clearTimeout(id);
  }, [value]);
  return <span className={`roll ${className}`} data-flash={flash || undefined}>{text}</span>;
}

export function Chg({ v, dp = 2, solid = false }: { v: number | null | undefined; dp?: number; solid?: boolean }) {
  return <span className={`chg ${solid ? 'chg-solid' : ''}`} data-tone={tone(v)}>{fmt.pct(v, dp)}</span>;
}

const pathOf = (vals: number[], w: number, h: number, pad = 2) => {
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  return vals.map((v, i) => [(i / (vals.length - 1)) * w, pad + (1 - (v - lo) / span) * (h - pad * 2)] as const);
};
export function Spark({ vals, w = 96, h = 32, toneOf }: { vals: number[] | undefined; w?: number; h?: number; toneOf?: number | null }) {
  if (!vals || vals.length < 2 || !vals.every(fin)) return <svg className="spark" width={w} height={h} aria-hidden="true" />;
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
/** A price chart by default (₹ readout, % change from the base). `value` formats a curve that is not a price (a return in %, a total in R):
 *  the readout then shows the value itself, with no change from a base that may be zero. */
export function Chart({ t, c, base, intraday, label, value }: { t: number[]; c: number[]; base?: number | null; intraday?: boolean; label: string; value?: (v: number) => string }) {
  const W = 640, H = 220;
  const ref = useRef<SVGSVGElement>(null);
  const [i, setI] = useState<number | null>(null);
  const fill = 'chart-' + useId().replace(/[^a-zA-Z0-9_-]/g, '_');
  if (t.length !== c.length || c.length < 2 || !c.every(fin) || !t.every(v => fin(v) && Math.abs(v) < 8.64e12)) {
    return <p className="muted">Chart unavailable for this period.</p>;
  }
  if (!fin(base)) base = null;
  const vals = base != null ? [...c, base] : c;
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const y = (v: number) => 8 + (1 - (v - lo) / span) * (H - 16);
  const x = (k: number) => (k / (c.length - 1)) * W;
  const d = c.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const first = base ?? c[0], last = c[c.length - 1];
  const t0 = tone(last - first);
  const at = (e: { clientX: number }) => { const r = ref.current?.getBoundingClientRect(); if (!r) return; setI(Math.max(0, Math.min(c.length - 1, Math.round(((e.clientX - r.left) / r.width) * (c.length - 1))))); };
  const when = (sec: number) => new Intl.DateTimeFormat('en-IN', intraday ? { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: '2-digit' }).format(sec * 1000);
  const k = Math.min(i ?? c.length - 1, c.length - 1);
  return (
    <figure className="chart" data-tone={t0}>
      <div className="chart-read" aria-live="off">
        <strong>{value ? value(c[k]) : `₹${fmt.px(c[k])}`}</strong>
        {!value && first !== 0 && <Chg v={(c[k] / first - 1) * 100} />}
        <span>{i == null ? label : when(t[k])}</span>
      </div>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={value ? `${label}: from ${value(first)} to ${value(last)}` : `${label}: from ₹${fmt.px(first)} to ₹${fmt.px(last)}`}
        onPointerMove={at} onPointerDown={at} onPointerLeave={() => setI(null)}>
        <defs><linearGradient id={fill} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".22" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
        {base != null && <line className="chart-base" x1="0" x2={W} y1={y(base)} y2={y(base)} />}
        <path className="chart-area" d={`${d}L${W},${H}L0,${H}Z`} fill={'url(#' + fill + ')'} />
        <path className="chart-line" d={d} pathLength={1} />
        {i != null && <><line className="chart-cross" x1={x(k)} x2={x(k)} y1="0" y2={H} /><circle className="chart-dot" cx={x(k)} cy={y(c[k])} r="5" /></>}
      </svg>
    </figure>
  );
}

export function Icon({ name, size = 22 }: { name: keyof typeof ICONS | string; size?: number }) {
  return <svg className="ico" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;
}

type Go = { title: string; note: string; icon: string; href?: string; onClick?: () => void };
/** The app's one main action as a bright card (9 Dec 2026, after WishVolt's "Check a purchase"): a link, or a button when
 *  the action opens in place (Alpha's finder). Styled by kit.css .card-go. */
export function GoCard({ title, note, icon, href, onClick }: Go) {
  const inner = <><span className="go-ico"><Icon name={icon} /></span><span className="go-text"><b>{title}</b><small>{note}</small></span><span className="go-arrow" aria-hidden="true">→</span></>;
  return href ? <a className="card card-go" href={href}>{inner}</a> : <button type="button" className="card card-go" onClick={onClick}>{inner}</button>;
}
/** The raised centre button of the phone tab bar: the same action, in the thumb's reach. */
export function TabFab({ label, icon, href, onClick }: { label: string; icon: string; href?: string; onClick?: () => void }) {
  const inner = <><b><Icon name={icon} /></b><span>{label}</span></>;
  return href ? <a className="tab-fab" href={href}>{inner}</a> : <button type="button" className="tab-fab" onClick={onClick}>{inner}</button>;
}

/** A sheet that rises from the bottom on a phone and slides in from the right on a wide screen. Drag it down
 *  (or flick it) to close; Escape closes it too. Focus moves into it on open and back on close. */
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const [shown, setShown] = useState(open);
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    if (open) { setShown(true); return; }
    /* The close normally unmounts on transitionend; a transition that never runs (closed before it opened, a
       browser that skips it) must not leave an invisible dialog behind, so a timer finishes the job. */
    const id = window.setTimeout(() => setShown(false), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450);
    return () => window.clearTimeout(id);
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    back.current = document.activeElement as HTMLElement | null;
    const id = requestAnimationFrame(() => {
      if (!panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true });
    });
    const key = (e: KeyboardEvent) => {
      const el = panel.current;
      if (!el) return;
      if (e.key === 'Escape') { e.preventDefault(); close.current(); return; }
      if (e.key !== 'Tab') return;
      const items = Array.from(el.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,[tabindex]'))
        .filter(item => item.tabIndex >= 0 && !item.matches(':disabled') && item.getClientRects().length > 0);
      const first = items[0] || el, last = items[items.length - 1] || el;
      const active = document.activeElement;
      if (!el.contains(active) || active === el || active === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener('keydown', key);
    document.documentElement.classList.add('hub-locked');
    return () => { cancelAnimationFrame(id); document.removeEventListener('keydown', key); document.documentElement.classList.remove('hub-locked'); back.current?.focus?.({ preventScroll: true }); };
  }, [open]);
  const down = (e: RPointerEvent) => {
    if (e.pointerType === 'mouse' || drag.current) return; // multi-touch: the first finger owns the drag
    if (!(e.target as HTMLElement).closest('.sheet-grab')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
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
  if (!shown && !open) return null;
  return (
    <div className="sheet-wrap" inert={!open} data-open={open || undefined} onTransitionEnd={(e) => { if (!open && e.target === panel.current) setShown(false); }}>
      <div className="sheet-scrim" onClick={onClose} />
      <div ref={panel} className="sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { if (drag.current) drag.current.dy = 0; up(); }}>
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
  const hyd = useHydrated();
  if (!hyd) return <div className="split" role="img" aria-label={`${up} up, ${flat} flat, ${down} down`} />;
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
  const hyd = useHydrated();
  return (
    <div className="meter">
      <span>{label}</span>
      <span className="meter-track"><span className="meter-fill" style={hyd ? { transform: `scaleX(${v == null ? 0 : Math.max(0, Math.min(100, v)) / 100})` } : undefined} /></span>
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
