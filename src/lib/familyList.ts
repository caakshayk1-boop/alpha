/** The four askakshay products, read from configs/family.json, the one list every site uses (28 Nov 2026). No other import, so
 *  the footer on every page carries only this list, not the status calendar that judges freshness (lib/family.ts). */
import family from '../../configs/family.json' with { type: 'json' };

export type FamilyId = 'alpha' | 'rulebook' | 'tripwire' | 'apexpro';
export interface FamilyMember { id: FamilyId; name: string; host: string; href: string; what: string }

/** Alpha links to itself by path; the others by their home page. */
export const FAMILY: readonly FamilyMember[] = family.products.map((p) => ({ ...p, id: p.id as FamilyId, href: p.id === 'alpha' ? '/' : `https://${p.host}/` }));
