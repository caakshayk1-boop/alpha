import SeriesChart from '@askakshay/ui/components/SeriesChart.tsx';

/* The Record's hero is the family's one chart (SeriesChart, packages/ui) drawn over the scoreboard's
   own curve: the running total of closed paper-book positions in R, read at the end of each exit day —
   the same points the engines page carries forward and the bars below draw as a polyline. Nothing is
   recomputed here; the component only presents the series the page already publishes.
 * It is server-rendered and then hydrated as an island (client:visible in record/index.astro) so the
 * crosshair scrubs: Tripwire's script-src was aligned with Alpha's on 5 Dec 2026 (public/_headers —
 * 'self' plus the inline allowance an island's bootstrap needs), settling the question this file
 * used to carry as open. The server render is the resting state (the readout at the last close),
 * which is also its print state; the geometry, the mathematics and the figure are the shared
 * component's own. No moving average and no
 * RSI is drawn, by design, and the note under the chart says why on the page itself: averages and RSI
 * are price-series indicators, and this is a cumulative total of trades. */
export interface RecordCurvePoint { day: string; cum: number; drop: number; n: number }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dmy = (iso: string, year = false) => { const [y, m, d] = iso.split('-'); return `${+d} ${MONTHS[+m - 1]}${year ? ` ${y}` : ''}`; };
/** The page's own R voice (lib/fmt.ts r at 2dp), mirrored so the chart reads as the page does. */
const fmtR = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}R`;

export default function RecordCurve({ points }: { points: RecordCurvePoint[] }) {
  const first = points[0], last = points[points.length - 1];
  const tone = !last ? 'flat' : last.cum > 0 ? 'up' : last.cum < 0 ? 'down' : 'flat';
  return (
    <>
      <SeriesChart
        labels={points.map((p) => dmy(p.day))}
        values={points.map((p) => p.cum)}
        seriesLabel="Cumulative net R"
        formatValue={fmtR}
        zeroLine
        tone={tone}
        extra={(i) => <><span className="sc-read-k">From the peak</span> <b>{fmtR(-points[i].drop)}</b></>}
        ariaLabel={`Cumulative net R of the closed paper book: ${last ? fmtR(last.cum) : '—'} over ${points.reduce((a, p) => a + p.n, 0)} closes, from ${first ? dmy(first.day, true) : ''} to ${last ? dmy(last.day, true) : ''}`}
      />
      <p className="asof">No average or RSI is drawn on this curve: both belong to price series, and this is a running total of closed trades. The line steps only on a day a position closed — the ledger records exits, not daily marks, so the days between exits are not in it.</p>
    </>
  );
}
