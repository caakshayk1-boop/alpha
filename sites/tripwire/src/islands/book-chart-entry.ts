/** The book chart's mount (5 Dec 2026): Tripwire's pages carry no Astro islands — the site's CSP
 *  audit (scripts/check.mjs) allows no inline script or style, and an island's bootstrap is both.
 *  So the chart mounts the way the site's other behaviour mounts: an external module script that
 *  reads the page's own JSON (a data block, not code) and renders the shared React chart into its
 *  mount point. The component is the family's one SeriesChart, exactly as on Alpha and Rulebook;
 *  only the mounting differs, because the site's rules differ. */
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import BookChart from './BookChart.tsx';

const mount = document.getElementById('book-chart');
const data = document.getElementById('book-chart-data');
if (mount && data) {
  try {
    const props = JSON.parse(data.textContent ?? '{}') as { sym: string; levels: never[]; markers: never[] };
    if (props && typeof props.sym === 'string') createRoot(mount).render(createElement(BookChart, props));
  } catch { /* the panels below the mount carry the same figures in words; the chart is an addition */ }
}
