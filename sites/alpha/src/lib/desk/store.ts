/** The browser side of the Desk, ported from the old Alpha (lib/deskStore.ts, lib/library.ts): the same keys and shapes, so every saved
 *  company, note, decision, checkpoint, screen and review snapshot carries over. A write is verified by reading it back. */
import { normaliseScreen, type CollectionId, type DeskState, type SavedScreen } from './backup.ts';
import { parseJournal } from './journal.ts';
import { normaliseCard, type ResearchCard } from './card.ts';
import type { Snapshot } from './review.ts';
import { saveVerified, storageAvailable } from '@askakshay/ui/storage';

export const CARDS_KEY = 'alpha-cards-v1', CARDS_EVENT = 'alpha-cards-changed', REVIEW_KEY = 'alpha-reviewed', STORE_EVENT = 'alpha-store';
export const DESK_KEYS: Record<CollectionId, string> = { watchlist: 'alpha-watchlist', cards: CARDS_KEY, journal: 'alpha-journal', conditions: 'alpha-conditions', screens: 'alpha-screen-saved', reviews: REVIEW_KEY };
export const LAST_EXPORT_KEY = 'alpha-last-export';
const json = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } };
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
export function readCards(): ResearchCard[] { try { const raw = localStorage.getItem(CARDS_KEY); const list = raw ? JSON.parse(raw) : []; return (Array.isArray(list) ? list : []).map(normaliseCard).flatMap((r) => (r.ok ? [r.value] : [])); } catch { return []; } }
export const parseScreens = (raw: string | null): SavedScreen[] => { try { const v = JSON.parse(raw ?? '[]'); return Array.isArray(v) ? v.map(normaliseScreen).filter((x): x is SavedScreen => !!x) : []; } catch { return []; } };
export function readDesk(): DeskState {
  const rv = json(REVIEW_KEY); let journal: DeskState['journal'] = []; let screens: SavedScreen[] = [];
  try { journal = parseJournal(localStorage.getItem(DESK_KEYS.journal)); } catch { /* blocked */ }
  try { screens = parseScreens(localStorage.getItem(DESK_KEYS.screens)); } catch { /* blocked */ }
  return { watchlist: strList(json(DESK_KEYS.watchlist)), cards: readCards(), journal, conditions: strList(json(DESK_KEYS.conditions)), screens, reviews: rv && typeof rv === 'object' && !Array.isArray(rv) ? (rv as Record<string, Snapshot>) : {} };
}
/** Write the named collections, check each was kept (the shared verified save), tell every view. Returns the collections that failed. */
export function writeDesk(next: DeskState, which: CollectionId[]): CollectionId[] {
  const failed: CollectionId[] = [];
  for (const c of which) {
    const key = DESK_KEYS[c];
    let text: string;
    try { text = JSON.stringify(next[c]); } catch { failed.push(c); continue; }
    if (!saveVerified(key, text)) { failed.push(c); continue; }
    window.dispatchEvent(c === 'cards' ? new Event(CARDS_EVENT) : c === 'reviews' ? new Event(REVIEW_KEY) : new CustomEvent(STORE_EVENT, { detail: key }));
  }
  return failed;
}
/** Can this browser keep anything at all? The shared write-and-remove probe, under the Desk's historical
 *  probe key: private windows and blocked storage answer no, and the Desk says so up front instead of
 *  letting an empty desk look like lost data (P0-1). */
export function storageWorks(): boolean {
  return storageAvailable(undefined, 'alpha-storage-probe');
}
export const readLastExport = (): string | null => { try { return localStorage.getItem(LAST_EXPORT_KEY); } catch { return null; } };
export const markExported = (now = new Date()) => { const at = now.toISOString(); saveVerified(LAST_EXPORT_KEY, at); /* an unkept mark is simply not recorded */ return at; };
export function downloadText(name: string, text: string, type = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
