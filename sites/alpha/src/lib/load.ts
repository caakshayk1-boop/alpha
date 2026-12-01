/** The day's data, read once per build and shared by every page (the build runs when the data repository publishes). */
import { readFeed, summarise, field, universe, movers, type Screen } from '@askakshay/data';

let screenP: Promise<Screen> | null = null;
export const screen = () => (screenP ??= readFeed<Screen>('screen'));
export const day = async () => { const s = await screen(); return { summary: summarise(s), field: field(s), universe: universe(s), movers: movers(s) }; };

const json = async <T,>(url: string, ms = 20000): Promise<T | null> => { try { const r = await fetch(url, { signal: AbortSignal.timeout(ms) }); return r.ok ? ((await r.json()) as T) : null; } catch { return null; } };
/** What Tripwire's three rules wrote at the last recorded close, from its public ledger. Null when it cannot be read: missing stays missing. */
export async function tripwireNight() {
  const j = await json<{ ledger?: { schema?: string; days?: { asOf: string; engines: Record<string, { eligible: number; passed: number; picked: number }> }[]; outcomes?: Record<string, { status: string }> } }>('https://tripwire.askakshay.com/api/ledger');
  const L = j?.ledger; if (!L || L.schema !== 'tripwire-ledger/1' || !L.days?.length) return null;
  const last = [...L.days].sort((a, b) => a.asOf.localeCompare(b.asOf)).at(-1)!; const eng = Object.values(last.engines);
  const outs = Object.values(L.outcomes ?? {});
  return { asOf: last.asOf, rules: eng.length, fired: eng.filter((e) => e.picked > 0).length, entries: eng.reduce((a, e) => a + e.picked, 0), eligible: Math.max(...eng.map((e) => e.eligible)), open: outs.filter((o) => o.status === 'open').length, pending: outs.filter((o) => o.status === 'pending').length };
}
/** Rulebook's paper book headline and ledger date. */
export async function rulebookBook() {
  const [hub, fresh] = await Promise.all([json<{ headline?: string }>('https://lockedfree.askakshay.com/data/hub.json'), json<{ files?: { id: string; asOf: string }[] }>('https://lockedfree.askakshay.com/data/freshness.json')]);
  return { headline: hub?.headline ?? null, ledger: fresh?.files?.find((f) => f.id === 'ledger')?.asOf ?? null };
}
