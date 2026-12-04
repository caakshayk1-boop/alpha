/* The review queue's saved state (Batch 3, item 13, 5 Dec 2026): which of tonight's queue items the reader has
 * marked reviewed, kept on this device only — the same local pattern as the Book's saved reading
 * (scripts/book-view.ts): one localStorage key, a versioned JSON shape, and any unreadable value treated as a
 * fresh start rather than an error. The state is keyed to the night it belongs to: a new close starts a new
 * review, and last night's marks are never carried into it. Pure: the script passes storage in. */
export const REVIEW_KEY = 'tripwire:review';

export interface ReviewState { night: string; done: string[] }

/** One queue item's stable key: its group, its place in that group tonight, and its symbol. The build renders
 *  the queue in a fixed order, so the place is stable for the night the state belongs to. */
export const reviewItemKey = (group: string, index: number, sym: string) => `${group}:${index}:${sym}`;

const empty = (night: string): ReviewState => ({ night, done: [] });

export function parseReviewState(raw: string | null, night: string): ReviewState {
  if (!raw || !night) return empty(night);
  try {
    const v = JSON.parse(raw) as Partial<ReviewState>;
    if (!v || v.night !== night || !Array.isArray(v.done)) return empty(night);
    return { night, done: [...new Set(v.done.filter((k): k is string => typeof k === 'string'))] };
  } catch { return empty(night); }
}

export function toggleReviewKey(state: ReviewState, key: string): ReviewState {
  return state.done.includes(key)
    ? { night: state.night, done: state.done.filter((k) => k !== key) }
    : { night: state.night, done: [...state.done, key] };
}

export const reviewProgress = (state: ReviewState, keys: readonly string[]) => ({
  done: keys.filter((k) => state.done.includes(k)).length,
  total: keys.length,
});
