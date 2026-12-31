import { useMemo } from 'react';
import { priceFor, usePriceState } from './useLiveQuote.ts';
import { priceSets } from '../lib/price-sets.ts';
import '../styles/price-chart.css';
import '../styles/chart-studio.css';
import PositionSummary, { OpenTrades, usePositionLayers, usePositions } from '@askakshay/ui/components/PositionSummary.tsx';
import PowerChart from '@askakshay/ui/components/PowerChart.tsx';
import type { Level } from '@askakshay/ui/power-chart';

/* The dedicated chart page's chart: the family's one chart at full width, with every bar size the data honestly serves. Days,
 * weeks, months, quarters and years combine the feed's own daily bars; 1-hour and 4-hour candles come from the source's one
 * month of 60-minute bars. The 52-week high and low are the screen's published fields, drawn only when chosen (§8.7). A share in a
 * paper book shows that position's lines and fills instead, on from the start: they are what the reader opened it for. */
const PLAIN = ['markers'], HELD = ['levels', 'markers'];
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
export default function ChartStudio({ sym, price, priceAsOf, high52, low52 }: {
  sym: string; snapshotDay?: string | null; price?: number | null; priceAsOf?: string | null; high52?: number | null; low52?: number | null;
}) {
  const load = useMemo(() => priceSets(sym, price, priceAsOf), [sym, price, priceAsOf]);
  const levels = useMemo<Level[]>(() => [...(fin(high52) ? [{ value: high52, label: '52-week high', tone: 'ref' as const }] : []), ...(fin(low52) ? [{ value: low52, label: '52-week low', tone: 'ref' as const }] : [])], [high52, low52]);
  const pos = usePositions(sym), layers = usePositionLayers(pos.list), held = layers.levels.length > 0;
  const live = priceFor(usePriceState(), sym, price ?? null, priceAsOf);
  return (
    <figure className="panel alpha-price cs-panel" aria-label={`Full price chart for ${sym}`}>
      <OpenTrades state={pos} live={live} />
      <PowerChart name={sym} size="wide" load={load} live={live} range="MAX" hours levels={held ? layers.levels : levels} levelsLabel={held ? layers.levelsLabel : '52-week high and low'} markers={layers.markers} markersLabel="Paper buys and sells" defaultLayers={held ? HELD : PLAIN} layersKey="alpha-chart-layers-v1" styleKey="alpha-chart-style-v1" />
      <figcaption className="asof">Drag across the chart to measure any stretch. Drag the strip under it to move through the whole history. 1-hour and 4-hour candles are in Options; the source keeps one month of them.</figcaption>
      <PositionSummary state={pos} live={live} />
    </figure>
  );
}
