/** Contact details published on the site, from the owner's instruction of 2026-11-19. One place, used by the footer and the legal pages. */
export const CONTACT = { email: 'ca.akkothari@askakshay.com', site: 'https://askakshay.com/', siteName: 'askakshay.com' };
export const LEGAL_DATE = '21 Nov 2026';
/** Alpha owns the screener and the company page for the askakshay family (owner's decision, 30 Nov 2026, docs/family/PLAN.md).
 *  Rulebook links there; its own /stock/ pages and /screener/ redirect (worker.js). "&" becomes "_" as in Alpha's slug.ts. */
export const ALPHA = 'https://alpha.askakshay.com';
export const alphaCompany = (sym: string) => `${ALPHA}/company/${encodeURIComponent(sym.replace(/&/g, '_'))}/`;
export const ALPHA_SCREEN = `${ALPHA}/screen/`;
