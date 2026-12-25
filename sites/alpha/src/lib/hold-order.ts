/* Prices arrive every second. A list sorted by a price figure keeps its order for 15 seconds, so a row never moves from
   under a finger; its figures still update at once. A new filter, sort or price basis (the key) re-sorts immediately. */
export const HOLD_MS = 15_000;
export interface Held { key: string; at: number; ids: string[] }
export function holdOrder(prev: Held | null, key: string, ids: () => string[], now: number): Held {
  return prev && prev.key === key && now - prev.at < HOLD_MS ? prev : { key, at: now, ids: ids() };
}
/** Current rows in the held order. A row that has gone is dropped; one that is new waits for the next sort. */
export function inOrder<T>(rows: T[], idOf: (row: T) => string, ids: string[]): T[] {
  const by = new Map(rows.map((row) => [idOf(row), row]));
  const out: T[] = [];
  for (const id of ids) { const row = by.get(id); if (row !== undefined) out.push(row); }
  return out;
}
