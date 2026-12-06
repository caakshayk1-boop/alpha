/** Cached cloud reads remain read-only; only authoritative reads enable writes. */
export function cloudStatusForRead(stale: boolean): 'online' | 'stale' {
  return stale ? 'stale' : 'online';
}
