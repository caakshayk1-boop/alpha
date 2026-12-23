import { useEffect, useRef, useState } from 'react';
import { mountChart, renderStatic, type ChartOptions, type PowerChart as Handle } from '../power-chart.ts';
import '../power-chart.css';

/** The family's one chart in React: the server prints the resting chart, then the shared engine (power-chart.ts) takes over
 *  the element. A new `id` builds a new chart; new data, levels or markers are drawn into the standing one without moving
 *  the reader's window. */
export default function PowerChart({ id, ...options }: ChartOptions & { id?: string }) {
  const host = useRef<HTMLDivElement>(null), chart = useRef<Handle | null>(null), first = useRef(true);
  // One object for the life of the element: React writes the markup again whenever this object changes, which would wipe the live chart.
  const [html] = useState(() => ({ __html: renderStatic(options) })), latest = useRef(options); latest.current = options;
  const key = id ?? options.name;
  useEffect(() => { first.current = true; const h = mountChart(host.current as HTMLDivElement, latest.current); chart.current = h; return () => { h.destroy(); chart.current = null; }; }, [key]);
  const { data, levels, levelsLabel, defaultLayers, markers, load, live } = options;
  useEffect(() => { if (first.current) { first.current = false; return; } chart.current?.update({ data, levels, levelsLabel, defaultLayers, markers, load, live }); }, [data, levels, markers, load, live?.px, live?.t]);
  return <div ref={host} className={`pc pc-${options.size ?? 'page'}${options.unit === 'value' ? ' pc-curve' : ''}`} dangerouslySetInnerHTML={html} />;
}
