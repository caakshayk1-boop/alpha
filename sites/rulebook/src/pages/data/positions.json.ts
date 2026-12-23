/* Every paper position by share (23 Dec 2026): what the Worker's /api/position answers from, here and for Alpha and Radar. */
import { ledger } from '@rb/data.ts';
import { allPositions } from '../../lib/positions.ts';
export const GET = () => Response.json({ schema: 'paper-positions/1', book: 'Rulebook', asOf: ledger().as_of ?? null, bySym: Object.fromEntries(allPositions()) });
