/* The askakshay app kit (from the Alpha app, Dec 2026): the small parts every screen shares: tabular figures, sparklines,
   icons, the bottom sheet with drag-to-dismiss. Motion is transform and opacity only, and every part
   respects prefers-reduced-motion through the CSS (kit.css). One copy, used by Alpha, Tripwire and LockedFree. */
import { ICONS } from './icons.ts';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from 'react';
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

/** A price that ticks: only the part of the figure that changed moves, up for a rise and down for a fall, and the rest holds still.
 *  With pushed trades a page can change every second, so a whole-figure flash would never rest. The server and a first render are plain text. */
export function Roll({ value, dp = 2, prefix = '', className = '' }: { value: number | null | undefined; dp?: number; prefix?: string; className?: string }) {
  const text = value == null || !Number.isFinite(value) ? '—' : prefix + fmt.px(value, dp);
  const prev = useRef<{ value: number | null | undefined; text: string }>({ value, text });
  const [move, setMove] = useState<{ dir: 'up' | 'down'; from: number; text: string } | null>(null);
  useLayoutEffect(() => {
    const p = prev.current; prev.current = { value, text };
    if (p.text === text) return;
    if (!fin(p.value) || !fin(value) || p.text.length !== text.length) { setMove(null); return; }
    let from = 0; while (p.text[from] === text[from]) from++;
    setMove({ dir: value > p.value ? 'up' : 'down', from, text });
    const id = window.setTimeout(() => setMove(null), 900);
    return () => window.clearTimeout(id);
  }, [value, text]);
  const on = move?.text === text ? move : null;
  return <span className={`roll ${className}`} data-flash={on?.dir}>{on ? <>{text.slice(0, on.from)}<span className="roll-new" key={text}>{text.slice(on.from)}</span></> : text}</span>;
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
  const bar = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const [shown, setShown] = useState(open);
  /* Opening in two steps (31 Dec 2026): the sheet is first drawn closed, and slides in on the next frames. It no longer
     relies on @starting-style: on the owner's iPhone a tap opened a sheet that never appeared, and the layer it put over
     the page then took every later tap. */
  const [entered, setEntered] = useState(false);
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    if (open) { setShown(true); return; }
    /* The close normally unmounts on transitionend; a transition that never runs (closed before it opened, a
       browser that skips it) must not leave an invisible dialog behind, so a timer finishes the job. */
    const id = window.setTimeout(() => setShown(false), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450);
    return () => window.clearTimeout(id);
  }, [open]);
  useEffect(() => {
    if (!open) { setEntered(false); return; }
    let a = 0, b = 0;
    a = requestAnimationFrame(() => { b = requestAnimationFrame(() => setEntered(true)); });
    // A slide that never moves the panel on to the screen must not leave an invisible layer over the page: show it at once.
    const t = window.setTimeout(() => {
      const el = panel.current; if (!el) return; const r = el.getBoundingClientRect();
      if (r.top >= window.innerHeight - 4 || r.left >= window.innerWidth - 4) { el.style.transition = 'none'; el.style.transform = 'none'; }
    }, 900);
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); window.clearTimeout(t); };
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
    if (!(e.target as HTMLElement).closest('.sheet-grab') || (e.target as HTMLElement).closest('button')) return;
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
    <div className="sheet-wrap" inert={!open} data-open={(open && entered) || undefined} onTransitionEnd={(e) => { if (!open && e.target === panel.current) setShown(false); }}>
      <div className="sheet-scrim" onClick={onClose} />
      <div ref={panel} className="sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { if (drag.current) drag.current.dy = 0; up(); }}>
        {/* A bar of its own: the page scrolls under it, never behind the button. The name appears once the heading has left. */}
        <div className="sheet-grab" ref={bar}><span aria-hidden="true" /><b aria-hidden="true">{label}</b>
          <button className="sheet-x" type="button" onClick={onClose} aria-label="Close"><Icon name="close" size={20} /></button></div>
        <div className="sheet-body" onScroll={(e) => bar.current?.toggleAttribute('data-scrolled', e.currentTarget.scrollTop > 56)}>{children}</div>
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
