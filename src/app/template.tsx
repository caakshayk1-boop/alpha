'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { canAnimate, gsap } from '@/lib/motion';

let first = true;

/** Re-mounts on every navigation (Alpha 7, 1 Dec 2026). The first page of a visit is left alone (it has its own entrance);
 *  every page after it settles 10px into place while a saffron line runs across the top of the window and fades: where you
 *  went is shown, nothing waits on it, and the content is never hidden. */
export default function Template({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (first) { first = false; return; }
    window.scrollTo({ top: 0 });
    if (!el || !canAnimate()) return;
    gsap.fromTo(el, { y: 10 }, { y: 0, duration: 0.42, ease: 'expo.out', immediateRender: false, clearProps: 'transform' });
    if (bar.current) gsap.timeline().set(bar.current, { scaleX: 0, opacity: 1 }).to(bar.current, { scaleX: 1, duration: 0.45, ease: 'expo.out' }).to(bar.current, { opacity: 0, duration: 0.25 }, '+=0.05');
  }, []);
  return <><div ref={bar} className="a7-routebar" aria-hidden /><div ref={ref}>{children}</div></>;
}
