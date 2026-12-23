/** Alpha's session calendar: the family's one (apps/tripwire/src/calendar.ts) with NSE's 2027 holidays added.
 *  Why a layer and not an edit (23 Dec 2026): the owner chose to publish 2027 to Alpha only, and Tripwire rebuilds from the shared
 *  file every night. The tables are extended in place, so shared modules that read that file (nse-quotes, freshness-badge) see 2027
 *  too wherever Alpha has loaded this one first. Tripwire, Rulebook and Radar must not import it. */
import NEXT from '../configs/nse_holidays_2027.json' with { type: 'json' };
import { CALENDAR, HOLIDAYS, SPECIAL } from '../apps/tripwire/src/calendar.ts';
Object.assign(HOLIDAYS, NEXT.weekday_holidays['2027']);
Object.assign(SPECIAL, NEXT.special);
Object.assign(CALENDAR, { through: '2027-12-31', source: `${CALENDAR.source}; ${NEXT.source}`, version: 'nse-2027-1' });
export * from '../apps/tripwire/src/calendar.ts';
