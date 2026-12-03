/* The engine wall's status chip (the Control Room, 4 Dec 2026): one word per engine, derived deterministically from the
   canonical record — the ledger view's own lifecycles and the recorded session list. No other input, no second version of
   any figure: the chip reads the same closes the scoreboard sums.
 *
 * The rule, in order (the first that matches wins):
 *   1. Cooling down — the engine holds no open position, its most recent close lost money (net R < 0), and that close is
 *      at most 5 recorded sessions behind the latest recorded session. A flat engine just off a loss is sitting out.
 *   2. In drawdown — the engine's last five closes (all of them, if fewer) sum to a negative net R. Recent form is negative,
 *      whether or not it currently holds positions.
 *   3. Active — everything else, including an engine with no closes yet: it ran at the last close and is observing.
 * "Recent R" is the trailing-five sum; it is returned with the chip so the card can show the basis, never a bare colour. */
export interface WallLifecycle { engine: string; owner: string; state: string; exitDay: string | null; r: number | null }
export type EngineState = 'active' | 'drawdown' | 'cooling';
export interface EngineStatus {
  state: EngineState;
  word: string;
  open: number;
  awaiting: number;
  /** Net R of the last five closes; null when the engine has no closes. */
  trailingR: number | null;
  /** Recorded sessions between the most recent close and the latest recorded session; null when there is no close. */
  sessionsSinceClose: number | null;
}

const WORDS: Record<EngineState, string> = { active: 'Active', drawdown: 'In drawdown', cooling: 'Cooling down' };
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function engineStatus(engine: string, lifecycles: readonly WallLifecycle[], sessions: readonly string[]): EngineStatus {
  const mine = lifecycles.filter((x) => x.owner === 'engine' && x.engine === engine);
  const open = mine.filter((x) => x.state === 'open').length;
  const awaiting = mine.filter((x) => x.state === 'awaiting').length;
  const closed = mine
    .filter((x) => x.state === 'closed' && x.exitDay && finite(x.r))
    .sort((a, b) => String(a.exitDay).localeCompare(String(b.exitDay)));
  const last = closed.at(-1);
  const trailing = closed.slice(-5);
  const trailingR = trailing.length ? Math.round(trailing.reduce((a, x) => a + (x.r as number), 0) * 100) / 100 : null;
  const lastIdx = last ? sessions.indexOf(last.exitDay as string) : -1;
  const sessionsSinceClose = last && lastIdx >= 0 ? sessions.length - 1 - lastIdx : null;

  let state: EngineState = 'active';
  if (open === 0 && last && (last.r as number) < 0 && sessionsSinceClose !== null && sessionsSinceClose <= 5) state = 'cooling';
  else if (trailingR !== null && trailingR < 0) state = 'drawdown';
  return { state, word: WORDS[state], open, awaiting, trailingR, sessionsSinceClose };
}
