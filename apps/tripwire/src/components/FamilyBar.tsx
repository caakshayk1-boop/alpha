/** The askakshay family bar (28 Nov 2026): the four names from configs/family.json, the one list every site reads; this site marked. */
import family from '../../../../configs/family.json';

/** [name, href, here] in display order: Tripwire links to itself by route, the others by their home page. */
export const FAMILY: ReadonlyArray<readonly [string, string, boolean]> = family.products.map((p) => [p.name, p.id === 'tripwire' ? '#/' : `https://${p.host}/`, p.id === 'tripwire'] as const);
export function FamilyBar() {
  return <nav className="famibar" aria-label="askakshay products" data-noprint>
    <span className="famibar-k" aria-hidden="true">askakshay</span>
    <ul>{FAMILY.map(([n, h, here]) => <li key={n}>{here ? <a href={h} aria-current="true">{n}</a> : <a href={h}>{n}</a>}</li>)}</ul>
  </nav>;
}
