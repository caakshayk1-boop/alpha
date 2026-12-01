/** Corporate actions in a daily price series (1 Dec 2026). Standalone and dependency-free on purpose: it is the core of the planned open-source
 *  library ("Indian market price history you can trust", docs/family/STACK.md), so it takes plain bars and returns plain findings.
 *
 *  A split, bonus or consolidation shows up in an UNADJUSTED series as an overnight jump whose size is a simple ratio (a 1:1 bonus or a
 *  2-for-1 split halves the price; a 1:2 bonus takes it to two thirds), far beyond what the stock's own price band allows. Yahoo re-quotes
 *  the whole history after such an event, so in an ADJUSTED series the jump disappears and the old levels must move instead (tracker.ts,
 *  `rebase`). This module answers the question in between: did the basis change after a level was recorded, and was it carried through? */

export interface DayBar { t: number; o: number; c: number }
export interface Break { day: string; ratio: number; label: string; move: number }

/** The ratios NSE corporate actions produce: new price as a share of the old. Splits (face value 10 to 5, 2, 1), bonuses (1:1, 1:2, 2:1,
 *  3:1, 4:1) and their reverse (consolidations). */
export const ACTION_RATIOS: readonly { ratio: number; label: string }[] = [
  { ratio: 1 / 2, label: '1:1 bonus or 2-for-1 split' }, { ratio: 2 / 3, label: '1:2 bonus' }, { ratio: 1 / 3, label: '2:1 bonus or 3-for-1 split' },
  { ratio: 1 / 4, label: '3:1 bonus or 4-for-1 split' }, { ratio: 1 / 5, label: '4:1 bonus or 5-for-1 split' }, { ratio: 1 / 10, label: '10-for-1 split' },
  { ratio: 2, label: '1-for-2 consolidation' }, { ratio: 5, label: '1-for-5 consolidation' }, { ratio: 10, label: '1-for-10 consolidation' },
];

const istDay = (t: number) => new Date((t + 19800) * 1000).toISOString().slice(0, 10);

/** Overnight jumps that match an action ratio. A jump counts only when it is larger than any ordinary day can be (`minMove`, default 30%:
 *  NSE's widest price band is 20%, so a 30% gap between one close and the next open is not trading) AND lands within `tolerance` of a ratio. */
export function detectBreaks(bars: readonly DayBar[], { tolerance = 0.04, minMove = 0.3 }: { tolerance?: number; minMove?: number } = {}): Break[] {
  const out: Break[] = [];
  for (let i = 1; i < bars.length; i++) {
    const prev = bars[i - 1].c, open = bars[i].o;
    if (!(prev > 0) || !(open > 0)) continue;
    const r = open / prev; if (Math.abs(r - 1) < minMove) continue;
    const hit = ACTION_RATIOS.find((a) => Math.abs(r / a.ratio - 1) <= tolerance);
    if (hit) out.push({ day: istDay(bars[i].t), ratio: hit.ratio, label: hit.label, move: Math.round((r - 1) * 1000) / 10 });
  }
  return out;
}

/** Is a level recorded on `asOf` (at price `ref`) still on the basis of these bars? `same`: the bar of asOf closes at ref (within 0.6%),
 *  so the series was not re-quoted and every later level compares directly. `requoted`: the history was re-quoted by `factor` (rebase it).
 *  `broken`: the series was not re-quoted, yet a corporate action happened after asOf, so a stop or target recorded at ref now sits on the
 *  old basis and compares against the new prices wrongly. `unknown`: no bar for asOf. */
export function levelBasis(bars: readonly DayBar[], asOf: string, ref: number): { state: 'same' | 'requoted' | 'broken' | 'unknown'; factor: number; breaks: Break[] } {
  const i = bars.findIndex((b) => istDay(b.t) === asOf);
  if (i < 0 || !(ref > 0)) return { state: 'unknown', factor: 1, breaks: [] };
  const f = bars[i].c / ref;
  if (Math.abs(f - 1) > 0.006) return { state: 'requoted', factor: f, breaks: [] };
  const after = detectBreaks(bars.slice(i));
  return after.length ? { state: 'broken', factor: 1, breaks: after } : { state: 'same', factor: 1, breaks: [] };
}
