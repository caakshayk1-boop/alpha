/** The browser side of the Desk, ported from the old Alpha (lib/deskStore.ts, lib/library.ts): the same keys and shapes, so every saved
 *  company, note, decision, checkpoint, screen and review snapshot carries over. A write is verified by reading it back. */
import { COLLECTIONS, COLLECTION_LABEL, mergeDesk, normaliseScreen, parseBackup, reportLines, type CollectionId, type DeskState, type SavedScreen } from './backup.ts';
import { parseJournal } from './journal.ts';
import { normaliseCard, type ResearchCard } from './card.ts';
import type { Snapshot } from './review.ts';

export const CARDS_KEY = 'alpha-cards-v1', CARDS_EVENT = 'alpha-cards-changed', REVIEW_KEY = 'alpha-reviewed', STORE_EVENT = 'alpha-store';
export const DESK_KEYS: Record<CollectionId, string> = { watchlist: 'alpha-watchlist', cards: CARDS_KEY, journal: 'alpha-journal', conditions: 'alpha-conditions', screens: 'alpha-screen-saved', reviews: REVIEW_KEY };
export const LAST_EXPORT_KEY = 'alpha-last-export';
type DeskStorage = Pick<Storage, 'getItem' | 'setItem'>;
const readLocal = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const json = (raw: string | null): unknown => { try { return JSON.parse(raw ?? 'null'); } catch { return null; } };
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const cardsFrom = (raw: string | null): ResearchCard[] => {
  const list = json(raw);
  return (Array.isArray(list) ? list : []).map(normaliseCard).flatMap((r) => r.ok ? [r.value] : []);
};
export function readCards(): ResearchCard[] { return cardsFrom(readLocal(CARDS_KEY)); }
export const parseScreens = (raw: string | null): SavedScreen[] => {
  const v = json(raw); return Array.isArray(v) ? v.map(normaliseScreen).filter((x): x is SavedScreen => !!x) : [];
};
function deskFrom(get: (key: string) => string | null): DeskState {
  const reviews = json(get(REVIEW_KEY));
  return { watchlist: strList(json(get(DESK_KEYS.watchlist))), cards: cardsFrom(get(CARDS_KEY)),
    journal: parseJournal(get(DESK_KEYS.journal)), conditions: strList(json(get(DESK_KEYS.conditions))),
    screens: parseScreens(get(DESK_KEYS.screens)),
    reviews: reviews && typeof reviews === 'object' && !Array.isArray(reviews) ? reviews as Record<string, Snapshot> : {} };
}
export function readDesk(): DeskState { return deskFrom(readLocal); }

function writeVerified(store: DeskStorage, key: string, text: string) {
  store.setItem(key, text);
  if (store.getItem(key) !== text) throw new Error('Storage write could not be verified.');
}
function announce(c: CollectionId) {
  window.dispatchEvent(c === 'cards' ? new Event(CARDS_EVENT) : c === 'reviews' ? new Event(REVIEW_KEY) : new CustomEvent(STORE_EVENT, { detail: DESK_KEYS[c] }));
}
/** Write the named collections, check each was kept, tell every view. Returns the collections that failed. */
export function writeDesk(next: DeskState, which: CollectionId[]): CollectionId[] {
  const failed: CollectionId[] = [];
  for (const c of which) {
    try { writeVerified(localStorage, DESK_KEYS[c], JSON.stringify(next[c])); }
    catch { failed.push(c); continue; }
    announce(c);
  }
  return failed;
}

export type DeskRestoreResult = { kind: 'invalid' | 'blocked' | 'partial' | 'complete' | 'unchanged'; heading: string; lines: string[] };
const knownShape = (c: CollectionId, value: unknown) =>
  value === null || (c === 'reviews' ? typeof value === 'object' && !Array.isArray(value)
    : Array.isArray(value) || (c === 'journal' && typeof value === 'object'
      && Array.isArray((value as { entries?: unknown }).entries)));

/** Merge only what is freshly readable, and report only what was verified. Browser storage is not a multi-key transaction. */
export function restoreDeskFile(text: string, open: () => DeskStorage = () => localStorage, onSaved = announce): DeskRestoreResult {
  const parsed = parseBackup(text);
  if (!parsed.ok) return { kind: 'invalid', heading: 'Backup not imported', lines: [parsed.error] };
  let store: DeskStorage;
  try { store = open(); }
  catch { return { kind: 'blocked', heading: 'Browser storage could not be opened', lines: ['This import made no changes. Keep the file and choose it again when browser storage is available.'] }; }
  const before = new Map<string, string | null>(), results = new Map<CollectionId, string>();
  const readable: [CollectionId, unknown][] = [];
  for (const c of COLLECTIONS) {
    if (!(c in parsed.data)) continue;
    const key = DESK_KEYS[c];
    try {
      const raw = store.getItem(key);
      if (!knownShape(c, JSON.parse(raw ?? 'null'))) throw new Error('Unrecognised existing data');
      before.set(key, raw);
      readable.push([c, parsed.data[c]]);
    } catch {
      results.set(c, `${COLLECTION_LABEL[c]}: not imported. Existing browser data could not be read safely.`);
    }
  }
  const merged = mergeDesk(deskFrom((key) => before.get(key) ?? null), Object.fromEntries(readable));
  let saved = 0, failed = results.size;
  for (const c of COLLECTIONS) {
    if (!merged.report[c]) continue;
    const key = DESK_KEYS[c], previous = before.get(key) ?? null;
    const line = reportLines({ ...merged, report: { [c]: merged.report[c] } })[0];
    if (!merged.changed.includes(c)) { results.set(c, line); continue; }
    try {
      // Don't overwrite a different version observed since preparing this collection.
      if (store.getItem(key) !== previous) {
        failed++;
        results.set(c, `${COLLECTION_LABEL[c]}: not imported. Browser data changed while preparing this import.`);
        continue;
      }
      writeVerified(store, key, JSON.stringify(merged.next[c]));
    } catch {
      failed++;
      let unchanged = false;
      try { unchanged = store.getItem(key) === previous; } catch { /* no evidence of a retained version */ }
      results.set(c, unchanged ? `${COLLECTION_LABEL[c]}: not saved. Previously saved data was unchanged.`
        : `${COLLECTION_LABEL[c]}: could not confirm what the browser saved. Keep this backup.`);
      continue;
    }
    saved++;
    results.set(c, line);
    // A view notification is not evidence that can overturn a verified write.
    try { onSaved(c); } catch { /* the importer will refresh its own view */ }
  }
  const kind = failed ? (saved ? 'partial' : 'blocked') : (saved ? 'complete' : 'unchanged');
  const headings = { partial: 'Part of the backup was saved', blocked: 'No new changes could be confirmed', complete: 'Backup saved in this browser', unchanged: 'No changes needed' };
  const lines = [...COLLECTIONS.flatMap((c) => results.has(c) ? [results.get(c)!] : []), ...parsed.warnings];
  if (failed) lines.push('Keep the backup. If storage is available again, choose the same file to retry. Verified items will not be added twice.');
  return { kind, heading: headings[kind], lines };
}

export const readLastExport = (): string | null => { try { return localStorage.getItem(LAST_EXPORT_KEY); } catch { return null; } };
export const markExported = (now = new Date()) => { const at = now.toISOString(); try { localStorage.setItem(LAST_EXPORT_KEY, at); } catch { /* not recorded */ } return at; };
/** Can this browser keep anything at all? A write-and-remove probe: private windows and blocked storage
 *  answer no, and the Desk says so up front instead of letting an empty desk look like lost data (P0-1). */
export function storageWorks(): boolean {
  try {
    const k = 'alpha-storage-probe';
    localStorage.setItem(k, '1');
    const ok = localStorage.getItem(k) === '1';
    localStorage.removeItem(k);
    return ok;
  } catch { return false; }
}
export function downloadText(name: string, text: string, type = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
