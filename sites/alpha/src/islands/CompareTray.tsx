import { useEffect, useState } from 'react';
import { readCompare, writeCompare, compareHref, COMPARE_EVENT, COMPARE_MAX, type CompareEntry } from '../lib/compare-store';

/** The Compare Tray (master document, widget 13): it rises when a company is picked for comparison, from any page,
 *  and carries the picks to the comparison. With one pick it says what is missing rather than pretending to compare. */
export default function CompareTray() {
  const [list, setList] = useState<CompareEntry[]>([]);
  useEffect(() => {
    const sync = () => setList(readCompare());
    sync();
    window.addEventListener(COMPARE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(COMPARE_EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);
  if (!list.length) return null;
  const ready = list.length >= 2;
  return (
    <div className="cmp-tray" role="region" aria-label="Compare tray">
      <p className="cmp-tray-names">
        <b>Compare</b>
        {list.map((x) => <span key={x.sym} className="cmp-chip">{x.name}
          <button type="button" aria-label={`Remove ${x.name} from comparison`} onClick={() => writeCompare(readCompare().filter((y) => y.sym !== x.sym))}>×</button>
        </span>)}
        <span className="cmp-tray-hint">{ready ? `${list.length} of ${COMPARE_MAX} picked` : 'Pick one more company to compare'}</span>
      </p>
      <p className="cmp-tray-act">
        <button type="button" className="btn" onClick={() => writeCompare([])}>Clear</button>
        <a className="btn primary" href={compareHref(list)} aria-disabled={!ready}>{ready ? 'Open the comparison' : 'Choose on the compare page'}</a>
      </p>
    </div>
  );
}
