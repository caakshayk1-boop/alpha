/** Alert batching + the memo (blueprint Phase 4: "Alpha workspace and memo export"; DESIGN.md
 *  §8.6 addendum): one edition's changes arrive as five kinds of item — score changes, big day
 *  moves, RSI state changes, entrants, exits — and a reader cannot scan five uncapped lists.
 *  This module batches them into one digestible summary: a count per kind, the items ranked by
 *  magnitude (the size of the change itself, the only ranking the data supports — never a
 *  predicted return), a printed cap, and the remainder COUNTED, never dropped silently: what
 *  the batch does not print, it still numbers, per kind, so the reader knows exactly how much
 *  stands below the cap and where.
 *
 *  Every item carries its §8.3 evidence record id and the evidence lines the record carries
 *  (source, data date, method, caveat) — the batch invents no figure and no wording of its own:
 *  an item's `detail` is the surface's own printed line for that change, and the memo below is
 *  assembled from those same strings. Pure and deterministic: the same items always batch the
 *  same way. The memo is a string built on the reader's device and downloaded there — no
 *  network, no storage, nothing leaves the browser. */

/** The five change kinds the Review counts, in the order the batch states them. */
export const CHANGE_KINDS = ['score', 'move', 'rsi', 'entrant', 'exit'] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];

export const CHANGE_KIND_LABEL: Record<ChangeKind, string> = {
  score: 'Score changes',
  move: 'Big day moves',
  rsi: 'RSI state changes',
  entrant: 'New to the screen',
  exit: 'Left the screen',
};

/** One change, as its surface already prints it. `magnitude` is the size of the change (points,
 *  percent, RSI points); entrants and exits carry none and rank below every measured change.
 *  `detail` is the surface's own printed line — figures included — so the batch and the memo
 *  can never print a figure the surface did not. */
export interface BatchChangeItem {
  kind: ChangeKind;
  sym: string;
  name: string;
  magnitude: number | null;
  /** The §8.3 evidence record id for this change (`chg-score-…` shape on the Review). */
  evidenceId: string;
  detail: string;
  /** The evidence lines the item's record carries, copied — never paraphrased. */
  evidence: { source: string; date?: string; method?: string; caveat?: string };
}

export interface ChangeBatch {
  /** The edition's data date (ISO), or null when the edition is undated. */
  asOf: string | null;
  total: number;
  /** Every kind is present, zero when the edition has none — a kind is never omitted. */
  counts: Record<ChangeKind, number>;
  /** The printed items: ranked, capped at `cap`. */
  items: BatchChangeItem[];
  cap: number;
  /** How many items stand below the cap — counted, and broken down per kind, never silent. */
  remainder: number;
  remainderByKind: Record<ChangeKind, number>;
}

const kindLabel = (k: ChangeKind, n: number) => {
  const label = CHANGE_KIND_LABEL[k].toLowerCase();
  return n === 1 && label.endsWith('s') ? label.slice(0, -1) : label;
};

const KIND_ORDER: Record<ChangeKind, number> = { score: 0, move: 1, rsi: 2, entrant: 3, exit: 4 };
const fin = (v: number | null): v is number => typeof v === 'number' && Number.isFinite(v);

/** Rank: magnitude first (largest change first), unmeasured kinds last; ties break by kind, then
 *  symbol — a total order, so the batch is stable across runs and devices. */
export function rankChanges(items: BatchChangeItem[]): BatchChangeItem[] {
  return [...items].sort((x, y) =>
    (fin(y.magnitude) ? Math.abs(y.magnitude) : -1) - (fin(x.magnitude) ? Math.abs(x.magnitude) : -1)
    || KIND_ORDER[x.kind] - KIND_ORDER[y.kind]
    || (x.sym < y.sym ? -1 : x.sym > y.sym ? 1 : 0));
}

const zeroCounts = (): Record<ChangeKind, number> => ({ score: 0, move: 0, rsi: 0, entrant: 0, exit: 0 });

/** Batch one edition's changes. `cap` is the printed cap (the Review's group cap by default);
 *  a cap below zero is treated as zero — print nothing, count everything.
 *  `totals` is for a surface whose feed publishes counts beyond the items it lists (the Review's
 *  feed counts every material score change but lists only the largest): when given, the counts
 *  are the feed's own, and the remainder is those counts minus what stands printed — the items
 *  the feed counted but did not list join the remainder, counted per kind, never vanished. */
export function batchChanges(items: BatchChangeItem[], opts: { asOf?: string | null; cap?: number; totals?: Record<ChangeKind, number> } = {}): ChangeBatch {
  const cap = Math.max(0, Math.floor(opts.cap ?? 10));
  const counts = zeroCounts();
  for (const it of items) counts[it.kind] += 1;
  if (opts.totals) for (const k of CHANGE_KINDS) counts[k] = Math.max(counts[k], Math.floor(opts.totals[k] ?? 0));
  const total = CHANGE_KINDS.reduce((n, k) => n + counts[k], 0);
  const ranked = rankChanges(items);
  const shown = ranked.slice(0, cap);
  const shownByKind = zeroCounts();
  for (const it of shown) shownByKind[it.kind] += 1;
  const remainderByKind = zeroCounts();
  for (const k of CHANGE_KINDS) remainderByKind[k] = counts[k] - shownByKind[k];
  return {
    asOf: opts.asOf ?? null,
    total,
    counts,
    items: shown,
    cap,
    remainder: total - shown.length,
    remainderByKind,
  };
}

/** The batch's one-line summary, in the family's words — the sentence the Review's batch panel
 *  prints and the memo's summary line reuses, so the two can never drift apart. */
export function batchSummaryText(batch: ChangeBatch): string {
  if (!batch.total) return 'Nothing crossed the stated floors in this edition.';
  const parts = CHANGE_KINDS.filter((k) => batch.counts[k] > 0)
    .map((k) => `${batch.counts[k]} ${kindLabel(k, batch.counts[k])}`);
  const head = `${batch.total} change${batch.total === 1 ? '' : 's'} in this edition: ${parts.join(' · ')}.`;
  if (!batch.remainder) return `${head} All of them stand below.`;
  const rem = CHANGE_KINDS.filter((k) => batch.remainderByKind[k] > 0)
    .map((k) => `${batch.remainderByKind[k]} ${kindLabel(k, batch.remainderByKind[k])}`);
  return `${head} The ${batch.items.length} largest stand below; ${batch.remainder} more are counted, not listed: ${rem.join(' · ')}.`;
}

/** The Markdown memo for one batch (Phase 4's memo export): the edition date, the batch
 *  summary, and every PRINTED item with its figures and its evidence lines — source, data date,
 *  and the method/caveat exactly as the item's record carries them. The remainder is stated as
 *  counts, as the batch states it; an item the batch did not print is not smuggled into the
 *  memo. Built from the batch alone, in the browser, for a client-side download. */
export function memoFromBatch(batch: ChangeBatch, opts: { editionLabel: string; sinceLabel: string }): string {
  const lines: string[] = [
    `# Change memo — ${opts.editionLabel}`,
    '',
    `Comparison: against ${opts.sinceLabel}.`,
    '',
    batchSummaryText(batch),
    '',
  ];
  if (batch.items.length) {
    lines.push('## The changes, largest first', '');
    for (const it of batch.items) {
      lines.push(`- **${it.sym}** (${it.name}) — ${CHANGE_KIND_LABEL[it.kind]}: ${it.detail}`);
      const ev = [`Evidence: ${it.evidenceId} · Source: ${it.evidence.source}`];
      if (it.evidence.date) ev.push(`Data date: ${it.evidence.date}`);
      if (it.evidence.method) ev.push(`Method: ${it.evidence.method}`);
      if (it.evidence.caveat) ev.push(`Caveat: ${it.evidence.caveat}`);
      lines.push(`  ${ev.join(' · ')}`);
    }
    lines.push('');
  }
  if (batch.remainder) {
    const rem = CHANGE_KINDS.filter((k) => batch.remainderByKind[k] > 0)
      .map((k) => `${batch.remainderByKind[k]} ${kindLabel(k, batch.remainderByKind[k])}`);
    lines.push(`Below the printed cap, counted not listed: ${rem.join(' · ')}.`, '');
  }
  lines.push('Generated on this device from the edition’s published figures. Nothing was sent anywhere.');
  return lines.join('\n');
}
