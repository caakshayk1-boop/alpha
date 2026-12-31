import { useEffect, useRef } from 'react';
import type { ChartOptions, PowerChart as Handle } from '../power-chart.ts';
import '../power-chart.css';

/** The family's chart for app sheets that open on a tap (31 Dec 2026, owner: "lighter versions"). Same engine and same options as
 *  PowerChart.tsx, but the engine (about 19 KB gzip) is fetched only when a chart is shown, so an app's home no longer downloads
 *  it. The resting chart is drawn as soon as the engine arrives, then the engine takes over the element, exactly as PowerChart
 *  does after the server's markup. Pages whose chart is part of the page keep PowerChart.tsx and its server-drawn chart. */
export default function PowerChartLazy({ id, ...options }: ChartOptions & { id?: string }) {
  const host = useRef<HTMLDivElement>(null), chart = useRef<Handle | null>(null), latest = useRef(options); latest.current = options;
  const key = id ?? options.name;
  useEffect(() => {
    let gone = false, h: Handle | null = null;
    import('../power-chart.ts').then((m) => {
      const el = host.current; if (gone || !el) return;
      el.innerHTML = m.renderStatic(latest.current); h = m.mountChart(el, latest.current); chart.current = h; el.removeAttribute('aria-busy');
    }).catch(() => { const el = host.current; if (!gone && el) { el.removeAttribute('aria-busy'); el.innerHTML = '<p class="pc-wait">The chart could not load just now. Close and open it again.</p>'; } });
    return () => { gone = true; h?.destroy(); chart.current = null; };
  }, [key]);
  const { data, levels, levelsLabel, defaultLayers, markers, load, live } = options;
  useEffect(() => { chart.current?.update({ data, levels, levelsLabel, defaultLayers, markers, load, live }); }, [data, levels, markers, load, live?.px, live?.t]);
  return <div ref={host} aria-busy="true" className={`pc pc-${options.size ?? 'page'}${options.unit === 'value' ? ' pc-curve' : ''} pc-lazy`} />;
}
