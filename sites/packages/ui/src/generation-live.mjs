/** The generation check, run in the visitor's browser on every site (the family's freshness rule, DESIGN.md:
 *  a surface either shows live data, or shows its date and knows how old it is). Two duties, both conservative:
 *
 *  1. Re-judge every freshness pill by the SESSION calendar (Asia/Kolkata — the calendar the figures' dates live on). A pill's state is computed at build time from
 *     the date the figure carries (freshness.mjs); a page served days after its build — a stalled deploy, a
 *     cached copy — would otherwise go on saying "Fresh" forever. The rule is calendar-based, so it is applied
 *     again at view time. Time only moves forward: a re-judgement can hold or downgrade a verdict, never
 *     upgrade one past what the build printed, and a pill the page itself updates in-session (data-fresh
 *     "live") is never touched.
 *
 *  2. For every region marked data-gen, compare the generation the page was built from (data-gen-date)
 *     against the newest published one, read from the probe the region names (data-gen-url; the date sits at
 *     data-gen-path in a JSON payload, or in the first dated field of a file head when data-gen-keys is set —
 *     a Range read, never the whole file). A newer published generation does NOT restate the region's figures
 *     (the page does not carry them; the gate's runtime feed is the one surface that restates, because its
 *     Worker route serves the figures themselves). Instead the region enters its designed superseded state:
 *     its pill flips to the degraded presentation and its data-gen-note states both generations in their own
 *     dates. An equal, older, unreadable or failed probe leaves the built page standing exactly as built.
 *
 *  Idempotent and navigation-safe: sites call it on load and again on astro:page-load; regions already
 *  checked are skipped, and pill re-judgement recomputes the same verdicts. */
import { freshnessOf, statusWord } from './freshness.mjs';
import { pickGeneration, extractGeneration, extractGenerationFromText, supersededNote, isoDay } from './generation.mjs';

const LABELS = { live: 'Live', fresh: 'Fresh', stale: 'Stale', degraded: 'Degraded' };

/** Replace a pill's leading label word(s), preserving any ' · basis · source' tail the build rendered. */
function setPillLabel(pill, label) {
  for (const node of pill.childNodes) {
    if (node.nodeType !== 3 || !node.textContent?.trim()) continue;
    const text = node.textContent;
    const cut = text.indexOf(' · ');
    node.textContent = cut === -1 ? label : label + text.slice(cut);
    return;
  }
}

/** Severity ladder shared by both pill vocabularies. A re-judgement may only move a pill DOWN it: the build's
 *  verdict was the truth at build time and time only ages a figure — and a stricter page script (Rulebook's
 *  session verdict) may already have downgraded a pill this pass must not undo. */
const SEVERITY = { live: 0, fresh: 1, stale: 2, degraded: 3, unknown: 3 };

export function rejudgePills(root = document, now = new Date()) {
  for (const pill of root.querySelectorAll('.pill[data-asof]')) {
    if (pill.dataset.fresh === 'live') continue;                    // the page updates this figure itself
    const iso = isoDay(pill.dataset.asof);
    if (!iso) continue;
    const held = SEVERITY[pill.dataset.fresh] ?? 0;
    if (pill.closest('.site-status-line')) {
      const s = statusWord(iso, { now });
      if (s.state === 'unknown' || (SEVERITY[s.state] ?? 0) < held) continue;
      pill.dataset.fresh = s.state;
      setPillLabel(pill, s.word);
    } else {
      const f = freshnessOf(iso, { now });
      if ((SEVERITY[f.state] ?? 0) < held) continue;
      pill.dataset.fresh = f.state;
      setPillLabel(pill, LABELS[f.state] ?? f.label);
    }
  }
}

function supersede(region, liveIso) {
  region.dataset.genState = 'superseded';
  const pill = region.querySelector('.pill');
  if (pill) {
    pill.dataset.fresh = 'degraded';
    setPillLabel(pill, pill.closest('.site-status-line') ? 'Held' : 'Degraded');
  }
  const note = region.querySelector('[data-gen-note]');
  if (note) {
    const text = supersededNote(region.dataset.genNoun ?? '', region.dataset.genDate, liveIso);
    if (text) { note.textContent = text; note.hidden = false; }
  }
}

export async function checkRegion(region, fetchFn = fetch) {
  const build = isoDay(region.dataset.genDate);
  const url = region.dataset.genUrl;
  if (!build || !url || region.dataset.genChecked) return;
  region.dataset.genChecked = '1';
  try {
    const keys = region.dataset.genKeys?.split(',').map((k) => k.trim()).filter(Boolean);
    const r = await fetchFn(url, {
      signal: AbortSignal.timeout(8000),
      headers: keys ? { accept: 'text/plain', range: 'bytes=0-2047' } : { accept: 'application/json' },
    });
    if (!r?.ok) return;
    const live = keys
      ? extractGenerationFromText(await r.text(), keys)?.date ?? null
      : extractGeneration(await r.json(), region.dataset.genPath ?? 'date');
    const pick = pickGeneration(build, live);
    if (pick === 'live') supersede(region, live);
    else if (pick === 'build') region.dataset.genState = 'current';
  } catch { /* a failed probe leaves the built page standing, exactly as built */ }
}

export function initGenerationLive(root = document) {
  rejudgePills(root);
  for (const region of root.querySelectorAll('[data-gen]')) void checkRegion(region);
}
