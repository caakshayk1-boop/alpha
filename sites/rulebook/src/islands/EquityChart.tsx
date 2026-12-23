import { useMemo } from 'react';
import PowerChart from '@askakshay/ui/components/PowerChart.tsx';

/* The Models hero is the family's one chart (packages/ui power-chart.ts) in its curve form, drawn over the published ledger
   curve: the account's cumulative return after charges, with the Nifty 500's change from the first record day's close on the
   same axis and the drawdown at the pointed day in the readout. The waterline is zero. Nothing is recomputed here; the table
   below the chart is the same data. No average and no RSI is drawn, by design, and the note under the chart says why. */
export interface EquityPoint { date: string; ret: number | null; bench: number | null; dd: number }
/** The page's own percentage voice (lib/fmt.ts pct at 2dp), mirrored so the chart reads as the page does. */
const pct2 = (v: number) => { const t = Math.abs(v).toFixed(2); return `${Number(t) === 0 ? '' : v > 0 ? '+' : v < 0 ? '−' : ''}${t}%`; };

export default function EquityChart({ points }: { points: EquityPoint[] }) {
  const kept = useMemo(() => points.filter((p): p is EquityPoint & { ret: number } => p.ret != null), [points]);
  const data = useMemo(() => ({ full: { t: kept.map((p) => Date.parse(`${p.date}T10:00:00Z`) / 1000), c: kept.map((p) => p.ret), bench: kept.map((p) => p.bench) } }), [kept]);
  return (
    <>
      {kept.length > 1 && <PowerChart name="Paper account against the Nifty 500" unit="value" data={data} format={pct2} axis={(v) => `${v.toFixed(Math.abs(v) >= 10 || v === 0 ? 0 : 1).replace('-', '−')}%`}
        seriesLabel="Paper account" benchLabel="Nifty 500" defaultLayers={['compare']} layersKey="rulebook-chart-layers-v1" extra={(i) => ['Drawdown', `${kept[i].dd.toFixed(2)} pp`]} />}
      <p className="asof">No average or RSI is drawn on this curve: both belong to price series, and this is a cumulative return. The record is {points.length} sessions long.</p>
    </>
  );
}
