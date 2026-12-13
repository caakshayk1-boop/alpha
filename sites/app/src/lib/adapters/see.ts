/* See: what the system sees. Market gate from the swing feed, engines and the review board from Tripwire's own build-time snapshot.
   Shapes only; every figure is passed through from its source with that source's date. */
import { lastFinishedSession, sessionsBetween, istClock } from '../../../../../apps/tripwire/src/calendar.ts';
import { day, pct, rSigned } from '../fmt.ts';

export type Fresh = { state: 'fresh' | 'pending' | 'stale' | 'missing'; asOf: string | null; behind: number | null; label: string };
/** How current a dated figure is, counted in exchange sessions. Pending is the evening of a session whose nightly run has not landed yet. */
export function freshness(asOf: string | null | undefined, nowMs: number): Fresh {
  if (!asOf) return { state: 'missing', asOf: null, behind: null, label: 'No date on this data, so it is not shown as current' };
  const last = lastFinishedSession(nowMs);
  const behind = asOf >= last ? 0 : sessionsBetween(asOf, last);
  if (behind === 0) return { state: 'fresh', asOf, behind, label: `As of the close of ${day(asOf)}` };
  if (behind === 1 && istClock(nowMs).day === last) return { state: 'pending', asOf, behind, label: `As of the close of ${day(asOf)} · today's close is not in yet` };
  return { state: 'stale', asOf, behind, label: `As of the close of ${day(asOf)} · ${behind} session${behind === 1 ? '' : 's'} behind` };
}

export type Signals = {
  data_through?: string; generated?: string; alertable?: boolean; alert_why?: string;
  gate?: { date: string; on: boolean; passed: number; checks: { rule: string; ok: boolean; value: string }[] };
  gate_history?: { d: string; on: boolean }[];
};
export type Market = {
  state: Fresh['state']; fresh: Fresh; asOf: string | null; generated: string | null; on: boolean | null; passed: number; total: number; line: string;
  checks: { rule: string; ok: boolean; value: string }[]; history: { d: string; on: boolean }[]; alerts: { on: boolean; why: string };
};
export function marketState(s: Signals | null | undefined, nowMs: number): Market {
  const g = s?.gate && typeof s.gate.on === 'boolean' ? s.gate : null;
  const asOf = s?.data_through ?? g?.date ?? null;
  const fresh = freshness(g ? asOf : null, nowMs);
  if (!g) return { state: 'missing', fresh, asOf: null, generated: null, on: null, passed: 0, total: 0, line: 'The market gate has not reported', checks: [], history: [], alerts: { on: false, why: 'No feed' } };
  const passed = g.checks.filter((c) => c.ok).length;
  return {
    state: fresh.state, fresh, asOf, generated: s?.generated ?? null, on: g.on, passed, total: g.checks.length,
    line: `Market gate ${g.on ? 'on' : 'off'}: ${passed} of ${g.checks.length} checks pass`,
    checks: g.checks, history: (s?.gate_history ?? []).slice(-20), alerts: { on: !!s?.alertable, why: s?.alert_why ?? '' },
  };
}

type TwEngine = { id: string; name: string; line: string; horizon: number; queued: number; n: number; totalR: number | null; winRate: number | null; avgR: number | null };
type TwQ = { id: string; title: string; items: { sym: string; engine: string; detail: string; r?: number | null }[] };
export type TwLike = { asOf: string | null; nextDay: string | null; book: { needed: number }; engines: TwEngine[]; queue: TwQ[] };

export type EngineCard = { id: string; name: string; line: string; horizon: number; queued: number; closes: number; result: string; win: string | null; winNote: string; avgR: string };
/** Engines as Tripwire scores them. A win rate is withheld until an engine has the closes the rules require. */
export function engineCards(t: TwLike): EngineCard[] {
  const need = t.book.needed;
  return t.engines.map((e) => ({
    id: e.id, name: e.name, line: e.line, horizon: e.horizon, queued: e.queued, closes: e.n, result: rSigned(e.totalR), avgR: rSigned(e.avgR),
    win: e.n >= need && e.winRate != null ? pct(e.winRate) : null,
    winNote: e.n >= need ? `${e.n} closes` : `Win rate withheld: ${e.n} of ${need} closes needed`,
  }));
}

const TITLES: Record<string, { title: string; empty: string }> = {
  closed: { title: 'Closed at the last close, on paper', empty: 'Nothing closed on paper at the last close.' },
  taken: { title: 'Taken tonight on paper', empty: 'Nothing was taken on paper tonight.' },
  skipped: { title: 'Passed over, with reasons', empty: 'Nothing was passed over tonight.' },
  due: { title: 'Due at the next session', empty: 'Nothing falls due at the next session.' },
};
export type BoardGroup = { id: string; title: string; count: number; empty: string; items: TwQ['items'] };
/** The review board: what the system did with each name at the last close. Empty groups stay, so an empty night reads as empty. */
export function boardGroups(t: TwLike): BoardGroup[] {
  return t.queue.map((q) => ({ id: q.id, title: TITLES[q.id]?.title ?? q.title, empty: TITLES[q.id]?.empty ?? 'Nothing here tonight.', count: q.items.length, items: q.items }));
}
