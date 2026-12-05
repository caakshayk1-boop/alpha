/** The StateBoundary contract (blueprint §4 Rule 9, §12 WidgetState, §14 P1-03; DESIGN.md §8):
 *  every data widget on every site moves through the same eight states, and the last-known-good
 *  value is never thrown away by a state change.
 *
 *    idle           — nothing has been asked for yet.
 *    loading        — the first load is in flight and there is no good value to show. The surface
 *                     renders its skeleton in the reserved geometry (never a spinner over nothing).
 *    refreshing     — a reload is in flight and the last-known-good value stays on screen, stamped
 *                     as it was. A refresh never blanks a working surface.
 *    success-data   — data arrived and there is something to show.
 *    success-empty  — data arrived and there is honestly nothing to show. The state carries a
 *                     `reason` and the surface must print it: no data, no matches, nothing
 *                     followed, permission missing. An empty state that does not say why is a defect.
 *    partial        — data arrived; some of it is missing. What exists is shown; what is missing
 *                     is named (`missing`), never silently dropped.
 *    stale          — data is on screen but the freshness judgement (freshness-badge.mjs) says it
 *                     is behind the session. The value stays; its stamp tells the truth.
 *    error          — the load failed. With a last-known-good value the value stays on screen under
 *                     the error note; without one the surface shows the error and a retry control.
 *                     Errors do not spin forever: the caller owns the timeout, the machine owns
 *                     the state.
 *
 *  The machine is pure (no DOM): `createWidgetMachine({ onState })` returns start / succeed /
 *  fail / reset and a `state` snapshot of { status, value, lastGood, reason, missing, message,
 *  retryable }. `value` is the value currently on screen; `lastGood` is the most recent value a
 *  succeed() accepted. Both survive refreshing, stale and error — that retention is the contract.
 *
 *  The DOM half is a convention, not a framework: the widget root carries `data-state` (set by
 *  applyWidgetState, which also maintains aria-busy), and children opt in with data-ws roles —
 *  `data-ws="skeleton"` (visible only while loading), `data-ws="retry"` (visible only in error),
 *  `data-ws="status"` (the polite live region the surface writes its state sentence into). The CSS
 *  half lives in components/widget-state.css. A surface keeps its own copy for every sentence;
 *  the boundary owns only the state, the retention, and the visibility of the shared roles. */

export const WIDGET_STATES = Object.freeze([
  'idle', 'loading', 'refreshing', 'success-data', 'success-empty', 'partial', 'stale', 'error',
]);

/** Judge a successful load. `valueCount` is how many values can actually be shown; `missingCount`
 *  how many expected values are absent; `isStale` is the freshness judgement on what arrived.
 *  Nothing showable is an honest empty; staleness outranks partiality (the stamp is the headline);
 *  a gap in otherwise current data is partial. */
export function classifySuccess({ valueCount = 0, missingCount = 0, isStale = false } = {}) {
  if (valueCount <= 0) return 'success-empty';
  if (isStale) return 'stale';
  if (missingCount > 0) return 'partial';
  return 'success-data';
}

export function createWidgetMachine({ onState } = {}) {
  let state = { status: 'idle', value: undefined, lastGood: undefined, reason: null, missing: [], message: null, retryable: false };
  const emit = () => { if (onState) onState({ ...state }); };
  return {
    get state() { return { ...state }; },
    /** Begin a load. With a good value already on screen this is a refresh — the value stays. */
    start() {
      state = state.lastGood !== undefined || state.value !== undefined
        ? { ...state, status: 'refreshing', message: null }
        : { ...state, status: 'loading', message: null };
      emit();
    },
    /** Accept a loaded value. `judgement` is classifySuccess's input, or a status directly.
     *  For success-empty, pass `reason` — the sentence the surface will print. */
    succeed(value, judgement = {}) {
      const status = typeof judgement === 'string' ? judgement : classifySuccess(judgement);
      state = {
        status,
        value,
        lastGood: value,
        reason: status === 'success-empty' ? (judgement.reason ?? null) : null,
        missing: status === 'partial' ? (judgement.missing ?? []) : [],
        message: null,
        retryable: false,
      };
      emit();
    },
    /** Record a failed load. The value on screen — and the last good one behind it — are kept. */
    fail(message, { retryable = true } = {}) {
      state = { ...state, status: 'error', message: message ?? null, retryable };
      emit();
    },
    reset() {
      state = { status: 'idle', value: undefined, lastGood: undefined, reason: null, missing: [], message: null, retryable: false };
      emit();
    },
  };
}

/** The DOM half of the contract: stamp the machine's state onto the widget root. Visibility of
 *  the data-ws roles is CSS (components/widget-state.css); aria-busy tracks in-flight states. */
export function applyWidgetState(root, state) {
  if (!root) return;
  root.dataset.state = state.status;
  if (state.status === 'loading' || state.status === 'refreshing') root.setAttribute('aria-busy', 'true');
  else root.removeAttribute('aria-busy');
}
