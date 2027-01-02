/* The book against the Nifty 500 (2 Jan 2027, terminal wave): one chart for the Ledger tab, the Record tab and the public record.
   Both lines are the published returns on one scale. Under them, either the lead (book less index, in points) or the fall from the
   book's own best close. A close without an index figure has no lead; nothing is filled in. */
import { useMemo } from 'react';
import { TermChart } from '@askakshay/ui/app-kit/term-chart';
export interface BookPoint { d: string; ret: number | null; bench: number | null; dd?: number | null }
const signed = (n: number, unit = '') => { const t = Math.abs(n).toFixed(2); return `${+t === 0 ? '' : n > 0 ? '+' : '−'}${t}${unit}`; };
const axis = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}%`;
export default function BookChart({ pts, under = 'lead' }: { pts: BookPoint[]; under?: 'lead' | 'fall' }) {
  const v = useMemo(() => {
    const xs = pts.filter((x) => x.ret != null), pct = (n: number) => signed(n, '%');
    const vals = xs.map((x) => (under === 'fall' ? x.dd ?? null : x.ret != null && x.bench != null ? x.ret - x.bench : null));
    return { days: xs.map((x) => x.d), series: [{ key: 'book', label: 'Book', vals: xs.map((x) => x.ret), say: pct, main: true }, { key: 'bench', label: 'Nifty 500', vals: xs.map((x) => x.bench), say: pct }],
      pane: vals.some((x) => x != null) ? { label: under === 'fall' ? 'Off best' : 'Lead, pts', vals, say: (n: number) => signed(n) } : undefined };
  }, [pts, under]);
  return <TermChart name={`Return since the record began, after charges: the book against the Nifty 500, with ${under === 'fall' ? 'the fall from its best close' : 'its lead'}`} days={v.days} series={v.series} pane={v.pane} zero axis={axis} />;
}
