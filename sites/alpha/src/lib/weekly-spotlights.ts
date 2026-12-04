export type Source = { title: string; url: string };
export type SpotlightMetric = { figure: string; context: string; source: Source };
export type Spotlight = {
  week: string | null; published_at: string; sym: string; name: string; sector: string;
  title: string; summary: string; metrics: [SpotlightMetric, SpotlightMetric, SpotlightMetric];
  evidence: string; counterpoint: string; checkpoint: { text: string; source: Source };
  extraSources?: Source[]; notes?: string; evidence_sha256?: string; edition_sha256?: string;
  comparison?: { label: string; axis: string; rows: { label: string; value: number; display: string }[]; source: Source };
};
const record = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x);
const clean = (x: unknown, max: number): string | null => {
  if (typeof x !== 'string') return null;
  const s = x.trim(); return s.length && s.length <= max && !/[\u0000-\u001f\u007f]/.test(s) ? s : null;
};
export const isoDay = (x: unknown): x is string => {
  if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(x)) return false;
  const d = new Date(x + 'T00:00:00Z'); return !Number.isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === x;
};
export const symbol = (x: unknown): x is string => typeof x === 'string' && /^[A-Z0-9&_-]{1,24}$/.test(x);
const source = (x: unknown): Source | null => {
  if (!record(x)) return null;
  const title = clean(x.title, 110), raw = clean(x.url, 700);
  if (!title || !raw || !/^https:\/\//i.test(raw)) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && url.hostname.includes('.') && !url.username && !url.password && !url.port ? { title, url: url.href } : null;
  } catch { return null; }
};
export const isStudyHeld = (x: unknown): boolean => {
  if (!record(x)) return false;
  const r = record(x.review) ? x.review : {};
  return [x.status, r.status].some(s => s === 'under_review' || s === 'held' || s === 'rejected') ||
    x.editorial_hold === true || r.editorial_hold === true;
};
export const isSha256 = (x: unknown): x is string => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
const utcTime = (x: unknown): x is string => typeof x === 'string' &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(x) &&
  isoDay(x.slice(0, 10)) && Number.isFinite(Date.parse(x));
const metric = (x: unknown): SpotlightMetric | null => {
  if (!record(x)) return null;
  const figure = clean(x.figure, 36), context = clean(x.context, 185), doc = source(x.source);
  return figure && context && doc ? { figure, context, source: doc } : null;
};
function parse(x: unknown, now: number): Spotlight | null {
  if (!record(x) || isStudyHeld(x) || !isoDay(x.week) || !utcTime(x.published_at) || !symbol(x.sym) || !isSha256(x.evidence_sha256) || !isSha256(x.edition_sha256)) return null;
  const week = x.week, published_at = x.published_at, sym = x.sym;
  const start = new Date(week + 'T00:00:00Z'), issued = Date.parse(published_at);
  if (start.getUTCDay() !== 6 || issued < start.valueOf() - 19_800_000 || issued > now) return null;
  const name = clean(x.name, 100), sector = clean(x.sector, 80), title = clean(x.title, 165), summary = clean(x.summary, 530),
    evidence = clean(x.evidence, 500), counterpoint = clean(x.counterpoint, 500);
  if (!name || !sector || !title || !summary || !evidence || !counterpoint || !Array.isArray(x.metrics) || x.metrics.length !== 3 ||
      !record(x.checkpoint)) return null;
  const [a, b, c] = x.metrics.map(metric), ck = clean(x.checkpoint.text, 420), doc = source(x.checkpoint.source);
  if (!a || !b || !c || !ck || !doc || new Set([a.context, b.context, c.context]).size !== 3) return null;
  return { week, published_at, sym, name, sector, title, summary, evidence, counterpoint, metrics: [a, b, c], checkpoint: { text: ck, source: doc }, evidence_sha256: x.evidence_sha256, edition_sha256: x.edition_sha256 };
}

/** Old, missing and malformed feeds never displace the independent seed. Hold decisions win over publication data. */
export function readSpotlights(feed: unknown, now = Date.now()): Spotlight[] {
  if (!record(feed) || !Array.isArray(feed.spotlights)) return [];
  const counts = new Map<string, number>(), held = new Set<string>();
  for (const e of Array.isArray(feed.editions) ? feed.editions : []) {
    if (!record(e) || !isoDay(e.week) || !Array.isArray(e.studies)) continue;
    for (const s of e.studies) if (record(s) && symbol(s.sym) && isStudyHeld(s)) held.add(e.week + '/' + s.sym);
  }
  for (const x of feed.spotlights) if (record(x) && isoDay(x.week)) counts.set(x.week, (counts.get(x.week) ?? 0) + 1);
  return feed.spotlights.flatMap(x => {
    const s = parse(x, now);
    return s?.week && counts.get(s.week) === 1 && !held.has(s.week + '/' + s.sym) ? [s] : [];
  }).sort((a, b) => b.week!.localeCompare(a.week!));
}

const filing = 'https://www.nhpcindia.com/assests/pzi_public/gallery/17938035090.pdf';
const doc = (title: string, page: number): Source => ({ title, url: filing + '#page=' + page });
/* The spotlight's headline share is GENERATED from the filed figures (review A9): the summary's opening
   percentage, the share in its second sentence and the calculation note are one computed value, so the
   headline can never round away from its own arithmetic again. */
const NHPC_SUBANSIRI_SALES = 678.17, NHPC_REV_PRIOR = 3365.26, NHPC_REV_CURRENT = 4482.55;
const cr2 = (v: number) => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const NHPC_SHARE_PCT = (NHPC_SUBANSIRI_SALES / (NHPC_REV_CURRENT - NHPC_REV_PRIOR)) * 100;
const nhpcShare = `${NHPC_SHARE_PCT.toFixed(1)}%`;
export const NHPC_SPOTLIGHT: Spotlight = {
  week: null, published_at: '2026-12-03T00:00:00Z', sym: 'NHPC', name: 'NHPC Limited', sector: 'Hydropower',
  title: 'How much of NHPC’s growth came from sales booked before tariff approval?',
  summary: `About ${nhpcShare}. NHPC booked ₹678.17 crore of Subansiri Lower sales provisionally, from zero a year earlier. That equals ${nhpcShare} of the ₹${cr2(NHPC_REV_CURRENT - NHPC_REV_PRIOR)} crore increase in group operating revenue. It does not tell us what will be billed, collected or revised.`,
  metrics: [
    { figure: '+33.2%', context: 'Group operating revenue, September quarter year over year', source: doc('Income statement', 11) },
    { figure: '₹678.17 cr', context: 'Provisional Subansiri Lower sales, same quarter', source: doc('Filing note 6', 15) },
    { figure: '₹3,179.16 cr', context: 'Group operating cash flow, six months to September', source: doc('Cash-flow statement', 14) },
  ],
  evidence: 'Four Subansiri Lower units were in commercial operation at quarter-end. NHPC reported the quarter’s project sales provisionally while the electricity tariff awaited approval.',
  counterpoint: 'Group operating cash flow was about twice the ₹1,583.21 crore recorded in the same six months a year earlier. Current trade receivables still rose from ₹2,629.40 crore in March to ₹4,283.37 crore in September. The group totals do not tell us which bills were overdue or how much belonged to Subansiri.',
  checkpoint: { text: 'Check the next tariff order in CERC petition 258/GT/2026. Compare the allowed billing basis, units and effective dates with the filing, then check billing and collections separately. The CERC register listed the order as reserved when checked on 3 Dec 2026.', source: { title: 'CERC reserved-order register', url: 'https://cercind.gov.in/Order-Reserved.html' } },
  extraSources: [doc('Consolidated balance sheet', 13), { title: 'CERC active petitions register', url: 'https://cercind.gov.in/Current_petitions_status_active.html' }],
  notes: `Calculation: ₹678.17 cr ÷ (₹4,482.55 cr − ₹3,365.26 cr) = ${nhpcShare}.`,
  comparison: { label: 'Group operating revenue', axis: '₹ crore · zero-based bars · September quarter', rows: [
    { label: '2025', value: NHPC_REV_PRIOR, display: cr2(NHPC_REV_PRIOR) }, { label: '2026', value: NHPC_REV_CURRENT, display: cr2(NHPC_REV_CURRENT) },
  ], source: doc('Income statement, page 11', 11) },
};
export const spotlightId = (s: Spotlight): string => s.week ? 'spotlight-' + s.week : 'research-spotlight';
export const spotlightSlug = (s: Spotlight): string => s.week ?? 'nhpc-2026-12-03';
export const spotlightHref = (s: Spotlight): string => '/reads/spotlight/' + spotlightSlug(s) + '/';
