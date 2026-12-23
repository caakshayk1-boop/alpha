/** The book chart's mount: an external module script reads the page's own JSON (a data block, not code) and renders the shared
 *  chart into its mount point, over the resting chart the page already printed there, so nothing moves. */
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
