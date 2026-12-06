/** The ForecastSlider's client (DESIGN.md §8.5): binds the range input to the readout, and
 *  replaces the path when the surface's own inputs change it. It computes nothing — every
 *  figure it paints is a point of the path the surface handed it, formatted by the surface.
 *  The binding is the page's to make (the page owns the path): import { bindForecastSlider,
 *  setForecastPoints } from '@askakshay/ui/components/forecast-slider-client.mjs'. Binding is
 *  idempotent per root, so a surface may call it on every repaint without stacking listeners. */

import { cleanPoints, clampIndex, forecastReadout, crossingIndex } from '../forecast-path.mjs';

const bound = new WeakSet();

const readJson = (root, sel) => {
  const el = root.querySelector(sel);
  if (!el) return null;
  try { return JSON.parse(el.textContent ?? 'null'); } catch { return null; }
};

function paint(root, points, index) {
  const r = forecastReadout(points, index);
  const input = root.querySelector('[data-fc-input]');
  if (!r || !input) return;
  const set = (sel, text) => { const el = root.querySelector(sel); if (el) el.textContent = text; };
  set('[data-fc-value]', r.point.valueText);
  set('[data-fc-when]', r.point.label);
  set('[data-fc-note]', r.point.note ?? '');
  input.setAttribute('aria-valuetext', `${r.point.label}: ${r.point.valueText}`);
}

function paintEnds(root, points) {
  const first = points[0], last = points[points.length - 1];
  const set = (sel, text) => { const el = root.querySelector(sel); if (el) el.textContent = text; };
  const meta = readJson(root, '[data-fc-crossing]') ?? {};
  const cross = meta.target != null && meta.crossingLabel ? crossingIndex(points, meta.target) : -1;
  set('[data-fc-first]', first ? first.label : '');
  /* A crossing on the final point already names that month — the end label stands down. */
  set('[data-fc-last]', last && cross !== points.length - 1 ? last.label : '');
  const crossEl = root.querySelector('[data-fc-cross]');
  if (crossEl) {
    if (cross > 0 && points.length >= 2) {
      crossEl.hidden = false;
      crossEl.textContent = `${meta.crossingLabel} · ${points[cross].label}`;
      /* The label is centred on its month, clamped so it never spills past the track's ends. */
      crossEl.style.left = `${Math.min(88, Math.max(12, (cross / (points.length - 1)) * 100))}%`;
    } else crossEl.hidden = true;
  }
}

/** Bind one slider root. Returns false when the root is not a live slider (the empty state). */
export function bindForecastSlider(root) {
  if (!root || bound.has(root)) return false;
  const input = root.querySelector('[data-fc-input]');
  if (!input) return false;
  bound.add(root);
  const points = cleanPoints(readJson(root, '[data-fc-points]') ?? []);
  paint(root, points, Number(input.value) || 0);
  input.addEventListener('input', () => {
    paint(root, cleanPoints(readJson(root, '[data-fc-points]') ?? []), Number(input.value) || 0);
  });
  return true;
}

/** Replace the path under a bound (or unbound) slider. The reader's place on the walk is kept
 *  where the new path still reaches it — clamped, never reset — so a surface that recomputes
 *  on every keystroke does not throw the reader back to today mid-drag. The crossing target
 *  usually moves with the path (it is one of the surface's own figures): pass it in opts and
 *  the mark is re-judged; omit it and the mark keeps the judgement it was built with. */
export function setForecastPoints(root, points, opts = {}) {
  if (!root) return;
  const pts = cleanPoints(points);
  const slot = root.querySelector('[data-fc-points]');
  if (slot) slot.textContent = JSON.stringify(pts);
  if (opts.target !== undefined || opts.crossingLabel !== undefined) {
    const meta = root.querySelector('[data-fc-crossing]');
    if (meta) meta.textContent = JSON.stringify({ target: opts.target ?? null, crossingLabel: opts.crossingLabel ?? null });
  }
  const input = root.querySelector('[data-fc-input]');
  if (!input || pts.length < 2) return;
  const at = clampIndex(pts, Number(input.value) || 0);
  input.max = String(pts.length - 1);
  input.value = String(at);
  paintEnds(root, pts);
  paint(root, pts, at);
}
