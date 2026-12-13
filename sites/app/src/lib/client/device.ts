/* The device side: the user's ledger in this browser's storage, shared by every island on the page.
   Only the new key is ever written; the old apps' keys are read once and copied in (store.ts). */
import { useEffect, useState, useCallback } from 'react';
import { load, save, importLegacy, type StoreLike } from '../ledger/store.ts';
import { emptyLedger, type Ledger } from '../ledger/schema.ts';
import app from '../../../../../configs/app.json';

export type Phase = 'loading' | 'empty' | 'ok' | 'error';
export type View = { phase: Phase; ledger: Ledger; error: string | null; saved: boolean };
const EVENT = 'sitout:ledger';

/** Preview builds only: ?state=loading|empty|stale|error shows that state, so every state can be looked at and photographed. */
export function forcedState(): 'loading' | 'empty' | 'stale' | 'error' | null {
  if (app.flags.public || typeof location === 'undefined') return null;
  const s = new URLSearchParams(location.search).get('state');
  return s === 'loading' || s === 'empty' || s === 'stale' || s === 'error' ? s : null;
}
function store(): StoreLike | null {
  try { const s = window.localStorage; const k = 'sitout:probe'; s.setItem(k, '1'); s.removeItem(k); return s; } catch { return null; }
}
const isEmpty = (L: Ledger) => !L.rulebook && L.decisions.length === 0 && L.imported.length === 0;

function read(): View {
  const now = new Date().toISOString();
  const f = forcedState();
  if (f === 'empty') return { phase: 'empty', ledger: emptyLedger(now), error: null, saved: true };
  if (f === 'error') return { phase: 'error', ledger: emptyLedger(now), error: 'Preview of the error state: the saved ledger on this device could not be read.', saved: false };
  const s = store();
  if (!s) return { phase: 'error', ledger: emptyLedger(now), error: 'This browser is blocking saved data, so nothing can be kept on this device. Private browsing often does this.', saved: false };
  const r = load(s, now);
  if (r.state === 'error') return { phase: 'error', ledger: r.ledger, error: r.error, saved: false };
  const L = importLegacy(r.ledger, s, now);
  const saved = L === r.ledger ? true : save(s, L);
  return { phase: isEmpty(L) ? 'empty' : 'ok', ledger: L, error: null, saved };
}

export function useLedger() {
  const [view, setView] = useState<View>({ phase: 'loading', ledger: emptyLedger('1970-01-01T00:00:00.000Z'), error: null, saved: true });
  useEffect(() => {
    if (forcedState() === 'loading') return;
    const refresh = () => setView(read());
    refresh();
    const onStorage = (e: StorageEvent) => { if (!e.key || e.key.startsWith('sitout:')) refresh(); };
    window.addEventListener(EVENT, refresh); window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener(EVENT, refresh); window.removeEventListener('storage', onStorage); };
  }, []);
  /** Save a new ledger; tells every island on the page. False means the device did not keep it. */
  const commit = useCallback((L: Ledger): boolean => {
    const s = store(); const ok = !!s && save(s, L);
    setView({ phase: isEmpty(L) ? 'empty' : 'ok', ledger: L, error: ok ? null : 'This device did not keep the change. Export your ledger before closing this page.', saved: ok });
    window.dispatchEvent(new Event(EVENT));
    return ok;
  }, []);
  return { view, commit };
}

export const todayIso = () => new Date().toISOString();
