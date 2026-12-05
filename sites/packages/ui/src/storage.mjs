/** Browser storage, told truthfully (playbook P1-04, and the family's P0-5: a surface may say "saved" only when the
 *  write was read back and matched). Three small primitives, shared by Alpha, Tripwire and Rulebook so every site
 *  judges storage the same way:
 *
 *    storageAvailable(store?)  the write-test probe: private windows, blocked site data and full storage answer
 *                              false instead of letting an empty surface look like lost work.
 *    saveVerified(key, value, store?)  write, then read back and compare. True only when the value is actually
 *                              kept; a throw, a silent drop or a different read-back all answer false.
 *    verifyStored(key, value, store?)  the read-back half on its own, for writers that must keep their own
 *                              error handling (and their own words for each failure).
 *    readStored(key, store?)   a read that answers null instead of throwing.
 *
 *  A store is any Storage-like object ({ getItem, setItem, removeItem }); omit it for this origin's localStorage.
 *  Nothing here ever throws, and no key is renamed or migrated: callers keep their existing keys and shapes, so
 *  everything a visitor already saved keeps working. The probe key is written and removed inside the call and
 *  never holds visitor data. */

export const STORAGE_PROBE_KEY = '__storage_test__';

/** The plain sentence a surface shows when this device cannot keep anything (playbook P1-04's wording). */
export const STORAGE_UNAVAILABLE_MESSAGE = 'This device cannot save changes';

function resolveStore(store) {
  if (store != null) return store;
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

/** Can this store keep anything at all? A write-and-remove probe (the playbook's pattern, with a read-back:
 *  storage that accepts a write and silently drops it answers false). The probe leaves nothing behind. */
export function storageAvailable(store, probeKey = STORAGE_PROBE_KEY) {
  const s = resolveStore(store);
  if (!s) return false;
  try {
    s.setItem(probeKey, probeKey);
    const ok = s.getItem(probeKey) === probeKey;
    s.removeItem(probeKey);
    return ok;
  } catch {
    try { s.removeItem(probeKey); } catch { /* nothing to clean up */ }
    return false;
  }
}

/** The read-back half of a verified save: true only when the store now holds exactly `value` under `key`. */
export function verifyStored(key, value, store) {
  const s = resolveStore(store);
  if (!s) return false;
  try { return s.getItem(key) === value; } catch { return false; }
}

/** Write `value` under `key` and read it back. The answer is the truth about the save, never the hope of it:
 *  blocked storage, a full quota, or a write the browser silently drops all answer false. */
export function saveVerified(key, value, store) {
  const s = resolveStore(store);
  if (!s) return false;
  try { s.setItem(key, value); } catch { return false; }
  return verifyStored(key, value, s);
}

/** A read that answers null when storage is blocked or the key is absent, instead of throwing. */
export function readStored(key, store) {
  const s = resolveStore(store);
  if (!s) return null;
  try { return s.getItem(key); } catch { return null; }
}
