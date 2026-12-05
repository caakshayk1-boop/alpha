import { checkBackup, VERSION } from '../../../../apps/tripwire/src/store.ts';
import { DESK_KEY } from './desk-restore.ts';
import { verifyStored } from '@askakshay/ui/storage';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const canFollow = (sym: string) => /^[A-Z0-9&-]{1,20}$/.test(sym);
export const FOLLOW_CHANGED = 'tripwire:desk-follow-changed';

export function readFollows(store: Pick<Storage, 'getItem'>) {
  try {
    const raw = store.getItem(DESK_KEY);
    if (raw === null) return { ok: true as const, raw, follows: [] as string[] };
    const checked = checkBackup(raw);
    return checked.ok ? { ok: true as const, raw, follows: checked.state.follows }
      : { ok: false as const, reason: 'Saved Desk data could not be read. It was not changed; use My Desk to keep a recovery copy.' };
  } catch {
    return { ok: false as const, reason: 'This browser is blocking access to your local Desk.' };
  }
}

/** Toggle only the follows array. A legacy state, journal, personal book or unknown extension is not rewritten. */
export function toggleDeskFollow(store: Store, sym: string) {
  if (!canFollow(sym)) return { ok: false as const, reason: 'This symbol could not be followed.' };
  const prior = readFollows(store);
  if (!prior.ok) return prior;
  const wasFollowing = prior.follows.includes(sym);
  const follows = wasFollowing ? prior.follows.filter((name) => name !== sym) : [...prior.follows, sym];
  const state = prior.raw === null ? { v: VERSION, entries: [], plans: [] } : JSON.parse(prior.raw);
  const next = JSON.stringify({ ...state, follows });
  try {
    if (store.getItem(DESK_KEY) !== prior.raw) return { ok: false as const, reason: 'Your Desk just changed in another view. Try again.' };
    store.setItem(DESK_KEY, next);
  } catch {
    return { ok: false as const, reason: 'This browser did not confirm the change. Reopen My Desk to check what is saved.' };
  }
  if (!verifyStored(DESK_KEY, next, store)) return { ok: false as const, reason: 'This change could not be verified. Reopen My Desk to check what is saved.' };
  return { ok: true as const, following: !wasFollowing, first: prior.raw === null };
}
