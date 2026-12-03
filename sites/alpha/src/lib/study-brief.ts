import { isoDay, isSha256, isStudyHeld, symbol } from './weekly-spotlights.ts';
import { symToSlug } from './format.ts';

export type WeeklyStudy = {
  sym: string; name: string; industry?: string; read_minutes?: number; facts?: string[]; study?: string; model?: string;
  version?: number; corrected_on?: string; correction_summary?: string;
  review?: { status?: string; note?: string; reviewed_by_person?: boolean; editorial_hold?: boolean };
};
export type WeeklyEdition = { week: string; written_at?: string; edition_sha256?: string; studies: WeeklyStudy[] };

const labelRanks = ['Return on capital employed', 'EBIT margin', 'Net profit margin', 'Revenue growth, latest year',
  'Operating cash flow', 'Debt to equity', 'Cash conversion (CFO to PAT, median)', 'Return on equity', 'Free cash flow margin',
  'Price to earnings', 'Dividend yield', 'Revenue CAGR', 'Price to book'];
const numeric = /^(?:[+−-]?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?\s*(?:%|x|×)|(?:Rs\.?\s*|₹\s*)(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?\s*(?:cr|crore))$/i;
export const studyLabel = (s: WeeklyStudy) => isStudyHeld(s) ? 'Under review' : s.review?.reviewed_by_person ? 'Reviewed by a person' :
  s.review?.status === 'machine_checked' ? 'Machine-checked' : 'Review status not available';
export const studyName = (s: string) => s.replace(/\s+(Ltd\.?|Limited)$/i, '');
export const briefHref = (week: string, sym: string) => '/reads/study/' + week + '/' + encodeURIComponent(symToSlug(sym)) + '/';

export const summaryParts = (s: WeeklyStudy) => {
  const body = typeof s.study === 'string' ? s.study : '';
  const first = body.match(/^\s*##\s+In one line[ \t]*\r?\n([\s\S]*?)(?=\r?\n#{1,6}\s|$)/i);
  return !isStudyHeld(s) && first ? { lead: first[1], rest: body.slice(first[0].length) } : { lead: '', rest: body };
};

function factTiles(s: WeeklyStudy) {
  const facts = new Map<string, Set<string>>();
  for (const item of Array.isArray(s.facts) ? s.facts : []) {
    if (typeof item !== 'string') continue;
    const m = item.match(/^(.{2,100}):\s*(.{1,45})$/);
    if (!m || !labelRanks.includes(m[1]) || !numeric.test(m[2])) continue;
    (facts.get(m[1]) ?? facts.set(m[1], new Set()).get(m[1])!).add(m[2]);
  }
  return labelRanks.flatMap(label => {
    const values = facts.get(label);
    return values?.size === 1 ? [{ label, figure: [...values][0] }] : [];
  }).slice(0, 3);
}

function watchTopics(body: unknown): string[] {
  if (typeof body !== 'string') return [];
  const section = body.match(/^##\s+What to watch next[ \t]*\r?\n([\s\S]*?)(?=\r?\n#{1,6}\s|$)/im);
  if (!section) return [];
  const labels = [...section[1].matchAll(/^\s*[-*]\s+\*\*([^*\r\n]{4,74})\*\*/gm)]
    .map(m => m[1].trim()).filter(s => !/\b(?:buy|sell|stop.loss|price target|entry price|trade signal|add on dips)\b/i.test(s));
  return [...new Set(labels)].slice(0, 3);
}

// Extract the existing opening paragraph and watch labels only; do not synthesize recommendations or chart prose.
export function studyBrief(s: WeeklyStudy) {
  if (isStudyHeld(s)) return { held: true, excerpt: '', tiles: [], watch: [] };
  const lead = summaryParts(s).lead.trim().split(/\r?\n\r?\n/)[0]?.replace(/\s+/g, ' ').trim() ?? '';
  const canExcerpt = lead.length > 0 && lead.length <= 420 && !/^(?:\*|-|\d+[.)])\s/.test(lead) &&
    !/\b(?:price target|target price|stop.loss|strong buy|strong sell|entry price)\b/i.test(lead);
  return { held: false, excerpt: canExcerpt ? lead : '', tiles: factTiles(s), watch: watchTopics(s.study) };
}


/** Accept only shapes consumed by the digest, preserving the text verbatim for valid historical entries. */
export function readWeeklyEditions(feed: unknown): WeeklyEdition[] {
  const list = feed && typeof feed === 'object' ? (feed as { editions?: unknown }).editions : null;
  if (!Array.isArray(list)) return [];
  return list.flatMap(e => {
    if (!e || typeof e !== 'object' || !isoDay(e.week) || !Array.isArray(e.studies)) return [];
    const syms = new Set<string>();
    const studies: WeeklyStudy[] = e.studies.flatMap((s: unknown) => {
      if (!s || typeof s !== 'object') return [];
      const row = s as Partial<WeeklyStudy>;
      if (!symbol(row.sym) || syms.has(row.sym) || typeof row.name !== 'string' || !row.name.trim()) return [];
      syms.add(row.sym);
      return [{
        sym: row.sym, name: row.name,
        industry: typeof row.industry === 'string' ? row.industry : undefined,
        read_minutes: typeof row.read_minutes === 'number' && Number.isFinite(row.read_minutes) && row.read_minutes > 0 ? row.read_minutes : undefined,
        facts: Array.isArray(row.facts) ? row.facts.filter(f => typeof f === 'string') : undefined,
        study: typeof row.study === 'string' ? row.study : undefined, model: typeof row.model === 'string' ? row.model : undefined,
        version: Number.isInteger(row.version) ? row.version : undefined,
        corrected_on: isoDay(row.corrected_on) ? row.corrected_on : undefined,
        correction_summary: typeof row.correction_summary === 'string' ? row.correction_summary : undefined,
        review: isStudyHeld(row) ? { status: 'under_review', editorial_hold: true } : row.review,
      }];
    });
    return studies.length ? [{ week: e.week, studies, written_at: typeof e.written_at === 'string' ? e.written_at : undefined,
      edition_sha256: isSha256(e.edition_sha256) ? e.edition_sha256 : undefined }] : [];
  });
}

export function fileableStudies(feed: unknown) {
  const editions = readWeeklyEditions(feed);
  const seen = new Set<string>();
  // The main edition and corrected/held archived stories already appear in the digest. Make their briefs printable; do not recreate deleted studies.
  return editions.flatMap((e, idx) => !isoDay(e?.week) || !Array.isArray(e.studies) ? [] : e.studies.flatMap(study => {
    if (!study || !symbol(study.sym) || typeof study.name !== 'string' || !study.name.trim() ||
        (idx > 0 && !study.corrected_on && !isStudyHeld(study))) return [];
    const slug = symToSlug(study.sym), key = e.week + '/' + slug;
    if (seen.has(key)) return [];
    seen.add(key); return [{ week: e.week, slug, study }];
  }));
}
