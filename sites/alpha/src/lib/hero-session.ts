/** Homepage presentation: only fresh same-session prints inside the published screen's universe. */
import type { LiveState } from '../islands/live.ts';
import { AGE_LIMIT } from './heat-map.ts';
const istOffset = 330 * 60 * 1000;

export function heroSession(state: LiveState, allowed: ReadonlySet<string>, asOf: string | null, now: number) {
  if (!state.fresh || state.phase === 'closed' || (asOf && state.session <= asOf)) return null;
  const valid: { symbol: string; move: number; time: number }[] = [];
  for (const [symbol, { px, prev, t, pct }] of state.quotes) {
    if (!allowed.has(symbol) || !Number.isFinite(px) || px <= 0 ||
        prev == null || !Number.isFinite(prev) || prev <= 0 || pct == null || !Number.isFinite(pct) ||
        !Number.isFinite(t) || t <= 0 || t * 1000 > now || now / 1000 - t > AGE_LIMIT) continue;
    if (new Date(t * 1000 + istOffset).toISOString().slice(0, 10) !== state.session) continue;
    valid.push({symbol, move: pct, time: t});
  }
  if (!valid.length) return null;
  const byMove = valid.sort((a,b) => b.move-a.move || a.symbol.localeCompare(b.symbol));
  return {
    measured: valid.length, up: valid.filter(q => q.move > 0).length, down: valid.filter(q => q.move < 0).length,
    newest: Math.max(...valid.map(q => q.time)),
    high: byMove[0].move > 0 ? byMove[0] : null,
    low: byMove.at(-1)!.move < 0 ? byMove.at(-1)! : null,
  };
}
