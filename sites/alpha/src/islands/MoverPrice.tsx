import ScreenPrice from './ScreenPrice.tsx';
import { useLiveQuote } from './useLiveQuote.ts';

/** A mover row's price, on the family's rule: the server renders the published screen price with its date
    and basis; when the Worker's delayed quote for this session arrives it takes the cell, labelled delayed
    with its own stamp — never "live", and never back-filled from an older session. When no quote comes,
    the dated screen price stands. */
export default function MoverPrice({ sym, price, close, editionDay, flagged = false }: {
  sym: string;
  price: number | null;
  close: string | null;
  editionDay: string | null;
  flagged?: boolean;
}) {
  const { quote, afterHours } = useLiveQuote(sym);
  return <ScreenPrice price={price} quote={quote ?? undefined} close={close} editionDay={editionDay} flagged={flagged} afterHours={afterHours} />;
}
