import { useMemo } from 'react';
import PowerChart from '@askakshay/ui/components/PowerChart.tsx';

/* The Record's hero is the family's one chart (packages/ui power-chart.ts) in its curve form, drawn over the scoreboard's own
   running total: closed paper-book positions in R, read at the end of each exit day. Nothing is recomputed here. The waterline
   is zero, so the time spent ahead and behind is read from the colour alone. The server prints the resting chart; the island
   (client:visible in record/index.astro) adds the crosshair. No average and no RSI is drawn, by design, and the note under the
   chart says why. */
export interface RecordCurvePoint { day: string; cum: number; drop: number; n: number }
/** The page's own R voice (lib/fmt.ts r at 2dp), mirrored so the chart reads as the page does. */
const fmtR = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}R`;

export default function RecordCurve({ points }: { points: RecordCurvePoint[] }) {
  const data = useMemo(() => ({ full: { t: points.map((p) => Date.parse(`${p.day}T10:00:00Z`) / 1000), c: points.map((p) => p.cum) } }), [points]);
  return (
    <>
      <PowerChart name="Cumulative net R of the closed paper book" unit="value" data={data} format={fmtR} axis={(v) => v.toFixed(Math.abs(v) >= 10 || v === 0 ? 0 : 1).replace('-', '−')}
        seriesLabel="Running total" extra={(i) => ['From the peak', fmtR(-points[i].drop)]} />
      <p className="asof">No average or RSI is drawn on this curve: both belong to price series, and this is a running total of closed trades. The line steps only on a day a position closed. The ledger records exits, not daily marks, so the days between exits are not in it.</p>
    </>
  );
}
