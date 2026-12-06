/** The AllocDonut's client (DESIGN.md §8.5): selection — by tap, click or keyboard — and the
 *  repaint when the surface's figures change. Geometry and shares are alloc-donut.mjs's, the
 *  same module the component renders from, so a repainted ring cannot disagree with the
 *  server paint. Selection is announced in the readout (aria-live) and mirrored on the list
 *  buttons (aria-pressed) and the arcs (data-selected); the arrows move between arcs, Home
 *  and End jump, and focusing an arc selects it — the ring and the list are one control with
 *  two faces. The binding is the page's to make: import { bindAllocDonut, setDonutSegments }
 *  from '@askakshay/ui/components/alloc-donut-client.mjs'. Idempotent per root. */

import { donutArcs, shareText } from '../alloc-donut.mjs';

const bound = new WeakSet();
const R = 15.9155;
const SVGNS = 'http://www.w3.org/2000/svg';

const readSegments = (root) => {
  const el = root.querySelector('[data-donut-segments]');
  if (!el) return [];
  try { const j = JSON.parse(el.textContent ?? '[]'); return Array.isArray(j) ? j : []; } catch { return []; }
};

function select(root, id) {
  const segments = readSegments(root);
  const { arcs } = donutArcs(segments, R);
  const arc = arcs.find((a) => a.id === id) ?? null;
  root.dataset.hasSelection = arc ? 'true' : 'false';
  root.querySelectorAll('[data-donut-seg]').forEach((el) => {
    const on = arc != null && el.dataset.donutSeg === arc.id;
    el.dataset.selected = on ? 'true' : 'false';
    el.setAttribute('tabindex', on || (!arc && el === root.querySelector('[data-donut-seg]')) ? '0' : '-1');
  });
  root.querySelectorAll('[data-donut-pick]').forEach((el) => {
    el.setAttribute('aria-pressed', String(arc != null && el.dataset.donutPick === arc.id));
  });
  const readout = root.querySelector('[data-donut-readout]');
  if (readout && arc) {
    const seg = segments.find((s) => s.id === arc.id);
    readout.textContent = `${arc.label}: ${seg?.amountText ?? ''} — ${shareText(arc.share)} of the whole.`;
  }
  return arc;
}

/** Rebuild the ring and the list from new segments (the surface's figures moved). The
 *  selection is kept when its part still exists, and dropped — with the readout returned to
 *  the surface's default words — when it does not. */
export function setDonutSegments(root, segments, opts = {}) {
  if (!root) return;
  const prev = root.querySelector('[data-donut-seg][data-selected="true"]')?.dataset.donutSeg ?? null;
  const slot = root.querySelector('[data-donut-segments]');
  if (slot) slot.textContent = JSON.stringify(segments);
  const { circumference: C, arcs, excluded } = donutArcs(segments, R);
  const svg = root.querySelector('.ad-svg');
  if (svg) {
    svg.querySelectorAll('[data-donut-seg]').forEach((el) => el.remove());
    arcs.forEach((a, i) => {
      const c = document.createElementNS(SVGNS, 'circle');
      c.setAttribute('cx', '21'); c.setAttribute('cy', '21'); c.setAttribute('r', String(R));
      c.setAttribute('fill', 'none'); c.setAttribute('stroke', a.tone);
      c.setAttribute('stroke-dasharray', `${a.len.toFixed(3)} ${(C - a.len).toFixed(3)}`);
      c.setAttribute('stroke-dashoffset', (-a.offset).toFixed(3));
      c.setAttribute('class', 'ad-seg');
      c.setAttribute('data-donut-seg', a.id);
      c.setAttribute('tabindex', i === 0 ? '0' : '-1');
      c.setAttribute('role', 'button');
      c.setAttribute('aria-label', `${a.label}: ${a.amountText}, ${shareText(a.share)} of the whole`);
      svg.appendChild(c);
    });
  }
  const list = root.querySelector('.ad-list');
  if (list) {
    list.replaceChildren(...arcs.map((a) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'ad-pick';
      btn.dataset.donutPick = a.id; btn.setAttribute('aria-pressed', 'false');
      const dot = document.createElement('i'); dot.setAttribute('aria-hidden', 'true'); dot.style.background = a.tone;
      const name = document.createElement('span'); name.className = 'ad-pick-name'; name.textContent = a.label;
      const fig = document.createElement('span'); fig.className = 'ad-pick-fig'; fig.textContent = `${a.amountText} · ${shareText(a.share)}`;
      btn.append(dot, name, fig); li.appendChild(btn);
      return li;
    }));
  }
  const total = root.querySelector('[data-donut-total]');
  if (total && opts.totalText != null) total.textContent = opts.totalText;
  const centre = root.querySelector('[data-donut-centre]');
  if (centre && opts.centreLabel != null) centre.textContent = opts.centreLabel;
  const note = root.querySelector('[data-donut-note]');
  if (note) note.textContent = excluded.length && opts.excludedText != null ? opts.excludedText : '';
  if (!select(root, prev)) {
    const readout = root.querySelector('[data-donut-readout]');
    if (readout && opts.readoutDefault != null) readout.textContent = opts.readoutDefault;
  }
}

/** Bind one donut root: clicks on arcs and list buttons, arrow/Home/End travel on the ring. */
export function bindAllocDonut(root) {
  if (!root || bound.has(root)) return false;
  if (!root.querySelector('[data-donut-seg]')) return false;
  bound.add(root);
  root.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-donut-pick]');
    if (pick) { select(root, pick.dataset.donutPick); return; }
    const seg = e.target.closest('[data-donut-seg]');
    if (seg) select(root, seg.dataset.donutSeg);
  });
  root.addEventListener('focusin', (e) => {
    const seg = e.target.closest?.('[data-donut-seg]');
    if (seg) select(root, seg.dataset.donutSeg);
  });
  root.addEventListener('keydown', (e) => {
    const seg = e.target.closest?.('[data-donut-seg]');
    if (!seg) return;
    const segs = [...root.querySelectorAll('[data-donut-seg]')];
    const i = segs.indexOf(seg);
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = segs[(i + 1) % segs.length];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = segs[(i - 1 + segs.length) % segs.length];
    else if (e.key === 'Home') next = segs[0];
    else if (e.key === 'End') next = segs[segs.length - 1];
    if (next) { e.preventDefault(); next.focus(); }
  });
  return true;
}
