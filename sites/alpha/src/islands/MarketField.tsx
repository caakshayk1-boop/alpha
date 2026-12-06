import { useEffect, useMemo, useRef, useState } from 'react';
import { companyHref, longDate, num, pct } from '../lib/format.ts';
import '../styles/market-field.css';

/* The Market Field, revived (own-repo catalogue entry 9; the original was the Next.js Alpha 7
 * home hero, 1 Dec 2026): every screened company at the last close as one point. Sectors are
 * rows ordered by their median move, horizontal position is the day's change, dot size is
 * market value, and names on the reader's watchlist wear the accent ring. On first view in a
 * session the whole market starts on the zero line and fans out to where each name closed —
 * transform/opacity only, once, and never with reduced motion. Data: /field.json, the endpoint
 * the current Alpha still publishes ([symbol, sector index, market cap in crore, day change %]).
 * A company without a day change is not placed, and the count of those is said under the field. */

export type FieldFeed = { as_of: string | null; sectors: string[]; rows: [string, number, number | null, number | null][] };
type Dot = { sym: string; sec: number; cap: number | null; ch: number; x: number; y: number; r: number; x0: number; delay: number };

const LIMIT = 6;   // ±6% spans the row; larger moves sit at the edge and say their real figure on hover
const sk = 'alpha:field-seen';
const css = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();
const fmtCap = (cr: number | null) => (cr == null ? 'size not published' : cr >= 100000 ? `₹${num(cr / 100000, 2)} lakh cr` : `₹${num(cr)} cr`);
const fmtCh = (v: number) => pct(v, 2);
const readWatch = (): string[] => { try { const v = JSON.parse(localStorage.getItem('alpha-watchlist') ?? '[]'); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };

export default function MarketField() {
  const [feed, setFeed] = useState<FieldFeed | null>(null);
  const [err, setErr] = useState(false);
  const [hover, setHover] = useState<{ d: Dot; left: number; top: number } | null>(null);
  const [secHover, setSecHover] = useState<number | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [watch, setWatch] = useState<string[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const dots = useRef<Dot[]>([]);
  const t0 = useRef<number>(0);
  const raf = useRef<number>(0);
  const armed = useRef<string | null>(null);   // on touch, the symbol a first tap showed; a second tap on it opens the page

  useEffect(() => {
    let live = true;
    setWatch(readWatch());
    fetch('/field.json', { cache: 'no-cache', headers: { accept: 'application/json' } })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<FieldFeed>; })
      .then((j) => { if (live) setFeed(j); })
      .catch(() => { if (live) setErr(true); });
    const onStorage = (e: StorageEvent) => { if (e.key === 'alpha-watchlist' || e.key === null) setWatch(readWatch()); };
    window.addEventListener('storage', onStorage);
    /* The home's sector selector (server-rendered above this island) names the sector to light;
       the field dims every other row, exactly as a row hover does, until the selection clears. */
    const onFocus = (e: Event) => setFocus(((e as CustomEvent<{ name?: string | null }>).detail?.name ?? null) as string | null);
    window.addEventListener('alpha:sector-focus', onFocus);
    return () => { live = false; window.removeEventListener('storage', onStorage); window.removeEventListener('alpha:sector-focus', onFocus); };
  }, []);

  const stats = useMemo(() => {
    if (!feed) return null;
    const placed = feed.rows.filter((r) => r[3] != null);
    const bySec = feed.sectors.map((name, i) => { const v = placed.filter((r) => r[1] === i).map((r) => r[3] as number).sort((a, b) => a - b); const h = Math.floor(v.length / 2); return { name, n: v.length, med: v.length ? (v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2) : null }; });   // the true median, as the summary feed computes it
    const order = bySec.map((s, i) => ({ ...s, i })).filter((s) => s.n > 0).sort((a, b) => (b.med ?? 0) - (a.med ?? 0));
    return { placed: placed.length, missing: feed.rows.length - placed.length, up: placed.filter((r) => (r[3] as number) > 0).length, down: placed.filter((r) => (r[3] as number) < 0).length, order };
  }, [feed]);

  const followed = useMemo(() => new Set(watch.map((s) => s.toUpperCase())), [watch]);
  const focusIdx = useMemo(() => (focus && feed ? feed.sectors.findIndex((s) => s.trim() === focus.trim()) : -1), [focus, feed]);

  // layout: a beeswarm per sector row, recomputed on resize
  useEffect(() => {
    const el = box.current, c = cv.current; if (!feed || !stats || !el || !c) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seen = false; try { seen = !!sessionStorage.getItem(sk); sessionStorage.setItem(sk, '1'); } catch { /* storage blocked */ }
    const animate = !reduce && !seen;
    const maxCap = Math.max(...feed.rows.map((r) => r[2] ?? 0), 1);

    const build = () => {
      const w = el.clientWidth; const narrow = w < 640;
      const labelW = narrow ? 0 : 212; const rowH = narrow ? 42 : 40; const padR = 12;
      const h = stats.order.length * rowH + (narrow ? 22 : 26);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.height = `${h}px`;
      const plotL = labelW, plotW = w - labelW - padR;
      const xOf = (v: number) => plotL + ((Math.max(-LIMIT, Math.min(LIMIT, v)) + LIMIT) / (2 * LIMIT)) * plotW;
      const out: Dot[] = [];
      stats.order.forEach((s, row) => {
        const cy = row * rowH + rowH / 2 + (narrow ? 5 : 0); const half = rowH / 2 - (narrow ? 7 : 2);
        const rs = feed.rows.filter((r) => r[1] === s.i && r[3] != null).map((r) => ({ sym: r[0], cap: r[2], ch: r[3] as number }))
          .sort((a, b) => (b.cap ?? 0) - (a.cap ?? 0));   // big names placed first, so they sit on the row's centre line
        const placed: Dot[] = [];
        for (const r of rs) {
          const rad = (narrow ? 1.4 : 1.8) + Math.sqrt((r.cap ?? 0) / maxCap) * (narrow ? 6 : 9);
          const x = xOf(r.ch); let y = cy;
          for (let k = 0; k < 40; k++) {
            const off = k === 0 ? 0 : Math.ceil(k / 2) * 1.6 * (k % 2 ? 1 : -1);
            y = cy + off; if (Math.abs(off) > half) { y = cy + Math.sign(off) * half; break; }
            if (!placed.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < (p.r + rad + 0.6) ** 2)) break;
          }
          const d: Dot = { sym: r.sym, sec: s.i, cap: r.cap, ch: r.ch, x, y, r: rad, x0: xOf(0), delay: Math.min(1, Math.abs(r.ch) / LIMIT) * 260 + Math.random() * 140 };
          placed.push(d); out.push(d);
        }
      });
      dots.current = out;
      return { w, h, dpr, plotL, plotW, rowH, xOf, narrow };
    };

    let L = build();
    const C = {
      up: css(el, '--up'), down: css(el, '--down'), flat: css(el, '--flat'),
      line: css(el, '--line'), line2: css(el, '--line-strong'), text: css(el, '--ink-2'), dim: css(el, '--ink-3'),
      accent: css(el, '--accent'),
    };
    const ease = (t: number) => 1 - Math.pow(1 - t, 4);

    const draw = (now: number) => {
      const ctx = c.getContext('2d'); if (!ctx) return;
      const { w, h, dpr, xOf, rowH } = L;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      // axis: hairline rows, the zero line, ticks
      ctx.lineWidth = 1;
      stats.order.forEach((_, row) => { if (!row) return; ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(L.plotL, row * rowH + 0.5); ctx.lineTo(w - 12, row * rowH + 0.5); ctx.stroke(); });
      const base = stats.order.length * rowH;
      ctx.font = `11px ${css(el, '--font-mono')}`; ctx.textAlign = 'center'; ctx.fillStyle = C.dim;
      for (const t of [-6, -4, -2, 0, 2, 4, 6]) {
        const x = Math.round(xOf(t)) + 0.5;
        ctx.strokeStyle = t === 0 ? C.line2 : C.line; ctx.setLineDash(t === 0 ? [] : [2, 4]);
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, base); ctx.stroke();
        ctx.setLineDash([]);
        if (!L.narrow || t % 4 === 0 || t === 0) ctx.fillText(t === 0 ? '0%' : `${t > 0 ? '+' : '−'}${Math.abs(t)}%`, x, base + 16);
      }
      // on a phone the sector names sit inside the field, at each row's top left
      if (L.narrow) { ctx.textAlign = 'left'; ctx.font = `500 11px ${css(el, '--font-sans')}`; stats.order.forEach((s, row) => { ctx.fillStyle = C.text; ctx.fillText(s.name, 6, row * rowH + 12); ctx.fillStyle = (s.med ?? 0) > 0 ? C.up : (s.med ?? 0) < 0 ? C.down : C.dim; ctx.textAlign = 'right'; ctx.fillText(s.med == null ? '' : fmtCh(s.med), w - 14, row * rowH + 12); ctx.textAlign = 'left'; }); }
      // the points
      const el0 = now - t0.current; let busy = false;
      for (const d of dots.current) {
        let p = 1;
        if (animate) { p = Math.max(0, Math.min(1, (el0 - d.delay) / 900)); if (p < 1) busy = true; }
        const e = ease(p); const x = d.x0 + (d.x - d.x0) * e;
        const mag = Math.min(1, Math.abs(d.ch) / 4);
        const col = Math.abs(d.ch) < 0.1 ? C.flat : d.ch > 0 ? C.up : C.down;
        const dim = (secHover != null && secHover !== d.sec) || (focusIdx >= 0 && focusIdx !== d.sec);
        ctx.globalAlpha = (dim ? 0.12 : 0.6 + 0.4 * mag) * (animate ? Math.min(1, 0.25 + e) : 1);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
        if (followed.has(d.sym)) { ctx.globalAlpha = dim ? 0.3 : 1; ctx.strokeStyle = C.accent; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, d.y, d.r + 2.5, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1; }
      }
      ctx.globalAlpha = 1;
      if (hover) { const d = hover.d; ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 3, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1; }
      if (busy && Number.isFinite(t0.current)) raf.current = requestAnimationFrame(draw);
    };

    // the fan-out starts when the field scrolls into view (it sits below the fold), not at load where no one would see it
    let io: IntersectionObserver | null = null;
    if (animate) {
      t0.current = Number.POSITIVE_INFINITY; draw(performance.now());   // first frame: every point waiting on the zero line, no loop
      io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io?.disconnect(); t0.current = performance.now(); raf.current = requestAnimationFrame(draw); } }, { threshold: 0.25 });
      io.observe(el);
    } else { t0.current = performance.now(); raf.current = requestAnimationFrame(draw); }
    const ro = new ResizeObserver(() => { L = build(); cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame((n) => { t0.current = n - 5000; draw(n); }); });
    ro.observe(el);
    return () => { ro.disconnect(); io?.disconnect(); cancelAnimationFrame(raf.current); };
  }, [feed, stats, followed, secHover, hover, focusIdx]);

  const pick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
    let best: Dot | null = null, bd = 14 * 14;
    for (const d of dots.current) { const q = (d.x - x) ** 2 + (d.y - y) ** 2; if (q < bd) { bd = q; best = d; } }
    if (!best) { if (hover) setHover(null); return; }
    if (hover?.d.sym !== best.sym) setHover({ d: best, left: best.x, top: best.y });
  };

  if (err) return <p className="mf-note">The market field could not be read just now. The rest of the page is unaffected.</p>;
  if (!feed || !stats) return <div className="mf mf-wait" role="status" aria-busy="true" aria-label="Loading the market field"><div className="mf-sk" /></div>;
  if (!stats.placed) return <p className="mf-note">No company in this edition carries a day change dated to the close, so the field has nothing to place. The edition itself is on the <a href="/screen/">Catalogue</a>.</p>;

  const secName = (i: number) => feed.sectors[i];
  return (
    <figure className="mf" role="figure" aria-label={`${stats.placed} companies at the close${feed.as_of ? ` of ${longDate(feed.as_of)}` : ''}: ${stats.up} rose and ${stats.down} fell. Sectors from the strongest median move to the weakest: ${stats.order.map((s) => `${s.name} ${s.med == null ? '' : fmtCh(s.med)}`).join(', ')}.`}>
      <div className="mf-plot" ref={box}>
        <ol className="mf-rows" aria-hidden="true">
          {stats.order.map((s) => <li key={s.i} onPointerEnter={() => setSecHover(s.i)} onPointerLeave={() => setSecHover(null)} data-on={secHover === s.i || focusIdx === s.i ? '' : undefined}>
            <span className="mf-sec">{s.name}</span><span className={`mf-med ${s.med == null ? '' : s.med > 0 ? 'up' : s.med < 0 ? 'down' : ''}`}>{s.med == null ? '—' : fmtCh(s.med)}</span></li>)}
        </ol>
        <canvas ref={cv} className="mf-cv" role="presentation"
          onPointerMove={pick} onPointerLeave={() => setHover(null)}
          onPointerDown={(e) => { if (e.pointerType !== 'mouse') { armed.current = hover?.d.sym ?? null; pick(e); } }}
          onClick={(e) => { const touch = (e.nativeEvent as PointerEvent).pointerType && (e.nativeEvent as PointerEvent).pointerType !== 'mouse'; if (!hover) return; if (touch && armed.current !== hover.d.sym) return; window.location.assign(companyHref(hover.d.sym)); }}
          style={{ cursor: hover ? 'pointer' : 'default' }} />
        {hover && <div className="mf-tip" style={{ left: hover.left, top: hover.top }} role="status">
          <b>{hover.d.sym}</b><span>{secName(hover.d.sec)}</span>
          <span className={`num ${hover.d.ch > 0 ? 'up' : hover.d.ch < 0 ? 'down' : ''}`}>{fmtCh(hover.d.ch)}</span><span className="num">{fmtCap(hover.d.cap)}</span>
        </div>}
      </div>
      <figcaption className="mf-cap">
        <span><i className="mf-k up" />rose</span><span><i className="mf-k down" />fell</span><span><i className="mf-k ring" />you follow</span>
        <span>Size is market value. Day change at the close{feed.as_of ? ` of ${longDate(feed.as_of)}` : ''}, beyond ±{LIMIT}% held at the edge.{stats.missing ? ` ${stats.missing} without a day change are not placed.` : ''}</span>
      </figcaption>
    </figure>
  );
}
