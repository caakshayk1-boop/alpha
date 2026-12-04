/* The live gate seam (5 Dec 2026). The gate surfaces are rendered at build time from the Swing feed the
 * engines pipeline commits to this repository (lib/load.ts reads public/signals.json), but that commit
 * triggers no Tripwire rebuild — the engines job dispatches Alpha's deploy, not this site's — so a build
 * could sit a gate generation behind the feed for a day and say nothing about it. The browser therefore
 * asks the Worker (/api/gate, which reads the same committed file from the repository's main branch at
 * request time, the way /api/ledger and /api/factors already do) and replaces the build's gate only when
 * the live gate is dated later. One generation or the other, whole: never a blend. Pure: the script
 * passes both feeds in. */
export interface GateCheck { rule: string; ok: boolean; value: string }
export interface GateState { date: string; on: boolean; passed: number; checks: GateCheck[] }
export interface GateFeed { gate: GateState; gate_history: { d: string; on: boolean }[]; data_through: string | null; generated: string | null }

const dayOk = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** A raw payload (the Worker's /api/gate answer, or the feed itself) read as a gate feed, or null.
 *  The same strictness composeBarometer applies: a gate without a boolean state and an ISO date is
 *  not a gate, and a check without its rule and verdict is not a check. */
export function parseGateFeed(raw: unknown): GateFeed | null {
  if (!raw || typeof raw !== 'object') return null;
  const feed = raw as { gate?: unknown; gate_history?: unknown; data_through?: unknown; generated?: unknown };
  const gate = feed.gate as { date?: unknown; on?: unknown; passed?: unknown; checks?: unknown } | null | undefined;
  if (!gate || typeof gate !== 'object' || typeof gate.on !== 'boolean' || !dayOk(gate.date)) return null;
  if (!Array.isArray(gate.checks)) return null;
  const checks: GateCheck[] = [];
  for (const c of gate.checks as { rule?: unknown; ok?: unknown; value?: unknown }[]) {
    if (!c || typeof c.rule !== 'string' || typeof c.ok !== 'boolean') return null;
    checks.push({ rule: c.rule, ok: c.ok, value: typeof c.value === 'string' ? c.value : '' });
  }
  const passed = typeof gate.passed === 'number' && Number.isFinite(gate.passed) ? gate.passed : checks.filter((c) => c.ok).length;
  const history = (Array.isArray(feed.gate_history) ? feed.gate_history : [])
    .filter((h): h is { d: string; on: boolean } => !!h && typeof h === 'object' && dayOk((h as { d?: unknown }).d) && typeof (h as { on?: unknown }).on === 'boolean')
    .map((h) => ({ d: h.d, on: h.on }));
  return {
    gate: { date: gate.date, on: gate.on, passed, checks },
    gate_history: history,
    data_through: typeof feed.data_through === 'string' ? feed.data_through : null,
    generated: typeof feed.generated === 'string' ? feed.generated : null,
  };
}

/** The feed a gate surface should state: the live one only when it parses and its gate is dated later
 *  than the build's. Equal is the build's own generation; older is a stale answer and is refused. */
export function pickGateFeed(build: GateFeed | null, liveRaw: unknown): GateFeed | null {
  const live = parseGateFeed(liveRaw);
  if (!live) return build;
  if (!build) return live;
  return live.gate.date > build.gate.date ? live : build;
}
