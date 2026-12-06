/** The Market Desk's arithmetic: every figure on the home console is an aggregate of the published screen,
    computed here, once, from the same rows every other Alpha surface reads. Nothing is estimated and nothing
    is carried from another edition: a figure the screen does not publish stays missing, and the surface that
    would show it renders its designed empty state instead. */
import { median, priceDay, type Screen, type ScreenRow } from '@askakshay/data';
import { exceptionalMovers, type SkyStarInput } from './sky.ts';

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const validSym = (r: ScreenRow) => /^[A-Za-z0-9&-]{1,20}$/.test(r.sym);
const sectorOf = (r: ScreenRow) => (typeof r.sector === 'string' && r.sector.trim() ? r.sector.trim() : 'Unclassified');

type Ev = { vet?: { s?: string }; q_conf?: number; g_conf?: number; v_conf?: number; tech_conf?: number; delta?: { comp?: unknown } };
const ev = (r: ScreenRow) => r as unknown as Ev;

/* ── the vitals strip ─────────────────────────────────────────────────────────
   Screened and held are counted from the rows themselves. The median is the median of the published
   composite scores (the same median the Catalogue's sector contents use per sector). Breadth is the
   screen's own published breadth block — the share of counted companies above their 200-day average —
   never recomputed here, so the Desk can never disagree with the screen that published it. */
export interface Vitals { screened: number; scored: number; median: number | null; held: number; above200: number | null; counted: number | null; asOf: string | null }
export function vitals(s: Screen): Vitals {
  const rows = s.rows.filter(validSym);
  const comps = rows.map((r) => r.comp).filter(fin).sort((a, b) => a - b);
  const medianScore = comps.length ? (comps.length % 2 === 1 ? comps[(comps.length - 1) / 2] : (comps[comps.length / 2 - 1] + comps[comps.length / 2]) / 2) : null;
  const b = (s.breadth ?? {}) as { above200?: unknown; counted?: unknown };
  return {
    screened: rows.length,
    scored: comps.length,
    median: medianScore,
    held: rows.filter((r) => ev(r).vet?.s === 'held').length,
    above200: fin(b.above200) ? b.above200 : null,
    counted: fin(b.counted) ? b.counted : null,
    asOf: priceDay(s.breadth?.as_of),
  };
}

/* ── market breadth: the market's state at this close, read from the screen's own published breadth
   block — never recomputed, so the gauge can never disagree with the screen that published it.
   Advancing, declining and counted are the block's own counts; the unchanged count is the one
   subtraction the block implies (counted − advancing − declining) and is only stated when all
   three inputs are published. This is a description of one close — a state, never a signal. */
export interface Breadth { asOf: string | null; above200: number | null; advancing: number | null; declining: number | null; counted: number | null; unchanged: number | null; atHigh52: number | null; atLow52: number | null }
export function breadthState(s: Screen): Breadth {
  const b = (s.breadth ?? {}) as { above200?: unknown; advancing?: unknown; declining?: unknown; counted?: unknown; at_52w_high?: unknown; at_52w_low?: unknown };
  const advancing = fin(b.advancing) ? b.advancing : null;
  const declining = fin(b.declining) ? b.declining : null;
  const counted = fin(b.counted) ? b.counted : null;
  return {
    asOf: priceDay(s.breadth?.as_of),
    above200: fin(b.above200) ? b.above200 : null,
    advancing, declining, counted,
    unchanged: advancing !== null && declining !== null && counted !== null ? counted - advancing - declining : null,
    /* The screen's own published counts of companies closing at a 52-week high and at a 52-week
       low, read from the block — never recounted from the rows (a row-level recount gives a
       different number: the block's counts follow the publisher's breakout rule and its mirror,
       not a price-versus-high comparison). Editions published before the low count existed carry
       no at_52w_low; it stays null there and the tile says so rather than deriving one. */
    atHigh52: fin(b.at_52w_high) ? b.at_52w_high : null,
    atLow52: fin(b.at_52w_low) ? b.at_52w_low : null,
  };
}

/* ── the funnel: how the tracked universe narrows to the Catalogue's shortlist (RULES pack, Alpha fix 3) ──
   Each stage is a true subset of the one above it, counted cumulatively from the same rows: a company
   counts at a stage only if it counted at every stage before. "Priced at this close" uses the same rule
   as the family's screenCoverage (the row's price date is the edition day), so the funnel's second stage
   can never disagree with the coverage sentence printed beside the table. The final narrowing — the
   reader's own filters — happens in the browser; the table's header count is that last stage, and the
   funnel says so rather than pretending to know it here. */
export interface FunnelStage { label: string; n: number }
export interface Funnel { universe: string | null; tracked: number | null; stages: FunnelStage[] }
export function funnelStages(s: Screen): Funnel {
  const rows = s.rows.filter(validSym);
  const at = priceDay(s.breadth?.as_of);
  const priced = rows.filter((r) => at !== null && priceDay(r.last_date) === at);
  const scored = priced.filter((r) => fin(r.comp));
  const clear = scored.filter((r) => ev(r).vet?.s !== 'held');
  const head = (s as unknown as { universe?: unknown; universe_size?: unknown });
  return {
    universe: typeof head.universe === 'string' && head.universe.trim() ? head.universe : null,
    tracked: fin(head.universe_size) && (head.universe_size as number) > 0 ? (head.universe_size as number) : null,
    stages: [
      { label: 'In this edition', n: rows.length },
      { label: 'Priced at this close', n: priced.length },
      { label: 'With a published score', n: scored.length },
      { label: 'Clear of the vet', n: clear.length },
    ],
  };
}

/* ── the movers board ─────────────────────────────────────────────────────────
   Score gainers and fallers rank the published score change (delta.comp, the change since the previous
   screen) — only where the screen published one; the board's footer states how many companies carry a
   published change. Shooting stars are earned by the Sky's existing rule, reused untouched: among rows
   dated to the published close and not flagged stale, a move at or beyond max(5%, the 99th percentile of
   the day's absolute moves); the single largest up and down qualify. */
export interface Mover { sym: string; name: string; delta: number; comp: number; prev: number; price: number | null; close: string | null; stale: boolean }
export interface Star { sym: string; name: string; move: number }
export interface Movers { gainers: Mover[]; fallers: Mover[]; changedCount: number; gainersCount: number; fallersCount: number; starUp: Star | null; starDown: Star | null; starDated: number }
const nameOf = (r: ScreenRow) => String(r.name ?? r.sym).replace(/\s+(Ltd\.?|Limited)$/i, '');
export function movers(s: Screen): Movers {
  const rows = s.rows.filter(validSym);
  /* comp is the published score; prev is the previous edition's score by the one subtraction the
     published delta implies (comp − delta) — the same derivation the Review's change inbox prints,
     so the two surfaces can never disagree about where a score came from. changedCount keeps its
     original basis (every published delta, scored or not) so the board's footer figure never moves. */
  const changedCount = rows.filter((r) => fin(ev(r).delta?.comp)).length;
  const changed = rows.filter((r) => fin(ev(r).delta?.comp) && fin(r.comp)).map((r) => { const delta = ev(r).delta!.comp as number; const comp = r.comp as number; return { sym: r.sym, name: nameOf(r), delta, comp, prev: Math.round((comp - delta) * 10) / 10, price: fin(r.price) ? r.price : null, close: priceDay(r.last_date), stale: (r as { stale?: unknown }).stale === true }; });
  const gainers = [...changed].filter((m) => m.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 5);
  const fallers = [...changed].filter((m) => m.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 5);
  /* The whole-edition counts behind the board's top five: every published delta's sign, counted
     over the same changed set the board slices — the hero's glance tiles restate these, so a
     tile can never disagree with the board it summarises. */
  const gainersCount = changed.filter((m) => m.delta > 0).length;
  const fallersCount = changed.filter((m) => m.delta < 0).length;
  const asOf = priceDay(s.breadth?.as_of);
  const inputs: SkyStarInput[] = rows.map((r) => ({
    sym: r.sym, name: nameOf(r), sector: sectorOf(r), comp: fin(r.comp) ? r.comp : null,
    rsi: fin(r.rsi) ? r.rsi : null, r1d: fin(r.r1d) ? r.r1d : null,
    dComp: fin(ev(r).delta?.comp) ? (ev(r).delta!.comp as number) : null,
    price: fin(r.price) ? r.price : null, mcap: fin(r.mcap_cr) ? r.mcap_cr : null,
    lastDate: priceDay(r.last_date), stale: (r as { stale?: unknown }).stale === true,
  }));
  const ex = exceptionalMovers(inputs, asOf);
  const star = (x: SkyStarInput | null): Star | null => (x && fin(x.r1d) ? { sym: x.sym, name: x.name, move: x.r1d } : null);
  return { gainers, fallers, changedCount, gainersCount, fallersCount, starUp: star(ex.up), starDown: star(ex.down), starDated: ex.dated };
}

/* ── the sector wall ──────────────────────────────────────────────────────────
   One card per sector, from the same grouping the Catalogue prints. The card carries only what a decision
   needs: how many companies, the median published score, how many the vet held, and the brightest company.
   STATUS CHIP RULE (deterministic, from the sector's median published score alone):
     median ≥ 50 → Strong · 45 ≤ median < 50 → Mixed · median < 45 → Weak.
   The held count is printed as its own figure and never folded into the chip, so the chip can always be
   re-derived from the number beside it. A sector with no published score at all gets no card — it stays in
   the Catalogue's list, and the wall's footer says how many companies that leaves out. */
export type SectorChip = 'Strong' | 'Mixed' | 'Weak';
export const sectorChip = (median: number): SectorChip => (median >= 50 ? 'Strong' : median >= 45 ? 'Mixed' : 'Weak');
export interface SectorCard { name: string; n: number; scored: number; median: number; held: number; top: { sym: string; name: string; comp: number }; chip: SectorChip; medDay: number | null; medWeek: number | null; nDay: number; nWeek: number }
/** The wall's reconciliation, computed from the same rows as the vitals so the two can never disagree
 *  (review A1–A3): `unscoredCompanies` is EVERY screened company without a published score — the same
 *  figure as screened − scored in the vitals — not just the companies in card-less groups. `offWall`
 *  counts the companies on no card at all (their group has no published score), with their held count,
 *  so the wall's own totals — cardCompanies + offWall.n = screened, cardHeld + offWall.held = held —
 *  are stated on the wall itself and always tie out. */
export interface SectorWall { cards: SectorCard[]; unscoredCompanies: number; offWall: { n: number; held: number }; cardCompanies: number; cardHeld: number }
export function sectorWall(s: Screen): SectorWall {
  const rows = s.rows.filter(validSym);
  const groups = new Map<string, ScreenRow[]>();
  for (const r of rows) {
    const g = groups.get(sectorOf(r)); if (g) g.push(r); else groups.set(sectorOf(r), [r]);
  }
  /* The move medians ride on this same grouping — one pass, one sector list, so the home's sector
     selector can never disagree with the wall about what a sector is or who is in it. Eligibility is
     the field's own rule (the row is priced at the edition close and not flagged stale — the same
     test summarise() and field() apply to a day move), and each window's median is the true median
     of the published per-company returns for that window. A sector with no eligible row in a window
     gets null for that window, never a zero. */
  const at = priceDay(s.breadth?.as_of);
  const fresh = (r: ScreenRow) => at !== null && priceDay(r.last_date) === at && (r as { stale?: unknown }).stale !== true;
  const cards: SectorCard[] = []; const offWall = { n: 0, held: 0 };
  for (const [name, grows] of groups) {
    const comps = grows.map((r) => r.comp).filter(fin).sort((a, b) => a - b);
    if (!comps.length) { offWall.n += grows.length; offWall.held += grows.filter((r) => ev(r).vet?.s === 'held').length; continue; }
    const medScore = comps.length % 2 === 1 ? comps[(comps.length - 1) / 2] : (comps[comps.length / 2 - 1] + comps[comps.length / 2]) / 2;
    const topRow = grows.reduce((best, r) => (fin(r.comp) && (!best || r.comp > (best.comp as number)) ? r : best), null as ScreenRow | null)!;
    const dayMoves = grows.filter((r) => fresh(r) && fin(r.r1d)).map((r) => r.r1d as number);
    const weekMoves = grows.filter((r) => fresh(r) && fin(r.r1w)).map((r) => r.r1w as number);
    cards.push({
      name, n: grows.length, scored: comps.length, median: medScore,
      held: grows.filter((r) => ev(r).vet?.s === 'held').length,
      top: { sym: topRow.sym, name: nameOf(topRow), comp: topRow.comp as number },
      chip: sectorChip(medScore),
      medDay: median(dayMoves), medWeek: median(weekMoves), nDay: dayMoves.length, nWeek: weekMoves.length,
    });
  }
  cards.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  return {
    cards,
    unscoredCompanies: rows.length - rows.filter((r) => fin(r.comp)).length,
    offWall,
    cardCompanies: cards.reduce((a, c) => a + c.n, 0),
    cardHeld: cards.reduce((a, c) => a + c.held, 0),
  };
}

/* ── the edition ring ─────────────────────────────────────────────────────────
   Completeness = the share of screened companies whose score confidence is FULL: all four published part
   confidences (quality, growth, value, trend — the source ladder the dossier prints) present and at 100%.
   A company missing any part, or with any part below 100%, is not full; a company whose confidences were
   not published at all counts in the denominator only. The ring never rounds up: the printed share is the
   true quotient to one decimal. */
export interface Completeness { full: number; total: number; pct: number }
export function editionCompleteness(s: Screen): Completeness {
  const rows = s.rows.filter(validSym);
  const parts = (r: ScreenRow) => [ev(r).q_conf, ev(r).g_conf, ev(r).v_conf, ev(r).tech_conf];
  const full = rows.filter((r) => parts(r).every((v) => fin(v) && v >= 0.999)).length;
  return { full, total: rows.length, pct: rows.length ? Math.round((full / rows.length) * 1000) / 10 : 0 };
}
