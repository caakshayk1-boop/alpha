/* The live gate (5 Dec 2026): the gate surfaces (the front page's status line and barometer, the Engines
 * wall's gate card, the Data status page's gate sentence) are rendered at build time from the Swing feed
 * the engines pipeline commits to this repository — a commit that triggers no Tripwire rebuild, so the
 * build's gate can sit a generation behind the feed. On load, this asks the Worker (/api/gate, which reads
 * the same committed file from the repository's main branch at request time) and restates each surface
 * from the live feed when — and only when — its gate is dated later than the build's (lib/gate-live.ts
 * makes that call). A failed or older answer leaves the build's render exactly as it stands: the surfaces
 * always state one whole generation, with its date, never a blend. Navigation-aware, like status.ts. */
import { composeBarometer, type Barometer } from '../lib/barometer.ts';
import { pickGateFeed, type GateFeed } from '../lib/gate-live.ts';
import { longDate, shortDate, n0 } from '../lib/fmt.ts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const chipHtml = (on: boolean) => `<i aria-hidden="true"></i>Gate ${on ? 'on' : 'off'}`;

function applyStatusline(el: HTMLElement, f: GateFeed) {
  const g = f.gate;
  const chip = el.querySelector<HTMLElement>('.sl-main .chip');
  if (chip) { chip.dataset.state = g.on ? 'gate-on' : 'gate-off'; chip.innerHTML = chipHtml(g.on); }
  const p = el.querySelector<HTMLElement>('.sl-main p');
  if (p) p.innerHTML = `<b>Market gate ${g.on ? 'on' : 'off'}</b> · ${g.passed} of ${g.checks.length} checks passed, at the close of ${longDate(g.date)}. The Swing feed's gate is context for the engines, never their switch.${f.data_through ? ` Its data runs through ${longDate(f.data_through)}.` : ''}`;
}

function applyGateCard(el: HTMLElement, f: GateFeed) {
  const g = f.gate;
  const chip = el.querySelector<HTMLElement>('.x-head .chip');
  if (chip) { chip.dataset.state = g.on ? 'gate-on' : 'gate-off'; chip.innerHTML = chipHtml(g.on); }
  const desc = el.querySelector<HTMLElement>('.x-desc');
  if (desc) desc.innerHTML = `At the close of ${longDate(g.date)}, ${g.passed} of ${g.checks.length} checks passed.${f.data_through ? ` The feed's data runs through ${longDate(f.data_through)}.` : ''}`;
  const dds = el.querySelectorAll<HTMLElement>('.eng-figs dd');
  if (dds[0]) dds[0].textContent = `${n0(g.passed)} of ${n0(g.checks.length)}`;
  if (dds[1]) dds[1].textContent = shortDate(g.date);
  const rate = el.querySelector<HTMLElement>('.eng-rate');
  if (rate) rate.innerHTML = 'The gate is read from the Swing feed, the same state the front page states. It colours the engines’ context; it does not turn any of them on or off.';
}

/* The barometer's published-state markup, in the SmartCard anatomy Barometer.astro renders at build
   time (Wave A): the summary head (label, verdict line, chip, chevron) and the folded body (bar,
   checks, history, honesty note, card foot). The card root — a <details> carrying the gate
   attributes — is never replaced, only its children, so the fold's state survives a restatement. */
const CHEVRON = '<svg class="smart-card-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
function barometerHtml(b: Barometer) {
  const segs = b.checks.map((c) => `<span class="baro-seg ${c.ok ? 'is-pass' : 'is-fail'}" title="${esc(`${c.rule}: ${c.ok ? 'passed' : 'not passed'}`)}"></span>`).join('');
  const checks = b.checks.map((c) => `<li><span class="baro-check-main"><b>${c.ok ? 'Passed' : 'Not passed'}</b><span>${esc(c.rule)}</span></span>${c.value ? `<span class="baro-check-value">${esc(c.value)}</span>` : ''}</li>`).join('');
  const hist = b.history.length > 1 ? `<div class="baro-hist"><div class="baro-dots" role="img" aria-label="The gate was on for ${b.historyOn} of the last ${b.historyKnown} published nights with a stated state.">${b.history.map((h) => `<span class="baro-dot ${h.on === true ? 'is-on' : h.on === false ? 'is-off' : 'is-unknown'}" title="${esc(`${longDate(h.d)}: ${h.on === null ? 'the archive states this night two ways' : h.on ? 'gate on' : 'gate off'}`)}"></span>`).join('')}</div><p class="asof">The last ${n0(b.history.length)} published nights, oldest first · gate on for ${n0(b.historyOn)} of ${n0(b.historyKnown)} with a stated state.</p></div>` : '';
  return `<summary class="smart-card-head"><span class="smart-card-label" id="baro-h">The market barometer</span>`
    + `<span class="smart-card-line">Gate ${b.on ? 'on' : 'off'} · ${n0(b.passed)} of ${n0(b.total)} checks passed · close of ${longDate(b.date)}</span>`
    + `<span class="chip" data-state="${b.on ? 'gate-on' : 'gate-off'}">${chipHtml(b.on)}</span>${CHEVRON}</summary>`
    + `<div class="smart-card-body"><div class="smart-card-inner"><div class="baro-body">`
    + `<div class="baro-bar" role="img" aria-label="Market gate ${b.on ? 'on' : 'off'}: ${b.passed} of ${b.total} checks passed at the close of ${longDate(b.date)}.">${segs}</div>`
    + `<ul class="baro-checks" role="list">${checks}</ul>${hist}`
    + `<p class="asof note">Breadth reaches Tripwire only as one of the gate's own checks — the share of stocks above their own 50-day average. No separate breadth series is published here, so this barometer is the gate's checks alone, composed. The gate is context for the engines, never their switch.</p></div>`
    + `<footer class="smart-card-foot"><span>Source: the Swing feed</span><span>Gate at the close of ${longDate(b.date)}${b.dataThrough ? ` · feed data through ${longDate(b.dataThrough)}` : ''}</span></footer>`
    + `</div></div>`;
}

function applyBarometer(el: HTMLElement, f: GateFeed) {
  const b = composeBarometer(f);
  if (!b) return;
  if (el instanceof HTMLDetailsElement) { el.innerHTML = barometerHtml(b); return; }
  /* The build found no published gate, so the card root is the static (toggle-less) variant. A live
     gate upgrades it to the real card: same attributes, the card's anatomy, the fold closed. */
  const card = document.createElement('details');
  for (const name of el.getAttributeNames()) card.setAttribute(name, el.getAttribute(name) ?? '');
  card.classList.remove('smart-card-static');
  card.dataset.gateDate = b.date;
  card.dataset.gateLive = 'live';
  card.innerHTML = barometerHtml(b);
  el.replaceWith(card);
}

function applyStatusGate(el: HTMLElement, f: GateFeed) {
  const g = f.gate;
  el.textContent = ` Its gate is ${g.on ? 'on' : 'off'} at the close of ${longDate(g.date)} — ${g.passed} of ${g.checks.length} checks passed.`;
}

const APPLY: Record<string, (el: HTMLElement, f: GateFeed) => void> = {
  statusline: applyStatusline,
  gatecard: applyGateCard,
  barometer: applyBarometer,
  statusgate: applyStatusGate,
};

async function init() {
  const regions = [...document.querySelectorAll<HTMLElement>('[data-gate-region]')].filter((el) => !el.dataset.gateLive);
  if (!regions.length) return;
  for (const el of regions) el.dataset.gateLive = 'asked';
  const buildDate = regions[0].dataset.gateDate || null;
  const build: GateFeed | null = buildDate
    ? { gate: { date: buildDate, on: false, passed: 0, checks: [] }, gate_history: [], data_through: null, generated: null }
    : null;
  let live: unknown = null;
  try {
    const r = await fetch('/api/gate', { headers: { accept: 'application/json' } });
    if (r.ok) live = await r.json();
  } catch { /* no live answer: the build's render stands */ }
  const picked = pickGateFeed(build, live);
  if (!picked || picked === build) return;
  for (const el of regions) {
    APPLY[el.dataset.gateRegion ?? '']?.(el, picked);
    el.dataset.gateDate = picked.gate.date;
    el.dataset.gateLive = 'live';
  }
}
init();
document.addEventListener('astro:page-load', init);
