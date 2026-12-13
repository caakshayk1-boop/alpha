/* Small shared pieces for the islands: the delayed skeleton and the state blocks. */
import { useEffect, useState, type ReactNode } from 'react';

/** The skeleton waits 150ms before it shows, so a fast load never flashes it; space is held either way. */
export function Loading({ lines = 3, label = 'Loading your ledger on this device' }: { lines?: number; label?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShow(true), 150); return () => clearTimeout(t); }, []);
  return (
    <div className="state" aria-busy="true" aria-live="polite">
      <span className="sr">{label}</span>
      {show && <><span className="sk h28" />{Array.from({ length: lines }, (_, i) => <span key={i} className={`sk ${i % 2 ? 'w40' : 'w60'}`} />)}</>}
    </div>
  );
}
export function StateBox({ title, children, eyebrow }: { title: string; children: ReactNode; eyebrow?: string }) {
  return <div className="state">{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2>{title}</h2>{children}</div>;
}
export function ErrorBox({ error }: { error: string | null }) {
  return (
    <StateBox eyebrow="Error" title="Your ledger can't be read here">
      <p>{error ?? 'Something went wrong reading this device.'}</p>
      <p>Nothing was deleted. If you have an export file, you can load it on the ledger screen.</p>
      <div className="btns"><a className="btn" href="/prove/ledger/#import">Load an export</a><a className="btn quiet" href="/status/">What is stored where</a></div>
    </StateBox>
  );
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayLabel = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso); return m ? `${Number(m[3])} ${MON[Number(m[2]) - 1]} ${m[1]}` : iso; };
