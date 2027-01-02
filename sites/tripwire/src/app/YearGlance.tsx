import { useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { yearGrid, dayLabel, type GridDay } from './year-grid.ts';
import { fmtR } from './logic.ts';

/* The record at a glance: one cell for each weekday since the first close, shaded by that day's net R (gain or loss), blank
   where nothing closed. One tab stop for the whole grid: a tap picks a day, the arrow keys step through the days that closed,
   and the line above the grid reads the day out. It starts on the best day, as the reel's does. Paper record, not a forecast. */
export function YearGlance({ closed, asOf }: { closed: { exitDay: string; r: number }[]; asOf: string | null }) {
  const g = useMemo(() => yearGrid(closed, asOf), [closed, asOf]);
  const marked = useMemo(() => g.weeks.flatMap((w) => w.days).filter((x): x is GridDay => !!x && x.r != null), [g]);
  const [pick, setPick] = useState<string | null>(null);
  if (!g.weeks.length) return null;
  const cur = marked.find((x) => x.date === pick) ?? g.best;
  const say = (x: GridDay | null) => !x ? '' : `${dayLabel(x.date)}${x === g.best ? ', best day' : x === g.worst ? ', worst day' : ''}: ${fmtR(x.r)} from ${x.n} ${x.n === 1 ? 'close' : 'closes'}`;
  const onClick = (e: MouseEvent<HTMLDivElement>) => { const d = (e.target as HTMLElement).closest<HTMLElement>('[data-day]')?.dataset.day; if (d && marked.some((x) => x.date === d)) setPick(d); };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = Math.max(0, marked.findIndex((x) => x.date === cur?.date));
    setPick(marked[Math.min(marked.length - 1, Math.max(0, i + (e.key === 'ArrowRight' ? 1 : -1)))].date);
  };
  return (
    <section className="card tw-year" aria-labelledby="h-year">
      <div className="card-head"><h2 id="h-year">The record at a glance</h2><span className="muted">{g.closes} closes</span></div>
      <p className="tw-year-pick" aria-live="polite">{say(cur)}</p>
      <div className="tw-year-grid" role="group" tabIndex={0} aria-label={`Net R by day, ${dayLabel(g.weeks[0].start)} to ${dayLabel(g.last!)}. Use the arrow keys to step through the days that closed.`}
        style={{ ['--weeks' as string]: g.weeks.length }} onClick={onClick} onKeyDown={onKey}>
        <div className="tw-year-months" aria-hidden="true">{g.months.map((m) => <span key={m.col} style={{ gridColumn: m.col + 1 }}>{m.label}</span>)}</div>
        <div className="tw-year-cells" aria-hidden="true">
          {g.weeks.map((w) => w.days.map((x, i) => x
            ? <i key={w.start + i} data-day={x.date} data-lv={x.level ?? undefined} data-on={x.date === cur?.date || undefined} style={{ gridColumn: g.weeks.indexOf(w) + 1, gridRow: i + 1 }} />
            : <i key={w.start + i} data-pad="" style={{ gridColumn: g.weeks.indexOf(w) + 1, gridRow: i + 1 }} />))}
        </div>
      </div>
      <div className="tw-year-foot">
        <span className="tw-year-key" aria-hidden="true">Loss <i data-lv="-3" /><i data-lv="-1" /><i /><i data-lv="1" /><i data-lv="3" /> Gain</span>
        <span><b data-tone={g.totalR > 0 ? 'up' : g.totalR < 0 ? 'down' : undefined}>{fmtR(g.totalR)}</b> in all</span>
      </div>
      <p className="muted tw-fine">A blank day had no closes; it is not a flat day. Paper record only, not a forecast.</p>
    </section>
  );
}
