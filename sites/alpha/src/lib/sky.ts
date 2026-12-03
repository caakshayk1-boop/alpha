/** The Market as a Sky — the pure geometry and colour of the flagship home.
 *  Every company in the published screen is a star; every sector is a constellation. A star's place is fixed by a
 *  seeded layout (the same screen always draws the same sky, on every device), its brightness is the published
 *  Alpha score, and its colour temperature is a heat reading (RSI, the day's move, or the score's own change).
 *  A missing figure never becomes a value: a company without a score is a dim star, not a bright one.
 *  Nothing here fetches or formats for display; the Sky island and the catalogue share these rules. */

export interface SkyStarInput {
  sym: string; name: string; sector: string | null;
  comp: number | null; rsi: number | null; r1d: number | null; dComp: number | null;
  price: number | null; mcap: number | null; lastDate: string | null; stale: boolean;
}

export interface PlacedStar extends SkyStarInput {
  x: number; y: number; sectorIndex: number; rank: number;
}

export interface SectorCluster {
  name: string; x: number; y: number; radius: number; count: number; bright: number;
}

export interface SkyLayout {
  stars: PlacedStar[]; sectors: SectorCluster[]; links: [number, number][];
  /** Parallel to links: the sector each constellation line belongs to, so a reveal can draw each
   *  constellation in turn instead of the whole sky's wiring appearing at once. */
  linkSector: number[];
  width: number; height: number;
}

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** FNV-1a over the string, then mulberry32: small, fast, and identical on every machine. */
export function seededRandom(seed: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const clusterRadius = (n: number) => 46 + 30 * Math.sqrt(n);

/** Lay out the whole universe. Deterministic: the same rows always produce the same sky. */
export function layoutSky(rows: readonly SkyStarInput[]): SkyLayout {
  const groups = new Map<string, SkyStarInput[]>();
  for (const r of rows) {
    const name = typeof r.sector === 'string' && r.sector.trim() ? r.sector.trim() : 'Unclassified';
    const g = groups.get(name); if (g) g.push(r); else groups.set(name, [r]);
  }
  const names = [...groups.keys()].sort((a, b) => (groups.get(b)!.length - groups.get(a)!.length) || a.localeCompare(b));

  /* Cluster centres: start on a phyllotaxis spiral, then relax circles apart so no two constellations overlap. */
  const centres = names.map((name, i) => {
    const R = clusterRadius(groups.get(name)!.length);
    const rad = 340 * Math.sqrt(i + 0.6), th = i * GOLDEN + 0.7;
    return { name, x: Math.cos(th) * rad, y: Math.sin(th) * rad * 0.78, radius: R };
  });
  for (let pass = 0; pass < 90; pass++) {
    let moved = false;
    for (let i = 0; i < centres.length; i++) for (let j = i + 1; j < centres.length; j++) {
      const a = centres[i], b = centres[j];
      let dx = b.x - a.x, dy = b.y - a.y; let d = Math.hypot(dx, dy);
      const need = a.radius + b.radius + 90;
      if (d < need) {
        if (d < 0.01) { dx = 1; dy = 0; d = 1; }
        const push = (need - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push; moved = true;
      }
    }
    if (!moved) break;
  }

  const stars: PlacedStar[] = [];
  const links: [number, number][] = [];
  const linkSector: number[] = [];
  const sectors: SectorCluster[] = [];
  centres.forEach((c, sectorIndex) => {
    const members = [...groups.get(c.name)!].sort((a, b) => (b.comp ?? -1) - (a.comp ?? -1) || a.sym.localeCompare(b.sym));
    const rng = seededRandom(`sector:${c.name}`);
    const base = stars.length;
    members.forEach((r, k) => {
      const rr = c.radius * Math.sqrt((k + 0.5) / members.length) * 0.94;
      const th = k * GOLDEN + rng() * 0.6;
      stars.push({ ...r, x: c.x + Math.cos(th) * rr, y: c.y + Math.sin(th) * rr * 0.92, sectorIndex, rank: k });
    });
    /* The constellation figure: a greedy nearest-neighbour path through the sector's brightest scored stars. */
    const brightIdx = members.map((m, k) => (fin(m.comp) ? base + k : -1)).filter((i) => i >= 0).slice(0, 16);
    if (brightIdx.length > 2) {
      const left = new Set(brightIdx.slice(1)); let cur = brightIdx[0];
      while (left.size) {
        let best = -1, bd = Infinity;
        for (const i of left) { const d = Math.hypot(stars[i].x - stars[cur].x, stars[i].y - stars[cur].y); if (d < bd) { bd = d; best = i; } }
        links.push([cur, best]); linkSector.push(sectorIndex); left.delete(best); cur = best;
      }
    }
    sectors.push({ name: c.name, x: c.x, y: c.y, radius: c.radius, count: members.length, bright: brightIdx.length });
  });

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const c of centres) {
    minX = Math.min(minX, c.x - c.radius); maxX = Math.max(maxX, c.x + c.radius);
    minY = Math.min(minY, c.y - c.radius); maxY = Math.max(maxY, c.y + c.radius);
  }
  const pad = 160, dx = pad - minX, dy = pad - minY;
  for (const s of stars) { s.x += dx; s.y += dy; }
  for (const c of sectors) { c.x += dx; c.y += dy; }
  return { stars, sectors, links, linkSector, width: maxX - minX + pad * 2, height: maxY - minY + pad * 2 };
}

/** Brightness is the score. No score: the faintest star in the sky, never a zero and never an average. */
export const starRadius = (comp: number | null): number =>
  fin(comp) ? 1.15 + Math.pow(Math.max(0, Math.min(100, comp)) / 100, 1.15) * 3.6 : 1.0;

/** In a past sky the score was not published, so brightness carries what the prices themselves say:
 *  how far the close sat from its own 200-day average, in percent, clamped to ±40. */
export const pastRadius = (pctFromAverage: number | null): number =>
  fin(pctFromAverage) ? 1.0 + ((Math.max(-40, Math.min(40, pctFromAverage)) + 40) / 80) * 3.0 : 1.0;

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ramp = (stops: [number, RGB][], t: number): RGB => {
  const x = Math.max(0, Math.min(1, t));
  for (let i = 1; i < stops.length; i++) {
    if (x <= stops[i][0]) {
      const [t0, c0] = stops[i - 1], [t1, c1] = stops[i], f = t1 === t0 ? 0 : (x - t0) / (t1 - t0);
      return [0, 1, 2].map((k) => Math.round(c0[k] + (c1[k] - c0[k]) * f)) as RGB;
    }
  }
  return stops[stops.length - 1][1];
};
/* Colour temperature: cool blue-white for cold readings, star-white at neutral, amber to ember for hot ones. */
const TEMP: [number, RGB][] = [[0, hex('#5E9BFF')], [0.3, hex('#9CC4FF')], [0.5, hex('#F4F1E6')], [0.72, hex('#FFC46B')], [1, hex('#FF6A4D')]];
const MOVE: [number, RGB][] = [[0, hex('#5E9BFF')], [0.5, hex('#F4F1E6')], [1, hex('#FFB84D')]];

export type HeatBasis = 'rsi' | 'day' | 'score';
export const HEAT_LABELS: Record<HeatBasis, string> = { rsi: 'RSI heat', day: 'The day’s move', score: 'Score change' };

/** The colour a star burns with under a heat basis. Missing heat is a neutral ember-grey, labelled as unmeasured. */
export function heatColor(basis: HeatBasis, row: { rsi: number | null; r1d: number | null; dComp: number | null }): RGB | null {
  if (basis === 'rsi') return fin(row.rsi) ? ramp(TEMP, row.rsi / 100) : null;
  if (basis === 'day') return fin(row.r1d) ? ramp(MOVE, (Math.max(-5, Math.min(5, row.r1d)) + 5) / 10) : null;
  return fin(row.dComp) ? ramp(MOVE, (Math.max(-15, Math.min(15, row.dComp)) + 15) / 30) : null;
}

export const rgb = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const UNMEASURED: RGB = [126, 140, 163];

/* ── the sky's life: twinkle and shooting stars ─────────────────────────────
   Life here is never decoration pasted on: the twinkle is each star's own (seeded by its symbol, so the same
   star breathes the same way on every device), and a shooting star happens only when the dated close says a
   move was exceptional. Both are pure functions of the published rows and the clock. */

export interface Twinkle { phase: number; periodMs: number; depth: number }

/** A star's twinkle character, derived from its symbol alone: a slow, shallow dip, never a strobe.
 *  Period 1.9–4.3s, depth 0.10–0.22 (the star dims by at most about a fifth, then returns). */
export function twinkleProfile(sym: string): Twinkle {
  const rnd = seededRandom(`twinkle:${sym}`);
  return { phase: rnd() * Math.PI * 2, periodMs: 1900 + rnd() * 2400, depth: 0.10 + rnd() * 0.12 };
}

/** The brightness multiplier at a moment: 1 at the top of the breath, 1 − depth at the bottom. */
export const twinkleAt = (t: Twinkle, now: number): number =>
  1 - t.depth * (0.5 + 0.5 * Math.sin((now / t.periodMs) * Math.PI * 2 + t.phase));

export interface ExceptionalMovers {
  /** The night's most exceptional dated rise and fall — at most one of each. Null when the night had none. */
  up: SkyStarInput | null; down: SkyStarInput | null;
  /** The bar a move had to clear, in percent: the greater of a 5% floor and the 99th percentile of the
   *  night's dated absolute moves. */
  threshold: number;
  /** How many stars carried a move dated to the close — the population the percentile was taken over. */
  dated: number;
}

/** Shooting stars are earned, not scheduled: a star streaks only if its move, dated to the published close
 *  and not flagged stale, clears the 99th percentile of that close's absolute moves AND a 5% floor (so a
 *  flat night draws no streaks at all). Fewer than 50 dated moves is too small a sky to call anything
 *  exceptional, and then there are none. */
export function exceptionalMovers(rows: readonly SkyStarInput[], asOf: string | null): ExceptionalMovers {
  const none: ExceptionalMovers = { up: null, down: null, threshold: Infinity, dated: 0 };
  if (!asOf) return none;
  const dated = rows.filter((r) => fin(r.r1d) && r.lastDate === asOf && r.stale !== true);
  if (dated.length < 50) return { ...none, dated: dated.length };
  const abs = dated.map((r) => Math.abs(r.r1d as number)).sort((a, b) => a - b);
  const p99 = abs[Math.min(abs.length - 1, Math.ceil(0.99 * abs.length) - 1)];
  const threshold = Math.max(5, p99);
  let up: SkyStarInput | null = null, down: SkyStarInput | null = null;
  for (const r of dated) {
    const v = r.r1d as number;
    if (v >= threshold && (!up || v > (up.r1d as number))) up = r;
    if (v <= -threshold && (!down || v < (down.r1d as number))) down = r;
  }
  return { up, down, threshold, dated: dated.length };
}
