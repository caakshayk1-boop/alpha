import { useEffect, useMemo, useRef, useState } from 'react';
import { layoutSky, starRadius, pastRadius, heatColor, rgb, UNMEASURED, HEAT_LABELS, twinkleProfile, twinkleAt, exceptionalMovers, type HeatBasis, type PlacedStar, type SkyLayout, type SkyStarInput, type Twinkle } from '../lib/sky.ts';
type RGB = [number, number, number];
import type { ChartFeed } from '../lib/chart-periods.ts';
import { confirmedSkyPrior, loadSkyHistory, skyHistoricalCoverage, skyObservation, type SkyHistory } from '../lib/sky-history.ts';
import { num, pct, longDate, companyHref } from '../lib/format.ts';

/* The Sky: the whole published screen as a night sky. Canvas, one pass per frame, no DOM per star.
   Brightness is the published score; colour temperature is the chosen heat. Time travel rebuilds a past sky
   from daily price history (the same /api/chart series the company charts use) for the 150 largest stars:
   on a past date the score did not exist in published form, so brightness honestly changes meaning —
   it shows the close against its own 200 observed closes — and the page says so, in words, next to the sky. */

type FeedRow = [string, string, number, number | null, number | null, number | null, number | null, number | null, number | null, string | null, boolean];
interface SkyFeed { as_of: string | null; built_on: string | null; count: number; sectors: string[]; day: { up: number; down: number; flat: number; counted: number }; movers: { up: { sym: string; name: string; ch: number }[]; down: { sym: string; name: string; ch: number }[] }; rows: FeedRow[] }
interface Cam { x: number; y: number; k: number }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const PAST_COUNT = 150;

export default function Sky() {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [feed, setFeed] = useState<SkyFeed | null>(null);
  const [failed, setFailed] = useState(false);
  const [heat, setHeat] = useState<HeatBasis>('rsi');
  const [selected, setSelected] = useState<PlacedStar | null>(null);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [past, setPast] = useState(false);
  const [travelBusy, setTravelBusy] = useState<string | null>(null);
  const [travelError, setTravelError] = useState<string | null>(null);
  const [pastDate, setPastDate] = useState<string | null>(null);
  const [pastCounts, setPastCounts] = useState<ReturnType<typeof skyHistoricalCoverage> | null>(null);
  const [offline, setOffline] = useState(false);
  const [howOpen, setHowOpen] = useState(false);

  const layoutRef = useRef<SkyLayout | null>(null);
  const camRef = useRef<Cam>({ x: 0, y: 0, k: 1 });
  const viewRef = useRef({ heat: 'rsi' as HeatBasis, past: false, selected: -1, hover: -1, reduced: false });
  const pastRef = useRef<{ axis: string[]; idx: number; cohort: string[]; series: Map<string, SkyHistory>; previous: Map<string, string | null> } | null>(null);
  const pastAnimRef = useRef<{ t0: number; from: Map<string, { r: number; c: RGB; a: number }> } | null>(null);
  const animRef = useRef<{ from: Cam; to: Cam; t0: number; dur: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  /** What the price history says about one star on one past date — shared by the renderer and the scrubber. */
  const pastValueAt = (star: SkyStarInput, date: string) => {
    const P = pastRef.current; if (!P) return null;
    return skyObservation(P.series.get(star.sym), date, P.previous.get(date) ?? null);
  };
  const pastVisual = (star: SkyStarInput, date: string | null, heatBasis: HeatBasis): { r: number; c: RGB; a: number } => {
    const pv = date ? pastValueAt(star, date) : null;
    if (!pv) return { r: 0.8, c: UNMEASURED, a: 0.16 };
    const c = heatColor(heatBasis === 'score' ? 'day' : heatBasis, { rsi: pv.rsi, r1d: pv.change, dComp: null });
    return { r: pastRadius(pv.fromAvg), c: c ?? UNMEASURED, a: c ? 0.95 : 0.42 };
  };

  const stars = useMemo(() => feed?.rows.map((r): SkyStarInput => ({
    sym: r[0], name: r[1], sector: r[2] >= 0 ? feed.sectors[r[2]] : null,
    comp: r[3], rsi: r[4], r1d: r[5], dComp: r[6], price: r[7], mcap: r[8], lastDate: r[9], stale: r[10],
  })) ?? [], [feed]);

  useEffect(() => {
    let live = true;
    fetch('/data/sky.json').then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((j: SkyFeed) => {
        if (!live) return;
        setFeed(j);
        try { localStorage.setItem('alpha-sky-feed-v1', JSON.stringify(j)); } catch { /* the sky still draws */ }
      })
      .catch(() => {
        if (!live) return;
        /* Offline is a state, not a failure: the last sky this device saw opens, labelled with its own date. */
        try {
          const cached = localStorage.getItem('alpha-sky-feed-v1');
          if (cached) { setFeed(JSON.parse(cached) as SkyFeed); setOffline(true); return; }
        } catch { /* fall through to the failure note */ }
        setFailed(true);
      });
    return () => { live = false; };
  }, []);

  useEffect(() => { viewRef.current.heat = heat; }, [heat]);
  useEffect(() => { viewRef.current.past = past; }, [past]);
  useEffect(() => { viewRef.current.selected = selected ? layoutRef.current?.stars.findIndex((s) => s.sym === selected.sym) ?? -1 : -1; }, [selected]);
  /* Persist camera + selection on every selection change too, so returning to the sky restores it exactly —
     even when the selection came from the keyboard and no pointer-up ever fired. */
  useEffect(() => {
    if (!selected) return;
    try { sessionStorage.setItem('alpha-sky-cam-v1', JSON.stringify({ cam: camRef.current, sym: selected.sym })); } catch { /* ignore */ }
  }, [selected]);

  /* ── the render loop ─────────────────────────────────────────────── */
  useEffect(() => {
    if (!feed || !stars.length) return;
    const layout = layoutSky(stars);
    layoutRef.current = layout;
    const canvas = canvasRef.current!, stage = stageRef.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) { setFailed(true); return; }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    viewRef.current.reduced = reduced;
    let W = 0, H = 0, dpr = 1, raf = 0, running = true;
    const dust = (() => { const out: { x: number; y: number; r: number; a: number }[] = []; let s = 1234567; const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) | 0; return ((s >>> 0) % 10000) / 10000; }; for (let i = 0; i < 420; i++) out.push({ x: rnd() * layout.width, y: rnd() * layout.height, r: 0.6 + rnd() * 1.1, a: 0.08 + rnd() * 0.22 }); return out; })();
    /* Each measured star's own twinkle, seeded by its symbol — the same breath on every device. */
    const twinkles: (Twinkle | null)[] = layout.stars.map((s) => (fin(s.comp) ? twinkleProfile(s.sym) : null));
    /* Nebula: two soft colour fields behind the stars, pre-rendered once. Pure atmosphere — they carry no
       data — drawn with a lagging camera so the sky gains depth when it moves. */
    const nebula = [0.22, 0.45].map((p, li) => {
      const ss = Math.min(0.2, 1100 / layout.width);
      const cv = document.createElement('canvas');
      cv.width = Math.max(2, Math.round(layout.width * ss)); cv.height = Math.max(2, Math.round(layout.height * ss));
      const g = cv.getContext('2d')!;
      const rnd = (() => { let s = 987654 + li * 131; return () => { s = (Math.imul(s, 1103515245) + 12345) | 0; return ((s >>> 0) % 10000) / 10000; }; })();
      const tints = ['46,74,140', '84,60,140', '30,90,110', '120,84,36'];
      for (let i = 0; i < 13; i++) {
        const bx = rnd() * cv.width, by = rnd() * cv.height, br = (0.16 + rnd() * 0.3) * cv.width;
        const grd = g.createRadialGradient(bx, by, 0, bx, by, br);
        const tint = tints[Math.floor(rnd() * tints.length)];
        grd.addColorStop(0, `rgba(${tint},${0.05 + rnd() * 0.05})`); grd.addColorStop(1, `rgba(${tint},0)`);
        g.fillStyle = grd; g.fillRect(bx - br, by - br, br * 2, br * 2);
      }
      return { p, cv };
    });
    /* Shooting stars: at most two, and only where the dated close earned them (lib/sky.ts holds the rule). */
    const earned = exceptionalMovers(stars, feed.as_of);
    const comets = [earned.up, earned.down].flatMap((m) => {
      if (!m) return [];
      const idx = layout.stars.findIndex((s) => s.sym === m.sym);
      if (idx < 0) return [];
      const v = m.r1d as number, sgn = v >= 0 ? -1 : 1;
      const len = Math.max(130, Math.min(260, 110 + 9 * Math.abs(v)));
      return [{ idx, ux: 0.62, uy: sgn * 0.79, len }];
    });
    let cometActive: { c: (typeof comets)[number]; t0: number } | null = null;
    let cometNext = Number.POSITIVE_INFINITY, cometTurn = 0;
    /* The first-reveal clock: stars fade in and constellations draw themselves, once. A sky restored from
       a dossier visit skips it — it was already revealed. Set on the first drawn frame. */
    let revealT0 = -1;
    const fit = () => {
      camRef.current = { x: layout.width / 2, y: layout.height / 2, k: Math.min(W / layout.width, H / layout.height) * 0.98 };
    };
    const resize = () => {
      const rect = stage.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(280, rect.width); H = Math.max(320, rect.height);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
      if (!camRef.current.k || camRef.current.k === 1 && camRef.current.x === 0) fit();
    };
    /* Returning from a dossier restores this exact sky — same camera, same star ringed. */
    let restored = false;
    try {
      const saved = JSON.parse(sessionStorage.getItem('alpha-sky-cam-v1') ?? 'null') as { cam: Cam; sym: string | null } | null;
      if (saved?.cam && Number.isFinite(saved.cam.k) && Number.isFinite(saved.cam.x)) {
        camRef.current = saved.cam; restored = true;
        if (saved.sym) { const hit = layout.stars.find((s) => s.sym === saved.sym); if (hit) setSelected(hit); }
      }
    } catch { /* a fresh, fitted sky is the fallback */ }
    resize();
    if (!restored && camRef.current.x === 0) fit();
    const saveCam = () => {
      try {
        const sel = viewRef.current.selected >= 0 ? layout.stars[viewRef.current.selected]?.sym ?? null : null;
        sessionStorage.setItem('alpha-sky-cam-v1', JSON.stringify({ cam: camRef.current, sym: sel }));
      } catch { /* private mode: the sky simply starts fitted next time */ }
    };
    const toScreen = (x: number, y: number) => ({ sx: (x - camRef.current.x) * camRef.current.k + W / 2, sy: (y - camRef.current.y) * camRef.current.k + H / 2 });

    const draw = (now: number) => {
      const v = viewRef.current, cam = camRef.current;
      if (revealT0 < 0) revealT0 = restored || v.reduced ? now - 100000 : now;
      const revealAge = now - revealT0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#05080E'; ctx.fillRect(0, 0, W, H);
      const grd = ctx.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H * 0.5, Math.max(W, H) * 0.75);
      grd.addColorStop(0, 'rgba(38,54,92,0.20)'); grd.addColorStop(1, 'rgba(5,8,14,0)');
      ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
      /* nebula depth: each field rides a lagging camera, so panning separates the layers (reduced motion
         pins them to the stars' own camera — depth without drift). */
      for (const layer of nebula) {
        const p = v.reduced ? 1 : layer.p, kp = cam.k * (0.35 + 0.65 * p);
        const cxw = layout.width / 2, cyw = layout.height / 2;
        const ox = W / 2 + kp * ((0 - cxw) - p * (cam.x - cxw)), oy = H / 2 + kp * ((0 - cyw) - p * (cam.y - cyw));
        ctx.globalAlpha = 0.85;
        ctx.drawImage(layer.cv, ox, oy, layout.width * kp, layout.height * kp);
      }
      ctx.globalAlpha = 1;
      /* dust */
      ctx.fillStyle = '#BFD0EE';
      for (const d of dust) { const { sx, sy } = toScreen(d.x, d.y); if (sx < -4 || sy < -4 || sx > W + 4 || sy > H + 4) continue; ctx.globalAlpha = d.a; ctx.beginPath(); ctx.arc(sx, sy, d.r, 0, 6.2832); ctx.fill(); }
      ctx.globalAlpha = 1;
      /* constellation lines — on the first reveal each constellation draws itself in, brightest sectors
         first (the layout orders sectors by size), then the wiring settles into one stroked path. */
      const lineA = cam.k < 0.55 ? 0.34 : cam.k < 1.1 ? 0.22 : 0.10;
      ctx.strokeStyle = `rgba(150,175,220,${lineA})`; ctx.lineWidth = 0.8;
      const drawing = !v.reduced && revealAge < 2600;
      if (!drawing) ctx.beginPath();
      for (let li = 0; li < layout.links.length; li++) {
        const [a, b] = layout.links[li];
        const A = toScreen(layout.stars[a].x, layout.stars[a].y), B = toScreen(layout.stars[b].x, layout.stars[b].y);
        if ((A.sx < -80 && B.sx < -80) || (A.sy < -80 && B.sy < -80) || (A.sx > W + 80 && B.sx > W + 80) || (A.sy > H + 80 && B.sy > H + 80)) continue;
        if (drawing) {
          const start = Math.min(layout.linkSector[li] * 70, 700);
          const p = Math.max(0, Math.min(1, (revealAge - start) / 800));
          if (p <= 0) continue;
          const e = 1 - Math.pow(1 - p, 3);
          ctx.beginPath(); ctx.moveTo(A.sx, A.sy); ctx.lineTo(A.sx + (B.sx - A.sx) * e, A.sy + (B.sy - A.sy) * e); ctx.stroke();
        } else { ctx.moveTo(A.sx, A.sy); ctx.lineTo(B.sx, B.sy); }
      }
      if (!drawing) ctx.stroke();
      /* stars */
      const P = pastRef.current;
      const date = v.past && P ? P.axis[P.idx] : null;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < layout.stars.length; i++) {
        const star = layout.stars[i];
        const { sx, sy } = toScreen(star.x, star.y);
        if (sx < -30 || sy < -30 || sx > W + 30 || sy > H + 30) continue;
        let radius: number, color: ReturnType<typeof heatColor>, alpha = 1, pulse = 0, life = 1;
        if (v.past) {
          /* Scrubbing morphs: each star tweens from its state on the date left behind to its state on the
             date arrived at — a cut would hide exactly the change the visitor is looking for. */
          const target = pastVisual(star, date, v.heat);
          const anim = pastAnimRef.current;
          if (anim && !v.reduced) {
            const f = Math.min(1, (now - anim.t0) / 300), e = 1 - Math.pow(1 - f, 3);
            const from = anim.from.get(star.sym);
            if (from && f < 1 && target.a > 0.42 && from.a > 0.42) {
              radius = from.r + (target.r - from.r) * e;
              color = [0, 1, 2].map((k) => Math.round(from.c[k] + (target.c[k] - from.c[k]) * e)) as RGB;
              alpha = from.a + (target.a - from.a) * e;
            } else { radius = target.r; color = target.c; alpha = target.a; if (f >= 1) pastAnimRef.current = null; }
          } else { radius = target.r; color = target.c; alpha = target.a; }
        } else {
          radius = starRadius(star.comp);
          color = heatColor(v.heat, star);
          if (!v.reduced && fin(star.r1d)) pulse = Math.min(1, Math.abs(star.r1d) / 6);
          /* the twinkle: tonight only, measured stars only, and never under reduced motion */
          if (!v.reduced && twinkles[i]) life = twinkleAt(twinkles[i]!, now);
        }
        alpha *= life * (v.reduced ? 1 : Math.min(1, Math.max(0, revealAge / 900)));
        const c = color ?? UNMEASURED;
        const r = radius * (0.94 + 0.06 * life) * Math.min(2.3, Math.max(0.75, cam.k));
        const halo = r * (3.1 + (pulse ? 0.55 * (0.5 + 0.5 * Math.sin(now / 620 + i * 1.7)) * pulse : 0));
        ctx.fillStyle = rgb(c, 0.10 * alpha); ctx.beginPath(); ctx.arc(sx, sy, halo, 0, 6.2832); ctx.fill();
        ctx.fillStyle = rgb(c, (color ? 0.92 : 0.5) * alpha); ctx.beginPath(); ctx.arc(sx, sy, Math.max(0.7, r), 0, 6.2832); ctx.fill();
        if (!v.past && fin(star.comp) && star.comp >= 62) { ctx.fillStyle = `rgba(255,255,255,${0.85 * alpha})`; ctx.beginPath(); ctx.arc(sx, sy, Math.max(0.5, r * 0.36), 0, 6.2832); ctx.fill(); }
        if (i === v.selected || i === v.hover) {
          ctx.strokeStyle = 'rgba(244,185,66,0.95)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(sx, sy, r + 6, 0, 6.2832); ctx.stroke();
        }
      }
      /* shooting stars: rare, brief, and only where the dated close earned them. A riser streaks upward,
         a faller falls — the streak's direction is the sign of the move, its length grows with the move. */
      if (!v.past && !v.reduced && comets.length) {
        if (!Number.isFinite(cometNext)) cometNext = now + 2600;
        if (!cometActive && now >= cometNext) { cometActive = { c: comets[cometTurn % comets.length], t0: now }; cometTurn++; }
        if (cometActive) {
          const f = (now - cometActive.t0) / 1150;
          if (f >= 1) { cometActive = null; cometNext = now + 8000; }
          else {
            const star = layout.stars[cometActive.c.idx];
            const { sx, sy } = toScreen(star.x, star.y);
            const { ux, uy, len } = cometActive.c;
            const e = 1 - Math.pow(1 - f, 3);
            const hx = sx + ux * (e - 0.5) * len, hy = sy + uy * (e - 0.5) * len;
            const tail = len * 0.55 * Math.min(1, f / 0.15) * (f > 0.8 ? (1 - f) / 0.2 : 1);
            const cc = heatColor('day', star) ?? UNMEASURED;
            const grad = ctx.createLinearGradient(hx, hy, hx - ux * tail, hy - uy * tail);
            grad.addColorStop(0, rgb(cc, 0.95)); grad.addColorStop(1, rgb(cc, 0));
            ctx.strokeStyle = grad; ctx.lineWidth = 2; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - ux * tail, hy - uy * tail); ctx.stroke();
            ctx.fillStyle = rgb(cc, 0.9); ctx.beginPath(); ctx.arc(hx, hy, 2.1, 0, 6.2832); ctx.fill();
          }
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      /* labels */
      ctx.textBaseline = 'middle';
      if (cam.k < 1.5) {
        ctx.font = '600 12px "Space Grotesk", sans-serif'; ctx.textAlign = 'center';
        for (const sec of layout.sectors) {
          const { sx, sy } = toScreen(sec.x, sec.y - sec.radius - 14);
          if (sx < -90 || sy < -20 || sx > W + 90 || sy > H + 20) continue;
          ctx.fillStyle = `rgba(169,182,201,${cam.k < 0.5 ? 0.95 : 0.6})`;
          ctx.fillText(sec.name.toUpperCase(), sx, sy);
        }
      }
      ctx.font = '500 10.5px "Inter", sans-serif'; ctx.textAlign = 'left';
      const labelSet = new Set<number>();
      if (cam.k >= 1.05) layout.stars.forEach((s, i) => { if (fin(s.comp) && s.comp >= 68) labelSet.add(i); });
      if (v.hover >= 0) labelSet.add(v.hover);
      if (v.selected >= 0) labelSet.add(v.selected);
      for (const i of labelSet) {
        const s = layout.stars[i]; const { sx, sy } = toScreen(s.x, s.y);
        if (sx < -40 || sy < -20 || sx > W + 40 || sy > H + 20) continue;
        ctx.fillStyle = i === v.selected || i === v.hover ? 'rgba(255,244,214,0.98)' : 'rgba(226,235,255,0.78)';
        ctx.fillText(s.sym, sx + starRadius(s.comp) * Math.min(2.3, Math.max(0.75, cam.k)) + 7, sy);
      }
    };

    const loop = (now: number) => {
      if (!running) return;
      const anim = animRef.current;
      if (anim) {
        const t = Math.min(1, (now - anim.t0) / anim.dur), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        camRef.current = { x: anim.from.x + (anim.to.x - anim.from.x) * e, y: anim.from.y + (anim.to.y - anim.from.y) * e, k: anim.from.k + (anim.to.k - anim.from.k) * e };
        if (t >= 1) animRef.current = null;
      }
      draw(now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    /* ── interaction ── */
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchD = 0, moved = 0, downAt = 0;
    const nearest = (mx: number, my: number): number => {
      let best = -1, bd = 16;
      for (let i = 0; i < layout.stars.length; i++) {
        const s = layout.stars[i];
        const sx = (s.x - camRef.current.x) * camRef.current.k + W / 2, sy = (s.y - camRef.current.y) * camRef.current.k + H / 2;
        const d = Math.hypot(sx - mx, sy - my); if (d < bd) { bd = d; best = i; }
      }
      return best;
    };
    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchD = Math.hypot(a.x - b.x, a.y - b.y); }
      moved = 0; downAt = performance.now(); animRef.current = null;
    };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect(), mx = e.clientX - rect.left, my = e.clientY - rect.top;
      if (!pointers.has(e.pointerId)) { viewRef.current.hover = nearest(mx, my); canvas.style.cursor = viewRef.current.hover >= 0 ? 'pointer' : 'grab'; return; }
      const prev = pointers.get(e.pointerId)!;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved += Math.abs(e.clientX - prev.x) + Math.abs(e.clientY - prev.y);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchD > 0) zoomAt((a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, d / pinchD);
        pinchD = d;
      } else {
        camRef.current = { ...camRef.current, x: camRef.current.x - (e.clientX - prev.x) / camRef.current.k, y: camRef.current.y - (e.clientY - prev.y) / camRef.current.k };
      }
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      saveCam();
      if (moved < 6 && performance.now() - downAt < 500) {
        const rect = canvas.getBoundingClientRect();
        const hit = nearest(e.clientX - rect.left, e.clientY - rect.top);
        setSelected(hit >= 0 ? layout.stars[hit] : null);
      }
    };
    const zoomAt = (mx: number, my: number, f: number) => {
      const cam = camRef.current, k = Math.max(0.12, Math.min(6, cam.k * f));
      const wx = cam.x + (mx - W / 2) / cam.k, wy = cam.y + (my - H / 2) / cam.k;
      camRef.current = { x: wx - (mx - W / 2) / k, y: wy - (my - H / 2) / k, k };
    };
    let wheelSave = 0;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); const rect = canvas.getBoundingClientRect(); zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0016)); window.clearTimeout(wheelSave); wheelSave = window.setTimeout(saveCam, 350); };
    const onKey = (e: KeyboardEvent) => {
      const step = 90 / camRef.current.k;
      if (e.key === 'ArrowLeft') camRef.current = { ...camRef.current, x: camRef.current.x - step };
      else if (e.key === 'ArrowRight') camRef.current = { ...camRef.current, x: camRef.current.x + step };
      else if (e.key === 'ArrowUp') camRef.current = { ...camRef.current, y: camRef.current.y - step };
      else if (e.key === 'ArrowDown') camRef.current = { ...camRef.current, y: camRef.current.y + step };
      else if (e.key === '+' || e.key === '=') zoomAt(W / 2, H / 2, 1.2);
      else if (e.key === '-') zoomAt(W / 2, H / 2, 0.84);
      else if (e.key === 'Escape') setSelected(null);
      else return;
      e.preventDefault();
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('keydown', onKey);
    const ro = new ResizeObserver(resize); ro.observe(stage);
    const onVis = () => { if (document.hidden) { running = false; cancelAnimationFrame(raf); } else if (!running) { running = true; raf = requestAnimationFrame(loop); } };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      running = false; cancelAnimationFrame(raf); ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel); canvas.removeEventListener('keydown', onKey);
    };
  }, [feed, stars]);

  /* ── search: find a star, fly to it ── */
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!feed || q.length < 1) return [];
    return stars.filter((s) => s.sym.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))
      .sort((a, b) => (b.comp ?? -1) - (a.comp ?? -1)).slice(0, 8);
  }, [feed, stars, query]);
  const flyTo = (star: SkyStarInput) => {
    const layout = layoutRef.current; if (!layout) return;
    const placed = layout.stars.find((s) => s.sym === star.sym); if (!placed) return;
    setSelected(placed); setSearchOpen(false); setQuery('');
    try { sessionStorage.setItem('alpha-sky-cam-v1', JSON.stringify({ cam: camRef.current, sym: placed.sym })); } catch { /* ignore */ }
    const from = camRef.current, to: Cam = { x: placed.x, y: placed.y, k: Math.max(1.9, from.k) };
    if (viewRef.current.reduced) { camRef.current = to; return; }
    animRef.current = { from, to, t0: performance.now(), dur: 950 };
  };

  /* ── time travel ── */
  const openTravel = async () => {
    if (past) { setPast(false); return; }
    if (pastRef.current) { if (heat === 'score') setHeat('day'); setPast(true); return; }
    if (!feed) return;
    const top = [...stars].filter((s) => fin(s.mcap) && s.mcap > 0)
      .sort((a, b) => (b.mcap as number) - (a.mcap as number) || a.sym.localeCompare(b.sym)).slice(0, PAST_COUNT);
    const cohort = top.map((s) => s.sym);
    const series = new Map<string, SkyHistory>();
    let done = 0;
    setTravelError(null);
    if (!cohort.length) { setTravelError('The published screen has no market values to form a historical group.'); return; }
    setTravelBusy(`Gathering past light — 0 of ${top.length} companies checked`);
    const queue = [...top];
    const worker = async () => {
      for (let s = queue.shift(); s; s = queue.shift()) {
        try {
          const r = await fetch(`/api/chart?s=${encodeURIComponent(s.sym)}&r=2y`, { signal: AbortSignal.timeout(15000) });
          if (r.ok) {
            const history = loadSkyHistory((await r.json()) as ChartFeed);
            if (history) series.set(s.sym, history);
          }
        } catch { /* a star whose history cannot be read stays unobserved in the past */ }
        done++; setTravelBusy(`Gathering past light — ${done} of ${top.length} companies checked`);
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
    setTravelBusy(null);
    if (!series.size) { setTravelError('No completed daily closes were available for this group. Try again when price history can be reached.'); return; }
    const axis = [...new Set([...series.values()].flatMap((item) => item.dates))].sort();
    pastRef.current = { axis, idx: axis.length - 1, cohort, series, previous: new Map(axis.map((d) => [d, confirmedSkyPrior(d)])) };
    setPastDate(axis[axis.length - 1]);
    if (heat === 'score') setHeat('day');
    setPast(true);
  };
  const scrub = (idx: number) => {
    const P = pastRef.current; if (!P) return;
    const layout = layoutRef.current;
    if (layout && !viewRef.current.reduced) {
      const from = new Map<string, { r: number; c: RGB; a: number }>();
      const curDate = P.axis[P.idx];
      for (const star of layout.stars) from.set(star.sym, pastVisual(star, curDate, viewRef.current.heat));
      pastAnimRef.current = { t0: performance.now(), from };
    }
    P.idx = idx; const date = P.axis[idx]; setPastDate(date);
    setPastCounts(skyHistoricalCoverage(P.cohort, P.series, date, P.previous.get(date) ?? null));
  };
  useEffect(() => { if (past && pastRef.current) scrub(pastRef.current.idx); }, [past]);

  if (failed) return (
    <div className="sky-fallback" role="alert">
      <p>The sky could not be drawn here. The same universe, as a list, is <a href="/screen/">the Catalogue</a> — and below.</p>
    </div>
  );

  const day = feed?.day;
  const pastSelected = selected && pastDate ? pastValueAt(selected, pastDate) : null;
  const verifiedPrior = pastDate ? pastRef.current?.previous.get(pastDate) ?? null : null;
  const cohortSize = pastCounts?.cohort ?? pastRef.current?.cohort.length ?? 0;
  return (
    <div className="sky-stage" ref={stageRef}>
      <canvas ref={canvasRef} className="sky-canvas" tabIndex={0} role="img"
        aria-label={past && pastDate ? `Historical sky for ${longDate(pastDate)}. Brightness uses the close versus 200 observed closes; colour is ${HEAT_LABELS[heat].toLowerCase()}. Unmeasured stars are dim. Today's screen supplies the group, not a historical membership list.` : feed ? `The market as a sky: ${feed.count} companies as stars, grouped into ${feed.sectors.length} sector constellations. Brightness is the published Alpha score; colour is ${HEAT_LABELS[heat].toLowerCase()}. Drag to pan, scroll or pinch to zoom, or use the catalogue below for the same universe as a list.` : 'The market as a sky, loading.'} />
      <div className="sky-top">
        <div className="sky-title">
          <p className="sky-kicker">{past ? 'Time travel' : 'Tonight’s sky'}</p>
          <h1 className="sky-h1">{past && pastDate ? `The sky on ${longDate(pastDate)}` : feed?.as_of ? `The close of ${longDate(feed.as_of)}, drawn as a sky` : 'Drawing tonight’s sky…'}</h1>
          <p className="sky-strip" role="status">
            {past
              ? pastCounts ? `${num(pastCounts.closes)} of ${num(cohortSize)} had a close on this date · ${num(pastCounts.compared)} had both session closes${pastCounts.compared ? ` · ${num(pastCounts.up)} rose · ${num(pastCounts.down)} fell · ${num(pastCounts.flat)} unchanged` : ' · Day moves unavailable'}` : 'Rebuilding the sky from daily price history…'
              : offline
                ? `Offline — this is the sky as published for ${feed?.as_of ? longDate(feed.as_of) : 'an earlier close'}, saved on this device`
                : day ? `${num(feed!.count)} stars · ${num(day.up)} rose · ${num(day.down)} fell · ${num(day.flat)} unchanged at the dated close` : 'Reading the published screen…'}
          </p>

        </div>
        <div className="sky-controls">
          <div className="sky-search">
            <label className="sky-search-label" htmlFor="sky-find">Find a star</label>
            <input id="sky-find" ref={inputRef} type="search" autoComplete="off" placeholder="Company or symbol — try TCS"
              value={query} onChange={(e) => { setQuery(e.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)}
              onKeyDown={(e) => { if (e.key === 'Enter' && results.length) { e.preventDefault(); flyTo(results[0]); } if (e.key === 'Escape') setSearchOpen(false); }} />
            {searchOpen && results.length > 0 && (
              <ul className="sky-results" role="listbox" aria-label="Matching stars">
                {results.map((s) => {
                  const reading = past && pastDate ? pastValueAt(s, pastDate) : null;
                  const c = past ? pastVisual(s, pastDate, heat).c : heatColor(heat, s) ?? UNMEASURED;
                  return <li key={s.sym}><button type="button" onClick={() => flyTo(s)}>
                    <span className="sky-results-dot" style={{ background: rgb(c), color: rgb(c) }} aria-hidden="true" />
                    <b>{s.sym}</b><span>{s.name}</span><span className="sky-results-score">{past ? reading ? 'Dated close' : 'Unmeasured' : fin(s.comp) ? `Score ${num(s.comp, 1)}` : 'No score'}</span>
                  </button></li>;
                })}
              </ul>
            )}
          </div>
          <fieldset className="sky-heats">
            <legend>Colour shows</legend>
            {(Object.keys(HEAT_LABELS) as HeatBasis[]).map((b) => (
              <button key={b} type="button" aria-pressed={heat === b} className={heat === b ? 'on' : undefined}
                onClick={() => setHeat(b)} disabled={past && b === 'score'} title={past && b === 'score' ? 'Score changes were not published for past dates' : undefined}>
                {HEAT_LABELS[b]}
              </button>
            ))}
          </fieldset>
          <button type="button" className={`sky-travel-btn ${past ? 'on' : ''}`} aria-pressed={past} onClick={openTravel} disabled={!!travelBusy && !past}>
            {past ? 'Return to tonight' : 'Travel in time'}
          </button>
        </div>
      </div>
      <div className="sky-how">
        <button type="button" className="sky-how-btn" aria-expanded={howOpen} onClick={() => setHowOpen(!howOpen)}>How to read this sky</button>
        {howOpen && (
          <p className="sky-how-panel">
            {past
              ? 'Past skies use exact dated daily chart closes, not exchange-certified closing prices. Brightness compares each close with its own last 200 observed closes; it is not a past Alpha score. Day moves need both the selected close and the verified immediately prior NSE session close from the same series. Missing or out-of-group stars remain faint.'
              : `Brightness is the published Alpha score — no score, a dim star. Colour is ${HEAT_LABELS[heat].toLowerCase()}: cool blue-white is cold, amber is hot. A halo that breathes marks a star that moved today, and every star shimmers a little, each at its own pace. A streak of light is a shooting star: a move so large for that close — the top one percent of the night, and at least five percent — that the sky marks it, rising or falling with its sign. Drag to look around; scroll or pinch to zoom; tap a star for its dossier.`}
          </p>
        )}
      </div>
      {travelBusy && <p className="sky-busy" role="status">{travelBusy}</p>}
      {!travelBusy && travelError && <p className="sky-busy" role="alert">{travelError}</p>}
      {past && pastRef.current && (
        <div className="sky-scrub">
          <label htmlFor="sky-when">Sky of <b>{pastDate && longDate(pastDate)}</b></label>
          <input id="sky-when" type="range" min={0} max={pastRef.current.axis.length - 1} value={pastRef.current.idx}
            onChange={(e) => scrub(Number(e.target.value))} />
          <span className="sky-scrub-range">{longDate(pastRef.current.axis[0])} — {longDate(pastRef.current.axis[pastRef.current.axis.length - 1])} · {num(cohortSize)} largest in {feed?.as_of ? `the ${longDate(feed.as_of)} screen` : 'the published screen'} by market value, not a historical ranking</span>
        </div>
      )}
      {selected && !past && (
        <aside className="sky-teaser" aria-label={`Dossier teaser for ${selected.name}`}>
          <button type="button" className="sky-teaser-x" aria-label="Close teaser" onClick={() => setSelected(null)}>×</button>
          <p className="sky-teaser-sym">{selected.sym} · {selected.sector ?? 'Unclassified'}</p>
          <h2 className="sky-teaser-name">{selected.name}</h2>
          <dl className="sky-teaser-grid">
            <div><dt>Price</dt><dd>{fin(selected.price) ? `₹${num(selected.price, 2)}` : '—'}{selected.lastDate ? <small> {longDate(selected.lastDate)}{selected.stale ? ' · flagged stale' : ''}</small> : ''}</dd></div>
            <div><dt>Alpha score</dt><dd>{fin(selected.comp) ? num(selected.comp, 1) : 'Not published'}</dd></div>
            <div><dt>RSI</dt><dd>{fin(selected.rsi) ? num(selected.rsi, 1) : '—'}</dd></div>
            <div><dt>Day move</dt><dd>{pct(selected.r1d, 1)}</dd></div>
            <div><dt>Score change</dt><dd>{fin(selected.dComp) ? `${selected.dComp > 0 ? '+' : ''}${num(selected.dComp, 1)}` : '—'}</dd></div>
          </dl>
          <p className="sky-teaser-note">Score 0–100: a weighted ranking of the company’s published financial strength — not a forecast. <a href="/about/#screen">What the score means</a></p>
          <a className="sky-teaser-link" href={companyHref(selected.sym)} onClick={() => {
            try {
              sessionStorage.setItem('alpha-sky-cam-v1', JSON.stringify({ cam: camRef.current, sym: selected.sym }));
              const c = heatColor(heat, selected);
              sessionStorage.setItem('alpha-sky-star', JSON.stringify({ sym: selected.sym, color: c ? rgb(c) : null }));
            } catch { /* the dossier still opens */ }
          }}>Open the full dossier</a>
        </aside>
      )}
      {selected && past && (
        <aside className="sky-teaser" aria-label={`About ${selected.name}`}>
          <button type="button" className="sky-teaser-x" aria-label="Close" onClick={() => setSelected(null)}>×</button>
          <p className="sky-teaser-sym">{selected.sym} · {selected.sector ?? 'Unclassified'}</p>
          <h2 className="sky-teaser-name">{selected.name}</h2>
          <dl className="sky-teaser-grid">
            <div><dt>Historical chart close</dt><dd>{pastSelected ? `₹${num(pastSelected.close, 2)}` : 'Unmeasured'}</dd></div>
            <div><dt>Prior session move</dt><dd>{fin(pastSelected?.change) ? pct(pastSelected.change, 2) : 'Unavailable'}</dd></div>
          </dl>
          <p className="sky-teaser-note">{!pastRef.current?.cohort.includes(selected.sym) ? 'Outside the historical group from the published screen.' :
            !pastSelected ? 'No completed chart close on the selected date.' : !verifiedPrior ? 'The prior exchange session could not be verified.' :
              pastSelected.change === null ? `No matching close for the prior session, ${longDate(verifiedPrior)}.` : `Compared with the ${longDate(verifiedPrior)} close from the same chart series.`}</p>
          <a className="sky-teaser-link" href={companyHref(selected.sym)}>Open today’s dossier</a>
        </aside>
      )}
    </div>
  );
}
