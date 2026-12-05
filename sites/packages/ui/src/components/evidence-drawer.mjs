/** The Evidence Drawer's behaviour (blueprint §7 W-03 + §13 checklist + §6 pattern 1): a metric's
 *  evidence opens beside the page, never instead of it — the card stays in place, the drawer carries
 *  the claim's chain (observed → comparison → method → source → date → coverage → caveat), and
 *  closing hands the reader back to the exact control they came from.
 *
 *  The checklist, as implemented:
 *  - the drawer is a complementary region (an <aside>), not a modal dialog — the page behind stays
 *    live, focus is never trapped, and no layout behind it moves (the drawer is a fixed overlay);
 *  - aria-labelledby points at the drawer title, which names the claim;
 *  - focus moves to the title when a reader opens the drawer; a drawer restored from a shared or
 *    refreshed link opens without stealing focus — the reader chose the page, not the drawer;
 *  - Escape closes, from anywhere in the document;
 *  - closing returns focus to the invoking element, when it is still on the page;
 *  - the URL stores the evidence id (?evidence=<id>) so refresh and share restore the same drawer;
 *  - on mobile the drawer is a full-height sheet with a visible Close control (evidence-drawer.css).
 *
 *  Content is rendered only from the records the page itself supplied (data-evidence-records) —
 *  strings the surface already publishes. Nothing is fetched, derived or restated here. */
import { EVIDENCE_ROWS, evidenceById, evidenceIdFromUrl, evidenceRecords, urlWithEvidence } from '../evidence.mjs';

const states = new WeakMap();
let delegationBound = false;

function recordsOf(root) {
  try { return evidenceRecords(JSON.parse(root.dataset.evidenceRecords ?? '[]')); }
  catch { return []; }
}

function stateOf(root) {
  let s = states.get(root);
  if (!s) {
    s = {
      records: recordsOf(root),
      current: null,
      trigger: null,
      title: root.querySelector('[data-evidence-title]'),
      rows: root.querySelector('[data-evidence-rows]'),
      source: root.querySelector('[data-evidence-source]'),
      date: root.querySelector('[data-evidence-date]'),
    };
    states.set(root, s);
  }
  return s;
}

function fill(root, rec) {
  const s = stateOf(root);
  s.title.textContent = rec.claim;
  const frag = document.createDocumentFragment();
  for (const [key, label] of EVIDENCE_ROWS) {
    if (!rec[key]) continue;
    const dt = document.createElement('dt'); dt.textContent = label;
    const dd = document.createElement('dd'); dd.textContent = rec[key];
    frag.append(dt, dd);
  }
  s.rows.replaceChildren(frag);
  s.source.replaceChildren();
  s.source.append('Source: ');
  if (rec.sourceHref) {
    const a = document.createElement('a');
    a.href = rec.sourceHref; a.textContent = rec.source;
    s.source.append(a);
  } else s.source.append(rec.source);
  if (rec.date) { s.date.hidden = false; s.date.textContent = `Data date: ${rec.date}`; }
  else s.date.hidden = true;
}

function setExpanded(root, id, on) {
  for (const btn of document.querySelectorAll(`[data-evidence-open="${CSS.escape(id)}"]`))
    btn.setAttribute('aria-expanded', String(on));
}

export function openEvidence(root, id, { focus = true, trigger = null } = {}) {
  const s = stateOf(root);
  const rec = evidenceById(s.records, id);
  if (!rec) return false;
  if (s.current && s.current !== id) setExpanded(root, s.current, false);
  fill(root, rec);
  s.current = id;
  s.trigger = trigger;
  root.hidden = false;
  /* The entrance is DESIGN.md meaning 3 (the user moved): a fade + short rise over --d-panel,
     transform + opacity only, still under reduced motion (evidence-drawer.css). */
  root.classList.remove('is-open');
  void root.offsetWidth;
  root.classList.add('is-open');
  setExpanded(root, id, true);
  history.replaceState(history.state, '', urlWithEvidence(location.href, id));
  if (focus) s.title.focus({ preventScroll: true });
  return true;
}

/** Register records that only exist at runtime — an island's personal layer (the Change Inbox's
 *  followed-names changes, computed in the browser from the visitor's own list) builds its records
 *  from the same strings its rows print, then hands them to the page's one drawer here. Records are
 *  validated by the same normaliser as page-supplied ones; an id the drawer already holds is kept
 *  (first record wins, as in evidenceRecords) and never overwritten. Returns how many were added. */
export function registerEvidenceRecords(root, rawRecords) {
  const s = stateOf(root);
  const have = new Set(s.records.map((r) => r.id));
  let added = 0;
  for (const rec of evidenceRecords(rawRecords)) {
    if (have.has(rec.id)) continue;
    have.add(rec.id); s.records.push(rec); added++;
  }
  return added;
}

export function closeEvidence(root, { focus = true } = {}) {
  const s = stateOf(root);
  if (!s.current) return;
  setExpanded(root, s.current, false);
  const trigger = s.trigger;
  s.current = null; s.trigger = null;
  root.hidden = true;
  root.classList.remove('is-open');
  history.replaceState(history.state, '', urlWithEvidence(location.href, null));
  if (focus && trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
}

function bindDelegation() {
  if (delegationBound) return;
  delegationBound = true;
  document.addEventListener('click', (e) => {
    const opener = e.target?.closest?.('[data-evidence-open]');
    if (opener) {
      const id = opener.getAttribute('data-evidence-open');
      for (const root of document.querySelectorAll('[data-evidence-root]'))
        if (evidenceById(stateOf(root).records, id)) { openEvidence(root, id, { trigger: opener }); return; }
      return;
    }
    const closer = e.target?.closest?.('[data-evidence-close]');
    if (closer) {
      const root = closer.closest('[data-evidence-root]');
      if (root) closeEvidence(root);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    for (const root of document.querySelectorAll('[data-evidence-root]'))
      if (!root.hidden) closeEvidence(root);
  });
  document.addEventListener('astro:page-load', () => initEvidenceDrawers());
}

export function initEvidenceDrawers(scope = document) {
  bindDelegation();
  for (const root of scope.querySelectorAll('[data-evidence-root]:not([data-evidence-ready])')) {
    root.dataset.evidenceReady = '';
    /* A shared or refreshed link names its evidence: restore that drawer, without stealing focus. */
    const id = evidenceIdFromUrl(location.href);
    if (id) openEvidence(root, id, { focus: false });
  }
}
