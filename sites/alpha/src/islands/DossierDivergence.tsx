import { useEffect, useState } from 'react';
import { chartBars, rsiAt, withScreenClose, type ChartFeed } from '../lib/chart-periods.ts';
import { num, longDate } from '../lib/format.ts';

/* Divergence, computed — never asserted. From this company's own daily closes (the same /api/chart series the
   price chart draws): take the two most recent swing points in the last ~130 sessions and compare the price's
   direction with RSI 14's. Price making a higher high while RSI makes a lower high is a bearish divergence;
   the mirror at swing lows is bullish. Anything else is reported as no clear divergence. If the history
   cannot be read, this says so and shows nothing. */
interface Finding { kind: 'bearish' | 'bullish' | 'none'; text: string; rsiNow: number | null; sessions: number }

function analyse(feed: ChartFeed | null): Finding | null {
  if (!feed) return null;
  const bars = chartBars(feed, null, 'daily');
  if (bars.length < 60) return null;
  const rsi = rsiAt(bars);
  const win = bars.slice(-130), winRsi = rsi.slice(-130);
  const swings = (kind: 'high' | 'low'): number[] => {
    const out: number[] = [];
    for (let i = 5; i < win.length - 5; i++) {
      const c = win[i].close;
      let ok = true;
      for (let j = i - 5; j <= i + 5; j++) { if (j !== i && (kind === 'high' ? win[j].close >= c : win[j].close <= c)) { ok = false; break; } }
      if (ok && winRsi[i] != null) out.push(i);
    }
    return out;
  };
  const last = bars.length - 1;
  const rsiNow = rsi[last];
  const highs = swings('high'), lows = swings('low');
  if (highs.length >= 2) {
    const [a, b] = [highs[highs.length - 2], highs[highs.length - 1]];
    if (win[b].close > win[a].close && (winRsi[b] as number) < (winRsi[a] as number))
      return { kind: 'bearish', rsiNow, sessions: win.length, text: `Bearish divergence: the close reached a higher high on ${longDate(win[b].key)} than on ${longDate(win[a].key)}, while RSI 14 made a lower high (${num(winRsi[a], 0)} → ${num(winRsi[b], 0)}). Momentum did not confirm the later price high.` };
  }
  if (lows.length >= 2) {
    const [a, b] = [lows[lows.length - 2], lows[lows.length - 1]];
    if (win[b].close < win[a].close && (winRsi[b] as number) > (winRsi[a] as number))
      return { kind: 'bullish', rsiNow, sessions: win.length, text: `Bullish divergence: the close reached a lower low on ${longDate(win[b].key)} than on ${longDate(win[a].key)}, while RSI 14 made a higher low (${num(winRsi[a], 0)} → ${num(winRsi[b], 0)}). Selling pressure eased into the later low.` };
  }
  return { kind: 'none', rsiNow, sessions: win.length, text: `No clear price–RSI divergence across the last ${win.length} sessions: recent swing highs and lows in price and RSI 14 point the same way.` };
}

export default function DossierDivergence({ sym, price, day }: { sym: string; price?: number | null; day?: string | null }) {
  const [state, setState] = useState<'loading' | 'done' | 'unavailable'>('loading');
  const [finding, setFinding] = useState<Finding | null>(null);
  useEffect(() => {
    const request = new AbortController();
    const timer = window.setTimeout(() => { request.abort(); setState('unavailable'); }, 12000);
    fetch(`/api/chart?s=${encodeURIComponent(sym)}&r=2y`, { signal: request.signal })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((j: ChartFeed) => { if (request.signal.aborted) return; const f = analyse(withScreenClose(j, price, day ?? null)); if (f) { setFinding(f); setState('done'); } else setState('unavailable'); })
      .catch(() => { if (!request.signal.aborted) setState('unavailable'); })
      .finally(() => window.clearTimeout(timer));
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [sym, price, day]);
  if (state === 'loading') return <p className="sky-panel-note">Reading this company’s daily closes to test for divergence…</p>;
  if (state === 'unavailable' || !finding) return <p className="sky-panel-note">Price history could not be read just now, so no divergence reading is shown. The published screen figures above stand on their own dates.</p>;
  return (
    <div>
      <p style={{ margin: 0 }}>{finding.text}</p>
      <p className="sky-panel-note">Computed from {finding.sessions} daily closes and Wilder RSI 14 — the Time Machine method the retired ApexPro used. A divergence is an observation about momentum, not a forecast.{finding.rsiNow != null ? ` RSI from these closes now reads ${num(finding.rsiNow, 1)}; the screen’s published RSI is computed on its own history and can differ by a tenth or so.` : ''}</p>
    </div>
  );
}
