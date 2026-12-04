import { useEffect, useState } from 'react';
import { readDesk } from '../lib/desk/store.ts';
import type { DeskState } from '../lib/desk/backup.ts';
import { longDate } from '../lib/format.ts';

/* Your Desk, seen from the dossier — read-only. Notes, decisions, review checkpoints and journal entries live
   in this browser's Desk store (the same keys the Desk itself uses; nothing here writes). Editing happens at
   the Desk. A visitor with an empty Desk is told so plainly, not shown a fake note. */
export default function DossierDesk({ sym, compact = false }: { sym: string; compact?: boolean }) {
  const [desk, setDesk] = useState<DeskState | null>(null);
  useEffect(() => {
    const read = () => { try { setDesk(readDesk()); } catch { setDesk(null); } };
    read();
    const events = ['alpha-store', 'alpha-cards-changed', 'alpha-reviewed', 'storage'];
    events.forEach((e) => window.addEventListener(e, read));
    return () => events.forEach((e) => window.removeEventListener(e, read));
  }, []);
  if (!desk) return <p className="sky-panel-note">Reading your Desk in this browser…</p>;
  const followed = desk.watchlist.includes(sym);
  const cards = desk.cards.filter((c) => c.companies.some((x) => x.sym === sym));
  const entries = desk.journal.filter((j) => j.sym === sym).slice(-3).reverse();
  const snap = desk.reviews[sym];
  if (compact) {
    /* One line only — the decision layer's Desk verdict. The full notes live one tap down, in the Desk layer. */
    const card = cards[0];
    const line = card?.decision?.reviewOn ? `Review due ${longDate(card.decision.reviewOn)}`
      : card?.decision?.thesis ? 'Your thesis is noted'
      : card ? 'A research card mentions this company'
      : entries.length ? `Journal: last entry ${longDate(entries[0].date)}`
      : snap ? `Checkpoint ${longDate(String(snap.at).slice(0, 10))}`
      : followed ? 'You follow this company'
      : 'Not in your Desk yet';
    return <p style={{ margin: 0 }}>{line}</p>;
  }
  if (!followed && !cards.length && !entries.length && !snap) return (
    <p className="sky-panel-note">Nothing in your Desk mentions this company yet — no note, no checkpoint, no journal entry. <a href="/desk/">Open the Desk</a> to start one; it stays in this browser.</p>
  );
  return (
    <div style={{ display: 'grid', gap: '14px' }}>
      {followed && <p style={{ margin: 0 }}>You follow this company in the Desk.</p>}
      {snap && <p style={{ margin: 0 }}><b>Review checkpoint:</b> captured {longDate(String(snap.at).slice(0, 10))} from the screen dated {snap.data ? longDate(snap.data) : 'not recorded'}.{snap.next ? ` Next results then due ${longDate(snap.next)}.` : ''}</p>}
      {cards.map((c) => (
        <div key={c.id}>
          {c.question && <p style={{ margin: 0 }}><b>Your question:</b> {c.question}</p>}
          {c.decision?.thesis && <p style={{ margin: '4px 0 0' }}><b>Your thesis:</b> {c.decision.thesis}</p>}
          {c.decision?.against && <p style={{ margin: '4px 0 0' }}><b>What would change your mind:</b> {c.decision.against}</p>}
          {c.decision?.reviewOn && <p style={{ margin: '4px 0 0' }}><b>Review on:</b> {longDate(c.decision.reviewOn)}</p>}
          {c.note && <p style={{ margin: '4px 0 0' }}><b>Note:</b> {c.note}</p>}
        </div>
      ))}
      {entries.length > 0 && (
        <div>
          <p style={{ margin: '0 0 4px' }}><b>Journal</b></p>
          <ul style={{ margin: 0, paddingLeft: '1.1em' }}>
            {entries.map((j) => <li key={j.id}>{longDate(j.date)} — {j.action}: {j.why}</li>)}
          </ul>
        </div>
      )}
      <p className="sky-panel-note">Read from your Desk in this browser. <a href="/desk/">Open the Desk</a> to write or change any of it.</p>
    </div>
  );
}
