/* The open book's result, computed once. Two figures describe the open book, and every page that prints either
   takes it from here: the result in R (summed from the stored net R of each open position, part-profit booked at
   first targets included) and the result in rupees (paperPnl's dated-ledger-mark total). A position counts toward
   the R total only when its rupee value is on file — the same gate the Book's rows use — so R and rupees always
   cover the same positions, and each total is published only when it covers every open position; until then the
   coverage counts are published instead. The Record's per-rule "unrealised only" line is a different measure
   (it leaves out positions with part-profit already booked) and is labelled as such where it appears.
   Pure: the page passes the ledger pieces in. */
export interface RupeeSummary { count: number; measured: number; value: number | null }
export interface OpenBookTotals {
  positions: number;
  /** Stored net R per open position, in the ledger view's order; null where the position has no value on file. */
  rValues: (number | null)[];
  measuredR: number;
  /** Sum of rValues, published only when every open position is measured; otherwise null (withheld). */
  netR: number | null;
  rupees: RupeeSummary;
}

export function openBookTotals(args: {
  outcomes: Record<string, { r?: unknown } | undefined>;
  lifecycles: readonly { pickId: string; owner: string; state: string }[];
  openRows: ReadonlyMap<string, { value: number | null }>;
  rupees: RupeeSummary;
}): OpenBookTotals {
  const book = args.lifecycles.filter((x) => x.owner === 'engine' && x.state === 'open');
  const rValues = book.map((x) => {
    const o = args.outcomes[x.pickId];
    return args.openRows.get(x.pickId)?.value != null && typeof o?.r === 'number' && Number.isFinite(o.r) ? o.r : null;
  });
  const measuredR = rValues.filter((v) => v != null).length;
  const netR = rValues.length > 0 && measuredR === rValues.length
    ? Math.round(rValues.reduce((a, v) => a + (v as number), 0) * 100) / 100
    : null;
  return { positions: rValues.length, rValues, measuredR, netR, rupees: args.rupees };
}
