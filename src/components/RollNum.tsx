'use client';
/** A figure whose digits roll into place once, like an odometer: the signature moment of design law v5 (the Market barometer on
 *  Today, with its dots). Each digit is a strip of 0 to 9 moved by transform only; the figure itself is real text for screen
 *  readers and copy. Without `play` (already seen this session, motion off or reduced) the digits simply sit at their value. */
import { useEffect, useState } from 'react';

const STRIP = '0123456789'.split('');

export function RollNum({ value, play = false, className = '' }: { value: number | string; play?: boolean; className?: string }) {
  const [at, setAt] = useState(true);
  useEffect(() => {
    if (!play) { setAt(true); return undefined; }
    setAt(false);
    let b = 0;
    const a = requestAnimationFrame(() => { b = requestAnimationFrame(() => setAt(true)); });
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); };
  }, [play, value]);
  const s = String(value);
  return (
    <b className={`${className} roll`}>
      <span className="sr">{s}</span>
      {[...s].map((ch, i) => (/\d/.test(ch)
        ? <span key={i} className="roll-d" aria-hidden><span className="roll-s" style={{ transform: `translateY(${at ? -Number(ch) * 10 : 0}%)`, transitionDelay: `${i * 90}ms` }}>{STRIP.map((d) => <span key={d}>{d}</span>)}</span></span>
        : <span key={i} aria-hidden>{ch}</span>))}
    </b>
  );
}
