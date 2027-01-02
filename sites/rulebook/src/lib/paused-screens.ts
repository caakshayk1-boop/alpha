/* What a paused screen did, for the one line the public record owes it (2 Jan 2027, owner: "add the Magic Formula line"). Every other figure
   on the site leaves paused screens out, so this is the only reader of the stored file's rows for them. Read from the ledger, never typed. */
import type { Ledger } from '@rb/ledger.ts';
import { PAUSED, SCREENS } from '../../../../apps/lockedfree/src/lib/screens.ts';

export interface PausedScreen { id: string; name: string; on: string; closed: number; net: number }
export function pausedScreens(L: Pick<Ledger, 'picks' | 'book_days'>): PausedScreen[] {
  return Object.entries(PAUSED).flatMap(([id, { on }]) => {
    const closed = L.picks.filter((p) => p.screen_id === id && p.status === 'closed').length;
    const last = L.book_days.filter((d) => d.screen_id === id).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
    return closed && last && last.open_n === 0 ? [{ id, name: SCREENS.find((s) => s.id === id)?.name ?? id, on, closed, net: last.realised }] : [];
  });
}
