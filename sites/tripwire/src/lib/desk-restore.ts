import { checkBackup } from '../../../../apps/tripwire/src/store.ts';
// Relative, not the @askakshay/ui specifier: this module is also imported by the root
// tripwire test run, which executes before the sites install exists (CI job order), so
// package resolution cannot be relied on here — the same reason the store import above
// is relative. The helper's types ride along via the adjacent storage.d.mts.
import { verifyStored } from '../../../packages/ui/src/storage.mjs';

export const DESK_KEY = 'tripwire:v1';
const EARLIER = `${DESK_KEY}:earlier`;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Result = { ok: true; earlierKept: boolean } | { ok: false; reason: string };

function writeVerified(store: Store, key: string, value: string) {
  store.setItem(key, value);
  if (!verifyStored(key, value, store)) throw new Error('Storage could not be verified.');
}
function restoreSlot(store: Store, key: string, previous: string | null) {
  try {
    if (store.getItem(key) !== previous) {
      if (previous === null) store.removeItem(key); else store.setItem(key, previous);
    }
    return store.getItem(key) === previous;
  } catch { return false; }
}

export function restoreDesk(store: Store, text: string): Result {
  const checked = checkBackup(text);
  if (!checked.ok) return { ok: false, reason: `${checked.reason} Nothing was changed.` };
  const incoming = JSON.stringify(checked.state);
  let previous: string | null, earlier: string | null;
  try {
    previous = store.getItem(DESK_KEY);
    earlier = store.getItem(EARLIER);
  } catch {
    return { ok: false, reason: 'Could not read this browser’s saved Desk. Nothing was changed.' };
  }
  if (previous === incoming) return { ok: true, earlierKept: earlier !== null };

  let earlierAttempted = false, activeAttempted = false;
  try {
    // Keep and verify the exact active bytes before any replacement. Nothing is written over a copy we cannot keep.
    if (previous !== null && previous !== earlier) {
      earlierAttempted = true;
      writeVerified(store, EARLIER, previous);
    }
    activeAttempted = true;
    writeVerified(store, DESK_KEY, incoming);
    return { ok: true, earlierKept: previous !== null || earlier !== null };
  } catch {
    const activeSafe = !activeAttempted || restoreSlot(store, DESK_KEY, previous);
    const earlierSafe = !earlierAttempted || (activeSafe && restoreSlot(store, EARLIER, earlier));
    const reason = activeSafe
      ? (earlierSafe ? 'The browser would not save the backup. Your existing Desk was not changed.'
        : 'The browser would not save the backup. Your active Desk was not changed, but its recovery copy could not be verified.')
      : 'Could not verify the restore or safely confirm a rollback. Keep your backup and do not clear browser storage.';
    return { ok: false, reason };
  }
}
