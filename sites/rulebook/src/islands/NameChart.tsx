import { useMemo } from 'react';
import PowerChart from '@askakshay/ui/components/PowerChart.tsx';
import { OpenTrades, usePositions } from '@askakshay/ui/components/PositionSummary.tsx';
import { priceLoader, type Level, type Marker } from '@askakshay/ui/power-chart';
import '../styles/name-chart.css';

/* The chart for one name in the ledger: the family's one chart (packages/ui power-chart.ts) over the daily history this site's
 * own Worker serves, with the rule's memory drawn on it. The ledger's entry and exit dates are markers; the live call's entry,
 * stop and target are labelled levels, all computed at build time from the published ledger. Both are this page's subject, so
 * they start on; averages, RSI and volume start off, and every layer is the reader's to change in Options (§8.7). */
export default function NameChart({ sym, levels, markers }: { sym: string; levels: Level[]; markers: Marker[] }) {
  const load = useMemo(() => priceLoader(sym), [sym]);
  // Both books' open trades in this share over the chart (31 Dec 2026); the page below explains Rulebook's own.
  const pos = usePositions(sym);
  return (
    <figure className="nc-panel" aria-label={`Price chart for ${sym} with the ledger's calls on it`}>
      <OpenTrades state={pos} />
      <PowerChart name={sym} range="MAX" load={load} levels={levels} markers={markers} levelsLabel="Call levels" markersLabel="Ledger calls"
        defaultLayers={['levels', 'markers']} layersKey="rulebook-chart-layers-v1" styleKey="rulebook-chart-style-v1" />
      <figcaption className="nc-cap">The markers and lines are the ledger’s own calls and levels, kept below in words. Prices are daily, delayed and unofficial, from Yahoo Finance. Longer candles combine daily ones: first open, highest high, lowest low, last close.</figcaption>
    </figure>
  );
}
