/** The Compare Tray's store (master document, widget 13): up to four companies, kept on this device only.
 *  The tray and every toggle read and write through here, so a choice made on any page is the same choice. */
import { saveVerified } from '@askakshay/ui/storage';
export interface CompareEntry { sym: string; name: string }
const KEY = 'alpha-compare';
export const COMPARE_MAX = 4;
export const COMPARE_EVENT = 'alpha:compare-change';

export function readCompare(): CompareEntry[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(v)) return [];
    return v.filter((x): x is CompareEntry => !!x && typeof x.sym === 'string' && typeof x.name === 'string').slice(0, COMPARE_MAX);
  } catch { return []; }
}

export function writeCompare(list: CompareEntry[]): void {
  saveVerified(KEY, JSON.stringify(list.slice(0, COMPARE_MAX)), window.localStorage); /* an unkept save: the tray still works for this page */
  window.dispatchEvent(new CustomEvent(COMPARE_EVENT));
}

/** Toggle one company. Returns the new list; a full tray refuses a fifth rather than silently dropping one. */
export function toggleCompare(entry: CompareEntry): CompareEntry[] {
  const cur = readCompare();
  if (cur.some((x) => x.sym === entry.sym)) {
    const next = cur.filter((x) => x.sym !== entry.sym);
    writeCompare(next);
    return next;
  }
  if (cur.length >= COMPARE_MAX) return cur;
  const next = [...cur, entry];
  writeCompare(next);
  return next;
}

export const compareHref = (list: CompareEntry[]) => `/compare/?s=${list.map((x) => encodeURIComponent(x.sym)).join(',')}`;
