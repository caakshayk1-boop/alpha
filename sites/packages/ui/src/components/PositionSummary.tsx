import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchPositions, openTradesHtml, paintPosition, positionHtml, positionLayers, type PaperPosition, type PositionView } from '../position.ts';
import '../position.css';

export type PositionsState = { list: PaperPosition[] | null; missing: string[]; failed: boolean; retry: () => void };
/** One share's paper positions from this site's Worker. `seed` is what the page already holds; it stands until the answer comes, and
 *  if the answer never comes. */
export function usePositions(sym: string, seed?: PaperPosition[]): PositionsState {
  const [got, setGot] = useState<{ sym: string; list: PaperPosition[] | null; missing: string[]; failed: boolean } | null>(null), [n, setN] = useState(0);
  useEffect(() => {
    const stop = new AbortController(), timer = window.setTimeout(() => stop.abort(), 12000); let live = true;
    fetchPositions(sym, stop.signal).then((r) => { if (live) setGot({ sym, ...r, failed: false }); }, () => { if (live) setGot({ sym, list: null, missing: [], failed: true }); }).finally(() => window.clearTimeout(timer));
    return () => { live = false; window.clearTimeout(timer); stop.abort(); };
  }, [sym, n]);
  const mine = got?.sym === sym ? got : null;
  return { list: mine?.list ?? (seed?.length ? seed : null), missing: mine?.missing ?? [], failed: !!mine?.failed, retry: () => { setGot(null); setN((x) => x + 1); } };
}
/** The chart layers for a loaded list; the same object until the list or the choice changes, so the chart is not redrawn for nothing. */
export const usePositionLayers = (list: PaperPosition[] | null, focus?: string | null) => useMemo(() => positionLayers(list ?? [], focus), [list, focus]);

export default function PositionSummary({ state, books, live, focus, noLink, heading }: PositionView & { state: PositionsState; books?: string[] }) {
  const host = useRef<HTMLDivElement>(null), { list, missing, failed, retry } = state, named = books?.join();
  const frame = useMemo(() => (list ? { __html: positionHtml(list, { live, focus, noLink, heading }, missing, books) } : null), [list, missing, focus, noLink, heading, named]);
  useEffect(() => { if (host.current && list) paintPosition(host.current, positionHtml(list, { live, focus, noLink, heading }, missing, books)); }, [frame, live?.px, live?.t]);
  if (frame) return <section className="pp" aria-label={heading ?? 'Paper position'}><div ref={host} style={{ display: 'contents' }} dangerouslySetInnerHTML={frame} /></section>;
  return <section className="pp" aria-label={heading ?? 'Paper position'}><p className="pp-none pp-wait" role="status">{failed ? 'The paper books could not be read.' : 'Checking the paper books…'}</p>{failed && <button type="button" onClick={retry}>Try again</button>}</section>;
}

/** The open-trade strip for the top of a chart sheet (31 Dec 2026): nothing at all while the books are read, or when neither book holds
 *  or is about to buy the share, so the sheet never shows an empty box. */
export function OpenTrades({ state, live, focus }: Pick<PositionView, 'live' | 'focus'> & { state: PositionsState }) {
  const host = useRef<HTMLDivElement>(null), { list } = state;
  const frame = useMemo(() => { const h = list ? openTradesHtml(list, { live, focus }) : ''; return h ? { __html: h } : null; }, [list, focus]);
  useEffect(() => { if (host.current && list) { const h = openTradesHtml(list, { live, focus }); if (h) paintPosition(host.current, h); } }, [frame, live?.px, live?.t]);
  return frame ? <div ref={host} className="pp pp-ot-host" dangerouslySetInnerHTML={frame} /> : null;
}
