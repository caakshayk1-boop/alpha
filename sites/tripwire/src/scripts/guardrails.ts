/* The Guardrail Board's judgement (blueprint Phase 2): reads the visitor's own limits from this
 * device and the book facts printed into the page by the build, runs lib/guardrails.ts's
 * deterministic evaluation, and paints each card's state — within, near, tripped, not set, or
 * honestly unmeasurable. Acknowledgements and cool-offs are the visitor's own records, kept on
 * this device under their own key and claimed only on a verified save. Nothing leaves the
 * device; no figure is computed here that the page did not print. */
import {
  SETTINGS_KEY, BREACH_KEY, parseSettings, parseBreaches, evaluateGuardrails, boardVerdict, stackCounts,
  hasAnySetting, breachFor, type BookFacts, type BreachMap, type RuleId, type RuleResult,
} from '../lib/guardrails.ts';
import { saveVerified, STORAGE_UNAVAILABLE_MESSAGE } from '@askakshay/ui/storage';

const inr = (v: number) => `₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const signedInr = (v: number) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${inr(v)}`;
const longDate = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'a day not on file');
const clockIst = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const stampIst = (iso: string) => `${clockIst.format(new Date(iso))} IST`;

const STATE_WORD: Record<RuleResult['state'], string> = {
  within: 'Within your limit', near: 'Near your limit', tripped: 'Tripped', unset: 'Not set', unmeasurable: 'Cannot be checked',
};
const RULE_NAME: Record<RuleId, string> = {
  risk: 'Risk in one position', positions: 'Positions open at once', daystop: 'One day’s loss stop', weekstop: 'One week’s loss stop',
};

const bound = new WeakSet<HTMLElement>();

function init() {
  const factsEl = document.querySelector<HTMLScriptElement>('#guardrail-facts');
  const status = document.querySelector<HTMLElement>('[data-gr-status]');
  if (!factsEl || !status || bound.has(status)) return;
  bound.add(status);
  let facts: BookFacts;
  try { facts = JSON.parse(factsEl.textContent ?? '{}') as BookFacts; } catch { return; }

  const read = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
  const settings = parseSettings(read(SETTINGS_KEY));
  let breaches = parseBreaches(read(BREACH_KEY));
  const results = evaluateGuardrails(settings, facts);
  const byRule = new Map(results.map((x) => [x.rule, x]));

  /* The verdict strip. */
  const verdict = boardVerdict(results);
  const setCount = results.filter((x) => x.state !== 'unset').length;
  const verdictEl = status.querySelector<HTMLElement>('[data-gr-verdict]');
  const lineEl = status.querySelector<HTMLElement>('[data-gr-verdict-line]');
  const names = (states: RuleResult['state'][]) => results.filter((x) => states.includes(x.state)).map((x) => RULE_NAME[x.rule]);
  if (verdictEl && lineEl) {
    if (verdict === 'unset') {
      status.dataset.state = 'success-empty';
      verdictEl.textContent = 'No limits set yet';
      lineEl.innerHTML = 'Set your own limits and this board checks them against the published paper book at every close. Nothing is sent anywhere; they stay on this device. <a href="/guardrails/start/">Set your limits</a> · <a href="/guardrails/review/">This month’s review</a>';
    } else {
      status.dataset.state = 'success-data';
      const unsetNote = setCount < results.length ? ` ${results.length - setCount} of your limits are not set.` : '';
      if (verdict === 'tripped') {
        verdictEl.textContent = 'A limit has tripped';
        lineEl.textContent = `${names(['tripped']).join(' · ')} — at the close of ${longDate(facts.asOf)}. Each tripped card below names when it began and what you can do next.${unsetNote}`;
      } else if (verdict === 'near') {
        verdictEl.textContent = 'A limit is close to its line';
        lineEl.textContent = `${names(['near']).join(' · ')} — at the close of ${longDate(facts.asOf)}. Nothing has tripped; the headroom is on each card.${unsetNote}`;
      } else {
        verdictEl.textContent = 'Every set limit is holding';
        lineEl.textContent = `At the close of ${longDate(facts.asOf)}, the book stands inside each limit you have set. The headroom is on each card.${unsetNote}`;
      }
    }
  }

  /* The settings summary under the board. */
  const summary = document.querySelector<HTMLElement>('[data-gr-settings-line]');
  if (summary && hasAnySetting(settings)) {
    const parts: string[] = [];
    if (settings.capital != null) parts.push(`capital ${inr(settings.capital)}`);
    if (settings.riskPct != null) parts.push(`risk in one position ${settings.riskPct}%`);
    if (settings.maxOpen != null) parts.push(`at most ${settings.maxOpen} open`);
    if (settings.dayStop) parts.push(`a day may lose ${settings.dayStop.mode === 'inr' ? inr(settings.dayStop.value) : `${settings.dayStop.value}%`}`);
    if (settings.weekStop) parts.push(`a week may lose ${settings.weekStop.mode === 'inr' ? inr(settings.weekStop.value) : `${settings.weekStop.value}%`}`);
    if (settings.engines.length) parts.push(`you follow ${settings.engines.join(', ')}`);
    summary.textContent = `Set on this device: ${parts.join(' · ')}${settings.updatedAt ? ` · last changed ${longDate(settings.updatedAt)}` : ''}.`;
  }

  const saveBreaches = (): boolean => saveVerified(BREACH_KEY, JSON.stringify(breaches));

  /* The header stack (DESIGN.md §8.5): the board's counts over the same evaluation and the
     same breach records the cards use — repainted whenever an acknowledgement or a cool-off
     moves them, so the stack and the cards cannot disagree. Counts only: no book figure is
     restated here, and nothing leaves the device. */
  const stack = document.querySelector<HTMLElement>('[data-stack-summary]');
  const paintStack = () => {
    if (!stack) return;
    const c = stackCounts(results, breaches, facts.asOf);
    const layer = (id: string) => stack.querySelector<HTMLElement>(`[data-stack-layer="${id}"]`);
    const setFig = (id: string, value: string, word: string) => {
      const el = layer(id); if (!el) return;
      const v = el.querySelector<HTMLElement>('[data-stack-value]');
      const w = el.querySelector<HTMLElement>('[data-stack-word]');
      if (v) v.textContent = value;
      if (w) w.textContent = word;
    };
    setFig('set', String(c.set), `of ${c.total}`);
    setFig('breaches', String(c.openBreaches), c.openBreaches > 0 ? 'not yet acknowledged' : c.acknowledged > 0 ? 'every trip acknowledged' : 'none tripped');
    setFig('cooling', String(c.cooling), c.cooling > 0 ? 'a pause you set for yourself' : 'none running');
    const total = stack.querySelector<HTMLElement>('[data-stack-total]');
    if (total) {
      total.textContent = verdict === 'unset'
        ? 'No limits are set on this device yet — set them and this stack keeps the count at every close.'
        : `At the close of ${longDate(facts.asOf)}: ${c.set} of ${c.total} limits set · ${c.openBreaches} open ${c.openBreaches === 1 ? 'breach' : 'breaches'} · ${c.cooling} cool-off${c.cooling === 1 ? '' : 's'} running.`;
    }
  };

  for (const card of document.querySelectorAll<HTMLElement>('[data-gr-card]')) {
    const rule = card.dataset.grCard as RuleId;
    const res = byRule.get(rule);
    if (!res) continue;
    const chip = card.querySelector<HTMLElement>('[data-gr-state]');
    const word = card.querySelector<HTMLElement>('[data-gr-state-word]');
    if (chip) chip.dataset.state = res.state;
    if (word) word.textContent = STATE_WORD[res.state];
    const limitEl = card.querySelector<HTMLElement>('[data-gr-limit]');
    const headEl = card.querySelector<HTMLElement>('[data-gr-head]');
    const setText = (el: HTMLElement | null, html: string) => { if (el) el.innerHTML = html; };

    if (res.state === 'unset') {
      setText(limitEl, `Your limit: not set — <a href="/guardrails/start/">set it</a>. ${res.reason && res.reason !== 'No limit set' ? res.reason + '.' : ''}`);
      setText(headEl, '');
    } else if (res.state === 'unmeasurable') {
      setText(limitEl, res.limitInr != null ? `Your limit: ${rule === 'positions' ? String(res.limitInr) : inr(res.limitInr)}` : 'Your limit is set');
      setText(headEl, res.reason ?? '');
    } else if (rule === 'positions') {
      setText(limitEl, `Your limit: <b>${res.limitInr}</b> open at once · the book holds <b>${res.measure}</b>`);
      setText(headEl, res.state === 'tripped' ? `<b>${Math.abs(res.headroom!)} over</b> your limit` : `Headroom: room for <b>${res.headroom}</b> more`);
    } else {
      const limitWord = rule === 'risk' ? 'in one position' : rule === 'daystop' ? 'a day may lose' : 'a week may lose';
      setText(limitEl, `Your limit: <b>${inr(res.limitInr!)}</b> ${limitWord} · measured <b>${rule === 'risk' ? inr(res.measure!) : signedInr(-(res.measure ?? 0))}</b>`);
      if (res.state === 'tripped') setText(headEl, `<b>${inr(Math.abs(res.headroom!))} past</b> your limit`);
      else if (res.measure === 0) setText(headEl, `Headroom: the full <b>${inr(res.limitInr!)}</b> stands — no loss in this window`);
      else setText(headEl, `Headroom: <b>${inr(res.headroom!)}</b> of room before the line`);
    }

    /* The breach panel: what tripped, since when, and the visitor's own next actions. */
    const panel = card.querySelector<HTMLElement>('[data-gr-breach]');
    if (!panel) continue;
    if (res.state !== 'tripped') { panel.hidden = true; continue; }
    panel.hidden = false;
    const breachLine = panel.querySelector<HTMLElement>('[data-gr-breach-line]');
    const since = res.trippedOn ? ` It began on ${longDate(res.trippedOn)}.` : ' The day it began is not on file.';
    if (breachLine) {
      breachLine.textContent = rule === 'risk'
        ? `${facts.largestRisk?.sym ?? 'A position'} carries ${inr(res.measure!)} of risk against your ${inr(res.limitInr!)} line.${since}`
        : rule === 'positions'
          ? `The book holds ${res.measure} open positions against your limit of ${res.limitInr}.${since}`
          : `The loss reached ${inr(res.measure!)} against your stop of ${inr(res.limitInr!)}.${since} The closes that make it up are listed here and stand in the Record.`;
    }
    const ackLine = panel.querySelector<HTMLElement>('[data-gr-ack-line]');
    const ackBtn = panel.querySelector<HTMLButtonElement>('[data-gr-ack]');
    const coolBtn = panel.querySelector<HTMLButtonElement>('[data-gr-cooloff]');
    /* The record keys to the trip's own date; when that date is not on file, it keys to this
       close — the first close at which the trip stands — and the card says the date is not on file. */
    const tripKey = res.trippedOn ?? facts.asOf;
    const paintAck = () => {
      const rec = breachFor(breaches, rule, tripKey);
      const now = Date.now();
      const cooling = rec?.cooloffUntil != null && new Date(rec.cooloffUntil).getTime() > now;
      if (ackLine) {
        const bits: string[] = [];
        if (rec?.acknowledgedAt) bits.push(`Acknowledged by you on ${longDate(rec.acknowledgedAt.slice(0, 10))}.`);
        if (rec?.cooloffUntil) bits.push(cooling
          ? `Cool-off running — it ends ${stampIst(rec.cooloffUntil)}. A pause you set for yourself: this card stays in cool-off until then, whatever the book does.`
          : `Your cool-off ended ${stampIst(rec.cooloffUntil)}.`);
        ackLine.innerHTML = bits.length ? bits.join(' ') : '';
        ackLine.classList.toggle('gr-cool', cooling);
      }
      if (ackBtn) { ackBtn.disabled = !!rec?.acknowledgedAt; ackBtn.textContent = rec?.acknowledgedAt ? 'Acknowledged' : 'Acknowledge'; }
      if (coolBtn) { coolBtn.disabled = cooling; coolBtn.textContent = cooling ? 'Cool-off running' : 'Start a 24-hour cool-off'; }
      paintStack();
    };
    ackBtn?.addEventListener('click', () => {
      const prev = breachFor(breaches, rule, tripKey);
      breaches = { ...breaches, [rule]: { trippedOn: tripKey, acknowledgedAt: new Date().toISOString(), cooloffUntil: prev?.cooloffUntil ?? null } };
      if (!saveBreaches() && ackLine) ackLine.textContent = STORAGE_UNAVAILABLE_MESSAGE;
      paintAck();
    });
    coolBtn?.addEventListener('click', () => {
      const prev = breachFor(breaches, rule, tripKey);
      breaches = { ...breaches, [rule]: { trippedOn: tripKey, acknowledgedAt: prev?.acknowledgedAt ?? null, cooloffUntil: new Date(Date.now() + 24 * 3600 * 1000).toISOString() } };
      if (!saveBreaches() && ackLine) ackLine.textContent = STORAGE_UNAVAILABLE_MESSAGE;
      paintAck();
    });
    paintAck();
  }
  paintStack();
}
init();
document.addEventListener('astro:page-load', init);
