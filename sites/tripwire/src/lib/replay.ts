/* Setup Replay (Batch 3, item 17, 5 Dec 2026): a closed position replayed on the prices the ledger actually
 * recorded for it — the signal close, the entry, the first target on the day it was reached (when it was),
 * and the exit, with the written stop beside them. The ledger keeps these waypoints, not the daily path
 * between them, and the replay says so: it draws the recorded prices in order and invents nothing between.
 * Pure: the page passes the pick and its filed outcome in. */
export interface ReplayPick { id: string; sym: string; engine: string; asOf: string; ref: number; stop: number; horizon: number }
export interface ReplayOutcome {
  status: string; entry?: number | null; entryDay?: string | null; exit?: number | null; exitDay?: string | null;
  t1Hit?: boolean; t1Day?: string | null; t1Px?: number | null; r?: number | null; reason?: string | null; sessions?: number | null;
}
export interface Waypoint { label: string; day: string; price: number }
export interface Replay {
  pickId: string; sym: string; engine: string; stop: number; r: number | null;
  reason: string | null; sessions: number | null; waypoints: Waypoint[];
}

const price = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const day = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function replayFor(pick: ReplayPick, outcome: ReplayOutcome | undefined): Replay | null {
  if (!outcome || outcome.status !== 'closed') return null;
  if (!price(outcome.entry) || !day(outcome.entryDay) || !price(outcome.exit) || !day(outcome.exitDay)) return null;
  const waypoints: Waypoint[] = [];
  if (price(pick.ref) && day(pick.asOf)) waypoints.push({ label: 'Signal close', day: pick.asOf, price: pick.ref });
  waypoints.push({ label: 'Entry', day: outcome.entryDay, price: outcome.entry });
  if (outcome.t1Hit === true && price(outcome.t1Px) && day(outcome.t1Day))
    waypoints.push({ label: 'Target 1 reached', day: outcome.t1Day, price: outcome.t1Px });
  waypoints.push({ label: 'Exit', day: outcome.exitDay, price: outcome.exit });
  return {
    pickId: pick.id, sym: pick.sym, engine: pick.engine, stop: pick.stop,
    r: typeof outcome.r === 'number' && Number.isFinite(outcome.r) ? outcome.r : null,
    reason: outcome.reason ?? null,
    sessions: typeof outcome.sessions === 'number' && Number.isFinite(outcome.sessions) ? outcome.sessions : null,
    waypoints,
  };
}

/** Coverage, stated the way the Record states everything: how many of the closed positions carry the full
 *  set of recorded prices a replay needs, out of how many closed positions there are. */
export function replayCoverage(replays: readonly (Replay | null)[]): { withReplay: number; total: number } {
  return { withReplay: replays.filter((x) => x !== null).length, total: replays.length };
}
