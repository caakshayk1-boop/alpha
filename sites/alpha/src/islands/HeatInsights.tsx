import { useMemo, useState, type MouseEvent } from 'react';
import { longDate, num, pct } from '../lib/format.ts';
import { basisFigure, type HeatRow } from '../lib/heat-map.ts';
import { divergences, extremes, sectorRollups, EXTREME_KINDS, type Divergence, type ExtremeKind } from '../lib/heat-insights.ts';

/* The smarter map's reading layer, computed entirely from the close snapshot's published
   fields (see lib/heat-insights.ts): sectors first as a roll-up strip, then the names where
   the published figures disagree with each other, then the extremes of each figure. Every
   block names its basis and its date; a figure the screen did not publish is stated as not
   published, never filled in. These are descriptions of one close — not signals. */

const moveCls = (v: number | null) => v == null ? 'flat' : v > 0 ? 'up' : v < 0 ? 'down' : 'flat';

function patternFigures(d: Divergence, row: HeatRow): string {
  switch (d.kind) {
    case 'bounce': return `${pct(row[5], 2)} today · ${basisFigure('high', row[8] as number)} from its 52-week high`;
    case 'oversold-holding': return `RSI ${Math.round(row[9] as number)} · ${pct(row[10], 1)} against its 200-day average`;
    case 'hot-at-high': return `RSI ${Math.round(row[9] as number)} · ${basisFigure('high', row[8] as number)} from its 52-week high`;
    case 'washed-out': return `${pct(row[5], 2)} today · RSI ${Math.round(row[9] as number)}`;
  }
}
const extremeFigure = (kind: ExtremeKind, v: number): string =>
  kind === 'oversold' || kind === 'overbought' ? `RSI ${Math.round(v)}`
  : kind === 'near-high' ? basisFigure('high', v) : pct(v, 2);

export default function HeatInsights({ rows, asOf, sector, onSector, onPick }: {
  rows: readonly HeatRow[];
  asOf: string | null;
  sector: string;
  onSector: (s: string) => void;
  onPick: (sym: string, el: HTMLElement) => void;
}) {
  const [kind, setKind] = useState<ExtremeKind>('gainers');
  const rollups = useMemo(() => sectorRollups(rows), [rows]);
  const patterns = useMemo(() => divergences(rows), [rows]);
  const extremeRows = useMemo(() => extremes(rows, kind), [rows, kind]);
  const dated = useMemo(() => rows.filter((r) => r[5] != null).length, [rows]);
  const pick = (e: MouseEvent<HTMLButtonElement>, sym: string) => onPick(sym, e.currentTarget);
  const dateWord = asOf ? longDate(asOf) : 'date unavailable';
  return <div className="hm-insights">
    <section className="panel pad hm-strip-panel" aria-labelledby="hm-strip-h">
      <header className="hm-insights-head">
        <h3 id="hm-strip-h" className="t-heading">Sectors at this close</h3>
        <p className="asof">Last published close · {dateWord} · {num(rows.length)} companies in the current scope, {num(dated)} dated to this close. Strongest median move first; open a sector to filter the map to it.</p>
      </header>
      <div className="hm-strip" role="group" aria-label="Sector roll-ups">
        {rollups.map((s) => <button key={s.sector} type="button" className="hm-chip" aria-pressed={sector === s.sector}
          onClick={() => onSector(sector === s.sector ? '' : s.sector)}>
          <b>{s.sector}</b>
          {s.medianMove != null
            ? <span className={moveCls(s.medianMove)}>median {pct(s.medianMove, 2)}</span>
            : <span className="flat">no dated moves at this close</span>}
          {s.above200Pct != null
            ? <span>{num(s.above200Pct)}% above their 200-day average ({num(s.above200N)} published)</span>
            : <span>200-day position not published</span>}
          <small>{num(s.n)} companies · {num(s.up)} up / {num(s.down)} down</small>
        </button>)}
      </div>
      <p className="asof hm-insights-foot">Median day change and the share above the 200-day average are computed from the screen snapshot of {dateWord} — the published day change, and each price against its published 200-day average. A sector with no published figure says so rather than borrowing one.</p>
    </section>
    <section className="panel pad hm-standout" aria-labelledby="hm-standout-h">
      <header className="hm-insights-head">
        <h3 id="hm-standout-h" className="t-heading">What stands out at this close</h3>
        <p className="asof">Where the snapshot’s own figures disagree with each other, and the ends of each figure. Every rule is printed with its pattern, so each name can be re-derived from the snapshot by hand.</p>
      </header>
      {patterns.length
        ? <div className="hm-patterns">{patterns.map((d) => <article key={d.kind} className="hm-pattern">
            <h4 className="t-small">{d.label}</h4>
            <p className="asof">{d.rule}</p>
            <p className="asof">{num(d.count)} {d.count === 1 ? 'company matches' : 'companies match'}{d.count > d.names.length ? ` · the ${num(d.names.length)} largest by published market value are shown` : ''}.</p>
            <div className="hm-pattern-names">{d.names.map(({ row }) => <button key={row[0]} type="button" className="hm-name"
              onClick={(e) => pick(e, row[0])} aria-haspopup="dialog">
              <b>{row[0]}</b><span>{patternFigures(d, row)}</span>
            </button>)}</div>
          </article>)}</div>
        : <p className="asof">No company in the current scope matches a disagreement pattern at this close.</p>}
      <div className="hm-extremes">
        <div className="hm-actions" role="group" aria-label="Extreme lists">
          {EXTREME_KINDS.map((k) => <button key={k.key} type="button" className="btn" aria-pressed={kind === k.key} onClick={() => setKind(k.key)}>{k.label}</button>)}
        </div>
        {extremeRows.length
          ? <ol className="hm-extreme-list">{extremeRows.map(({ row, value }, i) => <li key={row[0]}>
              <span className="hm-extreme-rank">{i + 1}</span>
              <button type="button" className="hm-name" onClick={(e) => pick(e, row[0])} aria-haspopup="dialog">
                <b>{row[0]}</b><span>{row[1]}</span>
              </button>
              <span className={`hm-extreme-fig ${kind === 'gainers' || kind === 'losers' ? moveCls(value) : ''}`}>{extremeFigure(kind, value)}</span>
            </li>)}</ol>
          : <p className="asof">The screen published no {EXTREME_KINDS.find((k) => k.key === kind)?.figure} figures for this scope at this close.</p>}
      </div>
      <p className="asof hm-insights-foot">Source: the Alpha screen snapshot, last published close {dateWord}. Figures are the published day change, distance from the 52-week high, RSI 14 and price against the 200-day average — nothing is mixed in from the delayed quote layer. A pattern or an extreme is a description of that close: <b>not a signal</b>, and not a recommendation.</p>
    </section>
  </div>;
}
