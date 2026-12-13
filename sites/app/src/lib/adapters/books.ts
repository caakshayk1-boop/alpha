/* Prove: the two system paper books, side by side. They are never added together: Tripwire is sized per position and read in R,
   the Rulebook runs a fixed ₹1 crore paper account. Each keeps its own date, unit and scope note from its own site. */
import { rsSigned, rSigned, DASH } from '../fmt.ts';

type Leg = { n: number; value: number; alt?: string };
type Row = { name: string; open: Leg; booked: Leg; totalAlt?: string; win: string; winNote: string };
export type GlanceLike = { asOf: string; total: number; totalR?: number; share?: number; totalAlt: string; open: Leg; booked: Leg; win: { text: string; note: string }; rows: Row[]; scope: string; units: string; day?: { value: number; label: string } };
export type BookCard = {
  id: 'tripwire' | 'rulebook'; name: string; short: string; method: string; href: string; asOf: string; raw: number; headline: string; alt: string; unit: string;
  open: { n: number; value: string; alt: string | null }; booked: { n: number; value: string; alt: string | null };
  win: { text: string; note: string }; rows: { name: string; open: string; booked: string; win: string; winNote: string }[];
  day: { value: string; label: string } | null; scope: string; units: string;
};
const leg = (l: Leg) => ({ n: l.n, value: rsSigned(l.value), alt: l.alt ?? null });
function card(id: BookCard['id'], g: GlanceLike, meta: { name: string; method: string; href: string; unit: string }): BookCard {
  const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const short = id === 'tripwire' ? rSigned(g.totalR) : fin(g.share) ? `${g.share > 0 ? '+' : g.share < 0 ? '\u2212' : ''}${Math.abs(g.share).toFixed(2)}%` : DASH;
  return {
    id, ...meta, short, asOf: g.asOf, raw: g.total, headline: rsSigned(g.total), alt: g.totalAlt, open: leg(g.open), booked: leg(g.booked), win: g.win,
    rows: g.rows.map((r) => ({ name: r.name, open: `${r.open.n} · ${rsSigned(r.open.value)}`, booked: `${r.booked.n} · ${rsSigned(r.booked.value)}`, win: r.win, winNote: r.winNote })),
    day: g.day ? { value: rsSigned(g.day.value), label: g.day.label } : null, scope: g.scope, units: g.units,
  };
}
export function bookCards(tripwire: GlanceLike, rulebook: GlanceLike): BookCard[] {
  return [
    card('tripwire', tripwire, { name: 'Tripwire paper book', method: 'Three engines, each with a written stop and time exit', href: '/prove/books/tripwire/', unit: 'R on the money at risk, and ₹ from the book\'s sizing' }),
    card('rulebook', rulebook, { name: 'Rulebook paper book', method: 'Fixed screens on a ₹1,00,00,000 paper account', href: '/prove/books/rulebook/', unit: '₹ and % of the ₹1,00,00,000 paper account' }),
  ];
}
