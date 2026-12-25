// Adapted from apps/tripwire/src/flash.ts and roll.ts. See tests/studio.test.mjs.
export const stateOf = (o)=>o.state ?? (o.basis === 'recorded' ? 'recorded' : 'live');
export function accepted(o) {
    if (!o || typeof o.v !== 'number' || !Number.isFinite(o.v)) return false;
    const s = stateOf(o);
    return s === 'live' || s === 'recorded';
}
export function nextCue(prev, next) {
    if (!accepted(next)) return 'none';
    if (!accepted(prev)) return 'neutral';
    if (prev.basis !== next.basis) return 'neutral';
    if (stateOf(next) === 'recorded') return 'none';
    if (prev.text !== undefined && next.text !== undefined && prev.text === next.text) return 'none';
    if (next.v === prev.v) return 'none';
    return next.v > prev.v ? 'up' : 'down';
}
export const cueWord = (c)=>c === 'up' ? 'up' : c === 'down' ? 'down' : '';
export const COALESCE_MS = 500;
export const flashInit = ()=>({
        committed: null,
        pending: null,
        at: -Infinity
    });
export function flashPush(s, o, now, windowMs = COALESCE_MS) {
    const wait = s.at + windowMs - now;
    if (wait > 0 && s.committed) return {
        state: {
            ...s,
            pending: o
        },
        cue: 'none',
        flushIn: wait
    };
    return commit(s, o, now);
}
export function flashFlush(s, now) {
    return s.pending ? commit({
        ...s,
        pending: null
    }, s.pending, now) : {
        state: s,
        cue: 'none',
        flushIn: null
    };
}
function commit(s, o, now) {
    const cue = nextCue(s.committed, o);
    return {
        state: {
            committed: o,
            pending: null,
            at: now
        },
        cue,
        flushIn: null
    };
}
export const CUE_MS = 640;
const isDigit = (c)=>c >= '0' && c <= '9';
export function rollDiff(prev, next) {
    const a = [
        ...prev
    ], b = [
        ...next
    ];
    const out = [];
    for(let k = 0; k < b.length; k++){
        const to = b[b.length - 1 - k];
        const from = a[a.length - 1 - k];
        if (from === undefined || from === to) continue;
        if (isDigit(to) && isDigit(from)) out.push({
            fromEnd: k,
            from,
            to,
            dir: to > from ? 'u' : 'd'
        });
    }
    return out;
}
