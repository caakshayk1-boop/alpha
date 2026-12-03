import { useEffect, useState } from 'react';
import { readCompare, toggleCompare, COMPARE_EVENT, COMPARE_MAX } from '../lib/compare-store';

/** The per-company compare switch: picked companies land in the tray, wherever this button is pressed. */
export default function CompareToggle({ sym, name }: { sym: string; name: string }) {
  const [on, setOn] = useState(false);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const sync = () => {
      const list = readCompare();
      setOn(list.some((x) => x.sym === sym));
      setFull(!list.some((x) => x.sym === sym) && list.length >= COMPARE_MAX);
    };
    sync();
    window.addEventListener(COMPARE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(COMPARE_EVENT, sync); window.removeEventListener('storage', sync); };
  }, [sym]);
  return (
    <button type="button" className="btn" aria-pressed={on} disabled={full}
      title={full ? `The tray holds ${COMPARE_MAX}. Remove one first.` : undefined}
      onClick={() => toggleCompare({ sym, name })}>
      {on ? 'In the compare tray' : full ? 'Tray full' : 'Add to compare'}
    </button>
  );
}
