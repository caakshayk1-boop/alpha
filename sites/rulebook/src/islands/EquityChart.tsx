import SeriesChart from '@askakshay/ui/components/SeriesChart.tsx';

/* The Models hero is the family's one chart (SeriesChart, packages/ui) drawn over the published
   ledger curve: heroSeries' own points — the account's cumulative return after charges and the
   Nifty 500's change from the first record day's close, on the same axis, with the drawdown at
   the pointed day in the readout. Nothing is recomputed here; the island only presents the
   series the page already publishes (the figures-as-a-table below the chart is the same data).
 * No moving average and no RSI is drawn, by design, and the note under the chart says why on the
 * page itself: averages and RSI are price-series indicators, this curve is a cumulative return —
 * and at the record's present length the history is also shorter than either indicator needs. */
export interface EquityPoint { date: string; ret: number | null; bench: number | null; dd: number }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dmy = (iso: string) => { const [y, m, d] = iso.split('-'); return `${+d} ${MONTHS[+m - 1]} ${y}`; };
/** The page's own percentage voice (lib/fmt.ts pct at 2dp), mirrored so the chart reads as the page does. */
const pct2 = (v: number) => { const t = Math.abs(v).toFixed(2); return `${Number(t) === 0 ? '' : v > 0 ? '+' : v < 0 ? '−' : ''}${t}%`; };

export default function EquityChart({ points }: { points: EquityPoint[] }) {
  const first = points[0], last = points[points.length - 1];
  return (
    <>
      <SeriesChart
        labels={points.map((p) => dmy(p.date))}
        values={points.map((p) => p.ret)}
        seriesLabel="Paper account"
        compare={{ label: 'Nifty 500', values: points.map((p) => p.bench) }}
        defaultLayers={['compare']}
        layersKey="rulebook-chart-layers-v1"
        formatValue={pct2}
        zeroLine
        extra={(i) => <><span className="sc-read-k">Drawdown</span> <b>{points[i].dd.toFixed(2)} pp</b></>}
        ariaLabel={`Paper account ${last?.ret != null ? pct2(last.ret) : '—'} against the Nifty 500 ${last?.bench != null ? pct2(last.bench) : '—'} from ${first ? dmy(first.date) : ''} to ${last ? dmy(last.date) : ''}`}
      />
      <p className="asof">No average or RSI is drawn on this curve: both belong to price series, and this is a cumulative return. The record is also {points.length} sessions long — an average needs 20 and an RSI 15 — so neither could be drawn honestly yet in any case.</p>
    </>
  );
}
