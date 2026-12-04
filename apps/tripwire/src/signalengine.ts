/** Versioned entry-only confirmation layer. Existing factor scoring, stored picks and all exits stay separate. */
import { agree, modelOutputs, agreementSettings, type Agreement, type AgreementSettings, type SignalEngine } from './agreement.ts';
import { buildCtx, evaluate, eligible, engineDef, pctMap, QLT_FLOOR_LABEL, type Q, type Pick, type Run, type FunnelName } from './quant.ts';
import { rulesFor } from './rules.ts';
import { COOLDOWN_SESSIONS, type EntryBlocks } from './entryfilter.ts';

export interface Candidate { sym: string; name: string; status: 'passed' | 'failed' | 'watch'; reason: string; agreement: Agreement; filters: string[]; score: number | null; pick?: Pick; /** set when this name is one of the counted wide-stop skips: its other tests passed and only the stop was too wide */ wideStop?: boolean }
/** Item 0r Fix 3 (December 2026): Momentum and Quality no longer take a fixed top five. A name becomes a pick only
 *  at a score of 90 or more — the score of record, the rounded figure the ledger stores — and at most eight are
 *  taken. Short-Term is untouched: it keeps its own top-five cut. */
export const SCORE_THRESHOLD = 90;
export const PICK_CAP = 8;
export interface SignalRun extends Run { candidates: Candidate[]; minimum: number }
export function runSignalEngines(rows: readonly Q[], asOf: string, expectedDay: string, settings?: AgreementSettings, held: ReadonlySet<string> = new Set(), blocks?: EntryBlocks) {
  const config = agreementSettings(settings); const ctx = buildCtx(rows, rulesFor(asOf)); const ranks = pctMap(ctx.elig, (r) => r.r1w);
  const selected = new Set<string>(); // Existing engines keep priority; one new entry per symbol across the batch.
  const runs: SignalRun[] = (['MOM', 'QLT', 'ST'] as SignalEngine[]).map((id) => {
    const def = engineDef(id); let wide = 0, cool = 0, cap = 0, floor = 0;
    const candidates: Candidate[] = rows.map((r) => {
      const a = agree(modelOutputs(id, r, asOf, expectedDay), config[id], expectedDay);
      const base = id === 'ST' ? null : evaluate(id, r, ctx);
      const score = base ? base.score : ranks.get(r.sym) ?? null;
      const stopPct = def.atrMult * (r.atr_pct ?? NaN);
      const filters = base ? base.criteria.filter((c) => c.pass !== true).map((c) => `${c.label}: ${c.value}`) : eligible(r, ctx.rules) ? [] : ['Liquidity, size, price or ATR requirement failed'];
      const wideStop = (!(stopPct > 0) || stopPct > def.maxStopPct) && !filters.length && a.pass;
      if (!(stopPct > 0) || stopPct > def.maxStopPct) { if (!filters.length && a.pass) wide++; filters.push(`Stop must be within ${def.maxStopPct}% (measured ${Number.isFinite(stopPct) ? stopPct.toFixed(1) : 'unavailable'}%)`); }
      if (score == null) filters.push('Ranking inputs are missing');
      // Item 0r Fix 2: count the Quality candidates the trend floor ALONE turned away — every other criterion passed,
      // the agreement layer passed, the name is not already held. Diagnostic only; the refusal itself is in `filters`.
      if (id === 'QLT' && base && a.pass && !held.has(r.sym) && filters.length === 1 && filters[0].startsWith(QLT_FLOOR_LABEL)) floor++;
      let status: Candidate['status'] = filters.length ? 'failed' : held.has(r.sym) || !a.pass ? 'watch' : 'passed';
      let reason = filters.length ? filters.join('; ') : held.has(r.sym) ? 'Already open or awaiting entry. No duplicate entry signal.' : a.reason;
      let pick: Pick | undefined = status === 'passed' ? { engine: id, sym: r.sym, name: r.name, sector: r.sector, asOf, ref: r.price!, stop: Math.round(r.price! * (1 - stopPct / 100) * 100) / 100, stopPct, horizon: def.horizon, score: Math.round(score!), rank: 0, agreement: a, why: [...new Set([...(base ? base.criteria.filter((c) => c.pass === true && c.label !== 'Liquid, priced, not a micro cap').map((c) => `${c.label}: ${c.value}`) : []), ...a.models.filter((m) => m.vote).map((m) => `${m.name}: ${m.rationale}`)])] } : undefined;
      // Item 0r Fix 1: the ledger's own history can refuse an otherwise-passing candidate — a stop-out cooldown (every
      // engine) or the per-symbol entry cap (this engine). Counted like skippedWideStop: only when nothing else refused it.
      if (pick && blocks) {
        const cd = blocks.cooldown.get(r.sym);
        if (cd) { status = 'watch'; reason = `Entry cooldown: stopped out on ${cd.exitDay}; no engine may re-enter it for ${COOLDOWN_SESSIONS} sessions.`; pick = undefined; cool++; }
        else if (blocks.capped.get(id)?.has(r.sym)) { status = 'watch'; reason = `Per-symbol cap: already entered twice in ${id} in the last 30 days; a third entry is refused.`; pick = undefined; cap++; }
      }
      // Item 0r Fix 3: under the threshold the name is shown for what it is — a watch, not a pick.
      if (pick && id !== 'ST' && pick.score < SCORE_THRESHOLD) { status = 'watch'; reason = `Score ${pick.score} of 100 — below the ${SCORE_THRESHOLD} threshold this engine has required since the December 2026 fix; recorded as a watch, not a pick.`; pick = undefined; }
      return { sym: r.sym, name: r.name, status, reason, agreement: a, filters, score, pick, ...(wideStop ? { wideStop } : {}) };
    });
    // Fix 3's funnel figure: how many names both passed and cleared the threshold today, before the cap, the sector
    // limit and the one-entry-per-company rule trim the list. Absent for Short-Term, which has no threshold.
    const qualifying = id === 'ST' ? undefined : candidates.filter((c) => c.pick).length;
    const top = id === 'ST' ? def.top : PICK_CAP;
    const picks: Pick[] = []; const sectors = new Map<string, number>();
    for (const c of candidates.filter((c) => c.pick).sort((a, b) => b.score! - a.score! || a.sym.localeCompare(b.sym))) {
      const p = c.pick!, sector = p.sector ?? 'unknown';
      if (selected.has(p.sym)) { c.status = 'watch'; c.reason = 'Selected by another engine in this batch. One entry per company.'; delete c.pick; continue; }
      if (picks.length >= top || (sectors.get(sector) ?? 0) >= def.perSector) { c.status = 'watch'; c.reason = 'Models and filters pass; outside the ranked shortlist or sector limit.'; continue; }
      sectors.set(sector, (sectors.get(sector) ?? 0) + 1); selected.add(p.sym); p.rank = picks.length + 1; picks.push(p);
    }
    /* The per-symbol funnel record: the wide-stop names the count used to swallow, and every name that passed the tests and the
       agreement but was not picked, with the reason the selection itself gave. Written forward only, from this run on. */
    const funnelNames: FunnelName[] = [];
    const pickedSyms = new Set(picks.map((p) => p.sym));
    for (const c of candidates) {
      if (c.wideStop) funnelNames.push({ sym: c.sym, name: c.name, kind: 'wide-stop', detail: c.filters.find((f) => f.startsWith('Stop must be within')) ?? 'The stop fell outside this rule’s limit.' });
      else if (!c.filters.length && c.agreement.pass && !pickedSyms.has(c.sym)) funnelNames.push({ sym: c.sym, name: c.name, kind: 'not-picked', detail: c.reason });
    }
    return { id, rules: ctx.rules, minimum: config[id], candidates, picks, funnel: { universe: rows.length, eligible: ctx.elig.length, passed: candidates.filter((c) => !c.filters.length && c.agreement.pass).length, skippedWideStop: wide, picked: picks.length, ...(id === 'QLT' ? { skippedTrendFloor: floor } : {}), ...(qualifying !== undefined ? { qualifying } : {}), ...(blocks ? { skippedCooldown: cool, skippedCap: cap } : {}) }, funnelNames };
  });
  return { runs, ctx, picks: runs.flatMap((r) => r.picks) };
}
