import { useEffect, useRef, useState } from 'react';
/* Hold to confirm: locking is permanent, so it takes a deliberate press. Pointer or keyboard (Space or Enter held).
   Let go early and the fill runs back. The fill is CSS (transform only); the timer decides. */
export default function HoldButton({ ms = 1200, label, busyLabel, doneLabel, onConfirm, disabled, describedBy }: {
  ms?: number; label: string; busyLabel: string; doneLabel: string; onConfirm: () => Promise<boolean>; disabled?: boolean; describedBy?: string;
}) {
  const [phase, setPhase] = useState<'idle' | 'holding' | 'busy' | 'done'>('idle');
  const t = useRef<number | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { btn.current?.style.setProperty('--hold-ms', `${ms}ms`); }, [ms]);
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  const start = () => {
    if (disabled || phase !== 'idle') return;
    setPhase('holding');
    t.current = window.setTimeout(async () => {
      setPhase('busy');
      const ok = await onConfirm();
      setPhase(ok ? 'done' : 'idle');
    }, ms);
  };
  const cancel = () => { if (phase === 'holding') { if (t.current) clearTimeout(t.current); setPhase('idle'); } };
  return (
    <button ref={btn} type="button" className="hold" disabled={disabled || phase === 'busy' || phase === 'done'} aria-describedby={describedBy}
      data-holding={phase === 'holding' || phase === 'busy' ? '' : undefined} data-done={phase === 'done' ? '' : undefined}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); start(); }} onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') cancel(); }}
      onContextMenu={(e) => e.preventDefault()}>
      <span className="fill" aria-hidden="true" />
      <span className="lbl">{phase === 'busy' ? <><span className="spin" aria-hidden="true" /> {busyLabel}</> : phase === 'done' ? `✓ ${doneLabel}` : phase === 'holding' ? 'Keep holding…' : label}</span>
    </button>
  );
}
