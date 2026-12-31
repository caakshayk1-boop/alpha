import { useMemo } from 'react';
import PowerChart from '@askakshay/ui/components/PowerChart.tsx';
import { OpenTrades, usePositions } from '@askakshay/ui/components/PositionSummary.tsx';
import { priceLoader, type Level, type Marker } from '@askakshay/ui/power-chart';
import '../styles/book-chart.css';

/* The book chart for one name: the family's one chart (packages/ui power-chart.ts) over the daily history this site's own
 * Worker serves, with the paper book drawn on it. The entry or signal close, the stop and the two ladder targets are labelled
 * lines (lib/positions.ts, the same positions the summary under the chart explains); fills, target hits and exits are markers. Both
 * are this page's subject, so they start on; averages, RSI and volume start off (§8.7). */
export const bookChart = (sym: string, levels: Level[], markers: Marker[]) => ({
  name: sym, range: 'MAX' as const, levels, markers, levelsLabel: 'Book levels', markersLabel: 'Fills and exits', defaultLayers: ['levels', 'markers'],
  layersKey: 'tripwire-chart-layers-v1', styleKey: 'tripwire-chart-style-v1',
});
export default function BookChart({ sym, levels, markers }: { sym: string; levels: Level[]; markers: Marker[] }) {
  const load = useMemo(() => priceLoader(sym), [sym]);
  // Both books' open trades in this share over the chart (31 Dec 2026); the page below explains Tripwire's own.
  const pos = usePositions(sym);
  return <><OpenTrades state={pos} /><PowerChart {...bookChart(sym, levels, markers)} load={load} /></>;
}
