/** The Review's Phase 4 layer (DESIGN.md §8.6 addendum): the screen-wide inbox's batch and its
 *  contradiction check, built from the two published views of the same edition this page already
 *  holds — the changes feed (lib/changes.ts's edition changes, computed from the full screen)
 *  and the lite feed's figures (the values /data/screen-lite.json publishes for the same rows:
 *  price, the edition-checked day move, the score, the RSI — the lite endpoint's own columns,
 *  recomputed here with the same rules the endpoint uses, from the same screen the build read).
 *
 *  The batch groups the edition's changes through @askakshay/data's batchChanges with the feed's
 *  own published counts as totals, so items the feed counted but did not list stand in the
 *  remainder, counted per kind. The contradiction check compares the changes feed's printed
 *  figures against the lite feed's for the same company, metric and edition date; agreement —
 *  the normal case — changes nothing on the page, and a disagreement is returned for the page to
 *  flag on the affected row, both values and both sources, never resolved here. */
import {
  batchChanges, detectContradictions, priceDay,
  type BatchChangeItem, type ChangeBatch, type Contradiction, type PublishedFigure, type Screen,
} from '@askakshay/data';
import { GROUP_CAP, type EditionChanges } from './changes.ts';
import { editionDayMove } from './screener-price.ts';
import { longDate } from './format.ts';

const num1 = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct1 = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export const FEED_SOURCE = 'Alpha screen — changes feed';
export const LITE_SOURCE = 'Alpha screen — lite feed';

const ENTRANT_CAVEAT = '“New to the screen” means the company carries no previous-edition comparison in the published feed. It does not by itself say the company is newly listed.';
const EXIT_CAVEAT = '“Left the screen” means the screen’s own published universe no longer includes the company. It does not by itself say the company delisted or stopped trading.';

/** The batch for the screen-wide inbox, from the edition changes the page already computed.
 *  Items mirror the evidence records the page registers (same ids, same strings); entrants the
 *  page carries no record for (no score and no price) are counted in the totals only. */
export function reviewBatch(ch: EditionChanges, scoreMethod: string, scoreCaveat: string): ChangeBatch {
  const editionDate = ch.asOf ? `edition of ${longDate(ch.asOf)}` : undefined;
  const items: BatchChangeItem[] = [];
  for (const it of ch.scoreChanges) {
    items.push({
      kind: 'score', sym: it.sym, name: it.name, magnitude: it.delta, evidenceId: `chg-score-${it.sym}`,
      detail: `Score ${num1(it.to)}, ${it.delta > 0 ? 'up' : 'down'} ${num1(Math.abs(it.delta))} (was ${num1(it.from)})`,
      evidence: { source: 'Alpha screen', ...(editionDate ? { date: editionDate } : {}), method: scoreMethod, caveat: scoreCaveat },
    });
  }
  for (const it of ch.bigMoves) {
    items.push({
      kind: 'move', sym: it.sym, name: it.name, magnitude: it.move, evidenceId: `chg-move-${it.sym}`,
      detail: `${pct1(it.move)}${it.price !== null ? ` · ₹${num1(it.price)}` : ''}`,
      evidence: { source: 'Alpha screen', ...(it.close ? { date: longDate(it.close) } : {}) },
    });
  }
  for (const it of ch.rsiChanges) {
    items.push({
      kind: 'rsi', sym: it.sym, name: it.name, magnitude: it.delta, evidenceId: `chg-rsi-${it.sym}`,
      detail: `RSI state ${it.fromBand} → ${it.toBand} (${num1(it.from)} → ${num1(it.to)})`,
      evidence: { source: 'Alpha screen', ...(editionDate ? { date: editionDate } : {}) },
    });
  }
  for (const it of ch.entrants) {
    if (it.score === null && it.price === null) continue;
    items.push({
      kind: 'entrant', sym: it.sym, name: it.name, magnitude: null, evidenceId: `chg-new-${it.sym}`,
      detail: `${it.score !== null ? `Score ${num1(it.score)}` : ''}${it.score !== null && it.price !== null ? ' · ' : ''}${it.price !== null ? `₹${num1(it.price)}` : ''}`,
      evidence: { source: 'Alpha screen', ...(editionDate ? { date: editionDate } : {}), caveat: ENTRANT_CAVEAT },
    });
  }
  for (const it of ch.departures) {
    items.push({
      kind: 'exit', sym: it.sym, name: it.name, magnitude: null, evidenceId: `chg-left-${it.sym}`,
      detail: 'Left the screen',
      evidence: { source: 'Alpha screen', ...(editionDate ? { date: editionDate } : {}), caveat: EXIT_CAVEAT },
    });
  }
  return batchChanges(items, {
    asOf: ch.asOf, cap: GROUP_CAP,
    totals: {
      score: ch.scoreMaterial, move: ch.bigMoveCount, rsi: ch.rsiChangeCount,
      entrant: ch.newCount ?? ch.entrants.length, exit: ch.leftCount ?? ch.departures.length,
    },
  });
}

/** The changes feed's printed figures for the changes this edition lists — the values the
 *  screen-wide rows print, in the feed's own formatting. */
export function feedFigures(ch: EditionChanges): PublishedFigure[] {
  const out: PublishedFigure[] = [];
  for (const it of ch.scoreChanges) out.push({ entity: it.sym, metric: 'score', value: num1(it.to), numeric: it.to, asOf: ch.asOf, source: FEED_SOURCE, evidenceId: `chg-score-${it.sym}` });
  for (const it of ch.bigMoves) out.push({ entity: it.sym, metric: 'day move', value: pct1(it.move), numeric: it.move, asOf: ch.asOf, source: FEED_SOURCE, evidenceId: `chg-move-${it.sym}` });
  for (const it of ch.rsiChanges) out.push({ entity: it.sym, metric: 'RSI', value: num1(it.to), numeric: it.to, asOf: ch.asOf, source: FEED_SOURCE, evidenceId: `chg-rsi-${it.sym}` });
  return out;
}

/** The lite feed's printed figures for the same rows — the lite endpoint's own columns and rules
 *  (its day move is the edition-checked one, exactly as screen-lite.json.ts computes it). */
export function liteFigures(s: Screen, asOf: string | null): PublishedFigure[] {
  const out: PublishedFigure[] = [];
  for (const r of s.rows) {
    if (fin(r.comp)) out.push({ entity: r.sym, metric: 'score', value: num1(r.comp), numeric: r.comp, asOf, source: LITE_SOURCE });
    const mv = editionDayMove(r.r1d, priceDay(r.last_date), asOf, (r as { stale?: unknown }).stale === true);
    if (mv !== null) out.push({ entity: r.sym, metric: 'day move', value: pct1(mv), numeric: mv, asOf, source: LITE_SOURCE });
    if (fin(r.rsi)) out.push({ entity: r.sym, metric: 'RSI', value: num1(r.rsi), numeric: r.rsi, asOf, source: LITE_SOURCE });
  }
  return out;
}

/** The Review's contradiction check: the changes feed against the lite feed, same edition. */
export function reviewContradictions(ch: EditionChanges, s: Screen): Contradiction[] {
  return detectContradictions(feedFigures(ch), liteFigures(s, ch.asOf));
}
