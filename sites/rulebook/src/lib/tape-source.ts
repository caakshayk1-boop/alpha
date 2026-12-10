// One best-effort read for the entire static build, not one network timeout per page.
import type { TapePayload } from './tape.ts';

let snapshot: Promise<TapePayload> | undefined;
export function buildTapeSnapshot(): Promise<TapePayload> {
  return snapshot ??= (async () => {
    try {
      const r = await fetch('https://alpha.askakshay.com/api/ticker', { signal: AbortSignal.timeout(8000) });
      return r.ok ? await r.json() as TapePayload : null;
    } catch { return null; }
  })();
}
