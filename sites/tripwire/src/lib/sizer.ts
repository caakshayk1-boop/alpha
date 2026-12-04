/* The position sizer (Batch 3, item 18, 5 Dec 2026): the book's own sizing arithmetic, run on the reader's
 * numbers. It mirrors apps/tripwire/src/autobook.ts exactly — the ticket is split by the book-2 engine
 * weights (TICKET_WEIGHT), and the share count is floor(allocation / reference price), the auto-book's own
 * line — importing the constants from the auto-book itself so the calculator can never drift from the book
 * it describes. This is the paper book's arithmetic shown so the record can be checked; it sizes nothing
 * real and advises nothing. */
import { TICKET, TICKET_WEIGHT } from '../../../../apps/tripwire/src/autobook.ts';

export { TICKET, TICKET_WEIGHT };

export interface SizingInput { ticket: number; engine: string; ref: number; stop: number }
export interface Sizing {
  weight: number;
  allocation: number;
  shares: number;
  deployed: number;
  /** Allocation the whole-share count could not spend. */
  leftover: number;
  /** Ref minus stop; null when the stop is not below the reference price, a shape no book pick takes. */
  riskPerShare: number | null;
  plannedRisk: number | null;
  riskPctOfTicket: number | null;
  /** The auto-book's refusal: one share costs more than the allocation. */
  tooDear: boolean;
}

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const round2 = (v: number) => Math.round(v * 100) / 100;

export function sizePosition(input: SizingInput): Sizing | null {
  const { ticket, engine, ref, stop } = input;
  if (!fin(ticket) || ticket <= 0 || !fin(ref) || ref <= 0 || !fin(stop) || stop < 0) return null;
  const weight = TICKET_WEIGHT[engine] ?? 0.5;
  const allocation = round2(ticket * weight);
  const shares = Math.floor(allocation / ref);
  const deployed = round2(shares * ref);
  const riskPerShare = stop < ref ? round2(ref - stop) : null;
  const plannedRisk = riskPerShare != null && shares > 0 ? round2(shares * riskPerShare) : null;
  return {
    weight, allocation, shares, deployed,
    leftover: round2(allocation - deployed),
    riskPerShare,
    plannedRisk,
    riskPctOfTicket: plannedRisk != null ? round2((plannedRisk / ticket) * 100) : null,
    tooDear: shares < 1,
  };
}
