/* Build-time: the system's figures, gathered once per build from the live sites' own modules. A source that fails is an error state
   for the screens that need it, never a zero. */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { appData } from '@twsite/app/data.ts';
import { tripwireGlance } from '@twsite/lib/pnl-glance.ts';
import { rulebookGlance } from '@rbsite/lib/pnl-glance.ts';
import { marketState, engineCards, boardGroups, type Market, type EngineCard, type BoardGroup, type Signals } from './adapters/see.ts';
import { bookCards, type BookCard } from './adapters/books.ts';
import app from '../../../../configs/app.json';

export const BRAND = app.brand;
export const FLAGS = app.flags;
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));

type Got<T> = { ok: true; v: T } | { ok: false; error: string };
const attempt = <T,>(f: () => T): Got<T> => { try { return { ok: true, v: f() }; } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; } };

let cache: ReturnType<typeof gather> | null = null;
function gather() {
  const built = new Date();
  const sig = attempt(() => { const p = `${ROOT}public/signals.json`; return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as Signals) : null; });
  const tw = attempt(() => appData());
  const books = attempt(() => bookCards(tripwireGlance(), rulebookGlance()));
  const market: Got<Market> = sig.ok ? { ok: true, v: marketState(sig.v, built.getTime()) } : sig;
  const engines: Got<EngineCard[]> = tw.ok ? { ok: true, v: engineCards(tw.v) } : tw;
  const board: Got<BoardGroup[]> = tw.ok ? { ok: true, v: boardGroups(tw.v) } : tw;
  return { built: built.toISOString(), market, engines, board, books, twAsOf: tw.ok ? tw.v.asOf : null, twNext: tw.ok ? tw.v.nextDay : null, twBook: tw.ok ? tw.v.book : null };
}
export const system = () => (cache ??= gather());
export type { Market, EngineCard, BoardGroup, BookCard };
