import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { companyHref, longDate, num, pct } from '../lib/format.ts';
import type { Movement } from '../lib/heat-map.ts';
import { heatColour, heatScaleGradient, windowMeta, type MapWindow } from '../lib/heat-scale.ts';
import { layoutTreemap, mapLabel } from '../lib/heat-treemap.ts';
import { quoteStamp } from './live.ts';

/** The full heat map: one continuous treemap over every company in scope — sector frames and
 *  company tiles both sized by published market value, coloured on the window's diverging
 *  scale (lib/heat-scale.ts), with the printed legend below. Detail rides a floating card:
 *  hover shows it on a fine pointer, a first tap pins it on touch (a second tap follows the
 *  tile's own link to the dossier), and keyboard focus shows it too — the card is positioned
 *  beside the tile, never over it. The card holds no controls and is hidden from assistive
 *  tech on purpose: every tile is a real link whose accessible name carries the same reading,
 *  so the card is a visual aid, never the only path to the facts. */
const CARD_W = 264;
const moveWord = (n: number) => (n > 0 ? 'rose' : n < 0 ? 'fell' : 'unchanged');

interface Active { sym: string; pinned: boolean }

export default function HeatTreemap({ movements, window: win, asOf }: {
  movements: Movement[];
  window: MapWindow;
  asOf: string | null;
}) {
  const meta = windowMeta(win);
  const wrapRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const tileEls = useRef(new Map<string, HTMLAnchorElement>());
  const touchLike = useRef(false);
  const [width, setWidth] = useState(1200);
  const [active, setActive] = useState<Active | null>(null);
  const [cardPos, setCardPos] = useState<{ sym: string; left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const el = wrapRef.current; if (!el) return;
    const ro = new ResizeObserver(entries => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w) setWidth(prev => (Math.abs(prev - w) > 2 ? w : prev));
    });
    ro.observe(el); return () => ro.disconnect();
  }, []);

  const ratio = width < 640 ? 1.5 : 0.6;
  const height = Math.max(420, Math.min(900, Math.round(width * ratio)));

  const bySym = useMemo(() => new Map(movements.map(m => [m.row[0], m])), [movements]);
  const layout = useMemo(() => {
    const groups = new Map<string, Movement[]>();
    for (const m of movements) {
      const a = groups.get(m.row[2]) ?? [];
      a.push(m);
      groups.set(m.row[2], a);
    }
    const laid = layoutTreemap(
      [...groups].map(([label, items]) => ({ label, items: items.map(i => ({ key: i.row[0], value: i.row[4] })) })),
      width, height);
    const sectorMove = new Map<string, number>();
    for (const [label, items] of groups) {
      let sum = 0, den = 0;
      for (const i of items) { sum += i.move * i.row[4]; den += i.row[4]; }
      sectorMove.set(label, den ? sum / den : 0);
    }
    return { laid, sectorMove };
  }, [movements, width, height]);

  const placeCard = (sym: string) => {
    const el = tileEls.current.get(sym);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const cardH = cardRef.current?.offsetHeight || 172;
    const left = Math.max(8, Math.min(vw - CARD_W - 8, r.left + r.width / 2 - CARD_W / 2));
    let top = r.top - cardH - 10;                       // first choice: above the tile
    if (top < 8) top = r.bottom + 10;                  // no room above: below the tile
    if (top + cardH > vh - 8) top = Math.max(8, vh - cardH - 8); // last resort: clamp on screen
    setCardPos({ sym, left, top });
  };

  useEffect(() => {
    if (!active) { setCardPos(null); return; }
    placeCard(active.sym);
    const onMove = () => placeCard(active.sym);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, { capture: true, passive: true });
    return () => { window.removeEventListener('resize', onMove); window.removeEventListener('scroll', onMove, { capture: true }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, width, height]);

  const activeMove = active ? bySym.get(active.sym) : undefined;
  const showCard = active && activeMove && cardPos && cardPos.sym === active.sym;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && active?.pinned) {
      const sym = active.sym;
      setActive(null);
      tileEls.current.get(sym)?.focus();
      return;
    }
    const sym = (e.target as HTMLElement).dataset?.sym;
    if (!sym || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const tiles = layout.laid.groups.flatMap(g => g.tiles);
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const pick = e.key === 'Home' ? tiles[0] : tiles[tiles.length - 1];
      if (pick) tileEls.current.get(pick.key)?.focus();
      return;
    }
    const cur = tiles.find(t => t.key === sym);
    if (!cur) return;
    const cx = cur.x + cur.w / 2, cy = cur.y + cur.h / 2;
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key as 'ArrowRight']!;
    let best: string | null = null, bestScore = Infinity;
    for (const t of tiles) {
      if (t.key === sym) continue;
      const dx = t.x + t.w / 2 - cx, dy = t.y + t.h / 2 - cy;
      const primary = dx * dir[0] + dy * dir[1];
      if (primary <= 4) continue;
      const cross = Math.abs(dx * dir[1] - dy * dir[0]);
      const score = primary + 2.2 * cross;
      if (score < bestScore) { bestScore = score; best = t.key; }
    }
    if (best) { e.preventDefault(); tileEls.current.get(best)?.focus(); }
  };

  const pctOf = (v: number, total: number) => `${(v / total * 100).toFixed(3)}%`;
  const allTiles = layout.laid.groups.flatMap(g => g.tiles);

  return (
    <div className="tm">
      <div className="tm-canvas" ref={wrapRef} style={{ height }} role="group"
        aria-label={`Treemap of ${num(movements.length)} companies, sized by published market value, coloured by the ${meta.noun} move`}
        onKeyDown={onKeyDown}
        onClick={e => { if (e.target === e.currentTarget && active?.pinned) setActive(null); }}
        onPointerLeave={() => { if (active && !active.pinned) setActive(null); }}>
        {layout.laid.groups.map(g => (
          <div key={g.label} className="tm-frame" aria-hidden="true"
            style={{ left: pctOf(g.rect.x, width), top: pctOf(g.rect.y, height), width: pctOf(g.rect.w, width), height: pctOf(g.rect.h, height) }}>
            {g.headerH > 0 && (
              <p className="tm-frame-head" style={{ height: g.headerH }}>
                <span className="tm-frame-name">{g.label}</span>
                {/* Narrow frames keep the sector's name whole: the count yields first, then the
                    move. A sector with no published move says so — it never borrows a zero. */}
                {g.rect.w >= 210 && (
                  <span className="tm-frame-move">{layout.sectorMove.has(g.label)
                    ? `${pct(layout.sectorMove.get(g.label)!, 1)}${g.rect.w >= 380 ? ` · ${g.tiles.length} cos` : ''}`
                    : 'no published move'}</span>
                )}
              </p>
            )}
          </div>
        ))}
        {allTiles.map(rect => {
          const m = bySym.get(rect.key)!;
          const [sym, name] = m.row;
          const { bg, fg } = heatColour(m.move, meta.cap);
          let label = mapLabel(rect.w, rect.h);
          const symFit = (rect.w - 10) / Math.max(1, sym.length * 0.74);
          if (label === 'full' && symFit < 8.5) label = 'mid';
          if (label === 'mid' && symFit < 8.5) label = 'sym';
          if (label === 'sym' && symFit < 7) label = 'init';
          const symFont = Math.min(14.5, Math.max(7, symFit));
          const word = moveWord(m.move);
          /* No aria-label: the spoken name is the visible text plus a screen-reader-only detail line,
             so it always starts with what the tile shows (WCAG 2.5.3, label in name). */
          const detail = `${word} ${Math.abs(m.move).toFixed(2)} percent over ${meta.noun}${m.t != null ? `, delayed quote ${quoteStamp(m.t)}` : `, at the published close ${asOf ? longDate(asOf) : ''}`}. Open the company dossier.`;
          return (
            <a key={sym} href={companyHref(sym)} data-sym={sym}
              ref={el => { if (el) tileEls.current.set(sym, el); else tileEls.current.delete(sym); }}
              className="tm-tile" style={{
                left: pctOf(rect.x, width), top: pctOf(rect.y, height),
                width: pctOf(rect.w, width), height: pctOf(rect.h, height),
                background: bg, color: fg,
              }}
              onPointerDown={e => { touchLike.current = e.pointerType !== 'mouse'; }}
              onPointerEnter={e => { if (e.pointerType === 'mouse' && !active?.pinned) setActive({ sym, pinned: false }); }}
              onFocus={() => { if (!active?.pinned) setActive({ sym, pinned: false }); }}
              onBlur={() => { if (active && !active.pinned && active.sym === sym) setActive(null); }}
              onClick={e => {
                if (active?.pinned && active.sym === sym) { setActive(null); return; } // second tap follows the link
                if (touchLike.current) { e.preventDefault(); setActive({ sym, pinned: true }); }
              }}>
              {label === 'full' && (<>
                <b style={{ fontSize: symFont }}>{sym}</b>
                <span className="tm-tname">{name}</span>
                <span className="tm-tmove">{pct(m.move, 2)}</span>
              </>)}
              {label === 'mid' && (<>
                <b style={{ fontSize: symFont }}>{sym}</b>
                <span className="tm-tmove">{pct(m.move, 2)}</span>
              </>)}
              {label === 'sym' && <b style={{ fontSize: symFont }}>{sym}</b>}
              {label === 'init' && <b className="tm-tinit">{sym.charAt(0)}</b>}
              <span className="sr-only">{label === 'full' ? `, ${detail}` : `, ${sym}, ${name}, ${detail}`}</span>
            </a>
          );
        })}
      </div>

      {showCard && (
        <div className="tm-card" ref={cardRef} style={{ left: cardPos.left, top: cardPos.top, width: CARD_W }} aria-hidden="true">
          <p className="tm-card-name">{activeMove.row[1]}</p>
          <p className="tm-card-sub">{activeMove.row[0]} · {activeMove.row[2]} · ₹{num(activeMove.row[4])} crore market value</p>
          <p className="tm-card-move">
            <span className="tm-card-fig">{pct(activeMove.move, 2)}</span>
            <span>{moveWord(activeMove.move)} over {meta.noun}{activeMove.t != null ? ` · delayed quote ${quoteStamp(activeMove.t)}` : ''}</span>
          </p>
          <dl className="tm-card-facts">
            <div><dt>Published close</dt><dd>{activeMove.row[7] != null ? `₹${num(activeMove.row[7], 2)}` : 'Not published'}</dd></div>
            <div><dt>Screen score</dt><dd>{activeMove.row[12] != null ? `${num(activeMove.row[12], 1)} of 100` : 'Not published'}</dd></div>
          </dl>
          {active.pinned && <p className="tm-card-foot">Tap the tile again to open its dossier.</p>}
        </div>
      )}

      <div className="tm-legend">
        <div className="tm-legend-bar" style={{ background: heatScaleGradient(meta.cap) }} aria-hidden="true" />
        <div className="tm-legend-scale" aria-hidden="true">
          <span>−{meta.cap}%</span><span>0</span><span>+{meta.cap}%</span>
        </div>
        <p className="asof tm-legend-note">
          Colour is the {meta.noun} move, at full strength by ±{meta.cap}% — the same shade means the same move on any day.
          Tile and frame sizes follow published market value; the smallest tiles are held at a visible sliver rather than drawn to exact scale.
          The sector figure in each frame is its companies’ market-value-weighted move.
        </p>
      </div>
    </div>
  );
}
