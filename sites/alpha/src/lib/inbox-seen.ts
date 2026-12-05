/** "Since your last visit" for the Change Inbox: the family's last-visit pattern (Tripwire's
 *  record-seen chip, the Desk's review snapshots) applied to the names a visitor follows. The first
 *  time the inbox is opened, it stores what the screen then published for each followed company —
 *  the price, the score, the RSI and the data date, nothing else — and says plainly that tracking
 *  starts with this visit: a change is only ever reported against a stored earlier snapshot, never
 *  reconstructed. On a later visit the stored figures are diffed against the current lite feed with
 *  the family's own noise floors (the Desk's review diff: a score move under 5 points is noise; a
 *  price move is always stated with its size), and the baseline is then replaced by today's.
 *
 *  Kept in this browser only, under a key of its own (alpha-inbox-seen:v1, INVENTORY.md): the Desk's
 *  keys are not touched, so nothing a visitor already saved changes meaning. The save is verified by
 *  read-back like every user-data save; when storage is blocked nothing is promised and the section
 *  simply reports changes for the current edition only. Pure diff; storage is the island's job. */
import { rsiBand } from './changes.ts';

export const INBOX_SEEN_KEY = 'alpha-inbox-seen:v1';
export const INBOX_SEEN_VERSION = 1;

export interface SeenFigure { price: number | null; comp: number | null; rsi: number | null; data: string | null }
export interface SeenBaseline { v: number; at: string; edition: string | null; snaps: Record<string, SeenFigure> }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The figure a lite row carries for the baseline: price (4), score (9), RSI (21), price date (11). */
export function figureOf(row: readonly unknown[]): SeenFigure {
  return {
    price: fin(row[4]) ? (row[4] as number) : null,
    comp: fin(row[9]) ? (row[9] as number) : null,
    rsi: fin(row[21]) ? (row[21] as number) : null,
    data: typeof row[11] === 'string' && row[11] ? (row[11] as string) : null,
  };
}

export function baselineOf(rows: readonly (readonly unknown[])[], edition: string | null, at: string): SeenBaseline {
  const snaps: Record<string, SeenFigure> = {};
  for (const r of rows) snaps[String(r[0])] = figureOf(r);
  return { v: INBOX_SEEN_VERSION, at, edition, snaps };
}

export function parseBaseline(raw: string | null): SeenBaseline | null {
  try {
    const v = JSON.parse(raw ?? 'null') as SeenBaseline | null;
    if (!v || typeof v !== 'object' || v.v !== INBOX_SEEN_VERSION || typeof v.at !== 'string' || !v.snaps || typeof v.snaps !== 'object' || Array.isArray(v.snaps)) return null;
    return v;
  } catch { return null; }
}

export interface VisitChange { field: string; from: string; to: string }
const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** What changed in one company between the stored baseline figure and the current one. A figure the
 *  baseline held that the current feed no longer carries is named as missing by the caller, never
 *  read as zero; a figure only one side carries makes no change line. */
export function diffVisit(before: SeenFigure, now: SeenFigure): VisitChange[] {
  const out: VisitChange[] = [];
  if (before.price !== null && now.price !== null && before.price > 0) {
    const m = (now.price / before.price - 1) * 100;
    if (Math.abs(m) >= 0.05) out.push({ field: 'Price', from: inr(before.price), to: `${inr(now.price)} (${m >= 0 ? '+' : '−'}${Math.abs(m).toFixed(1)}%)` });
  }
  if (before.comp !== null && now.comp !== null && Math.abs(now.comp - before.comp) >= 5) {
    out.push({ field: 'Score', from: before.comp.toFixed(1), to: now.comp.toFixed(1) });
  }
  if (before.rsi !== null && now.rsi !== null) {
    const fb = rsiBand(before.rsi), tb = rsiBand(now.rsi);
    if (fb !== tb) out.push({ field: 'RSI state', from: `${fb} (${before.rsi.toFixed(1)})`, to: `${tb} (${now.rsi.toFixed(1)})` });
  }
  return out;
}

/** Figures the baseline held that the current feed no longer carries for this company. */
export function missingFigures(before: SeenFigure, now: SeenFigure): string[] {
  const out: string[] = [];
  if (before.price !== null && now.price === null) out.push('price');
  if (before.comp !== null && now.comp === null) out.push('score');
  if (before.rsi !== null && now.rsi === null) out.push('RSI');
  return out;
}
