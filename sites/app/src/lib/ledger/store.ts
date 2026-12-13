/* The device store for decision-ledger/1. The ledger never leaves the device except as an export file the user saves.
   Old apps' saved data is copied in once, read-only: their keys are only ever read, never written or removed. */
import { SCHEMA, emptyLedger, validateLedger, verifyChain, type Ledger } from './schema.ts';

export const KEY = 'sitout:decision-ledger/1';
export const LEGACY_KEYS: readonly string[] = ['tripwire:v1', 'tripwire:guardrails:v1', 'rulebook-book/1', 'alpha-journal', 'alpha-conditions', 'alpha-app-trips'];
export type StoreLike = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem?(k: string): void };
export type Loaded = { state: 'empty' | 'ok'; ledger: Ledger } | { state: 'error'; ledger: Ledger; error: string };

export function load(s: StoreLike, now: string): Loaded {
  let raw: string | null;
  try { raw = s.getItem(KEY); } catch { return { state: 'error', ledger: emptyLedger(now), error: 'This browser is blocking saved data, so nothing can be kept on this device.' }; }
  if (raw == null) return { state: 'empty', ledger: emptyLedger(now) };
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return { state: 'error', ledger: emptyLedger(now), error: 'The saved ledger on this device could not be read.' }; }
  const errs = validateLedger(parsed);
  if (errs.length) return { state: 'error', ledger: emptyLedger(now), error: `The saved ledger is not valid: ${errs[0]}.` };
  const L = parsed as Ledger;
  return { state: 'ok', ledger: { ...L, imported: L.imported ?? [] } };
}

/** Save, then read back. False means the device did not keep it. */
export function save(s: StoreLike, L: Ledger): boolean {
  const text = JSON.stringify(L);
  try { s.setItem(KEY, text); return s.getItem(KEY) === text; } catch { return false; }
}

export const exportText = (L: Ledger, now: string): string => JSON.stringify({ ...L, exported_at: now }, null, 2);

export async function importText(text: string): Promise<{ ok: true; ledger: Ledger } | { ok: false; error: string }> {
  let parsed: Record<string, unknown>;
  try { parsed = JSON.parse(text); } catch { return { ok: false, error: 'That file is not a ledger export (it is not JSON).' }; }
  if (parsed && typeof parsed === 'object') delete parsed.exported_at;
  const errs = validateLedger(parsed);
  if (errs.length) return { ok: false, error: `That file is not a ${SCHEMA} export: ${errs[0]}.` };
  const L = parsed as unknown as Ledger;
  const v = await verifyChain(L);
  if (!v.ok) return { ok: false, error: `This file was changed after it was locked (decision ${v.at + 1}). It was not loaded.` };
  return { ok: true, ledger: { ...L, imported: L.imported ?? [] } };
}

function countItems(raw: string): number | null {
  const v = JSON.parse(raw);
  if (Array.isArray(v)) return v.length;
  if (v && typeof v === 'object') {
    const lists = Object.values(v).filter(Array.isArray) as unknown[][];
    return lists.length ? lists.reduce((n, l) => n + l.length, 0) : Object.keys(v).length;
  }
  return 1;
}

/** Copy each old key in once, as it is. Reads only; a key already copied is left alone. */
export function importLegacy(L: Ledger, s: StoreLike, now: string): Ledger {
  const have = new Set(L.imported.map((i) => i.key));
  const add: Ledger['imported'] = [];
  for (const key of LEGACY_KEYS) {
    if (have.has(key)) continue;
    let raw: string | null;
    try { raw = s.getItem(key); } catch { continue; }
    if (raw == null) continue;
    let items: number | null = null, unreadable = false;
    try { items = countItems(raw); } catch { unreadable = true; }
    add.push({ key, at: now, raw, items, unreadable });
  }
  return add.length ? { ...L, imported: [...L.imported, ...add], updatedAt: now } : L;
}
