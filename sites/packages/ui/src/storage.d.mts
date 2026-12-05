/** Type declarations for storage.mjs — the verified-save storage helper.
 *  The implementation stays plain .mjs (the family's convention); this file
 *  exists so TypeScript consumers (apps/tripwire) can import it typed. */

export const STORAGE_PROBE_KEY: string;
export const STORAGE_UNAVAILABLE_MESSAGE: string;

/** The minimal storage shape the helper uses — the DOM Storage interface
 *  satisfies it, and so do the apps' own thin Store wrappers. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Can this store keep anything at all? Write-and-remove probe with read-back. */
export function storageAvailable(store?: StorageLike | null, probeKey?: string): boolean;

/** True only when the store now holds exactly `value` under `key`. */
export function verifyStored(key: string, value: string, store?: StorageLike | null): boolean;

/** Write and read back; false when the save did not truly happen. */
export function saveVerified(key: string, value: string, store?: StorageLike | null): boolean;

/** A read that answers null when storage is blocked or the key is absent. */
export function readStored(key: string, store?: StorageLike | null): string | null;
