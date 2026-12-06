import { calendarDate } from './calendar';
import { ItemSchema, type Item } from './schemas';

export interface Suggestion {
  id: string;
  kind: 'missing-date' | 'possible-duplicate' | 'vehicle-checklist';
  title: string;
  reason: string;
  evidenceIds: string[];
  proposals: Array<{ title: string; category: string }>;
}

const normalize = (value: string): string => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;
const registration = /\b(registration|road tax|vehicle tax)\b/;
const service = /\b(service|servicing|maintenance)\b/;
const vehicle = /\b(vehicle|car|motor|motorcycle|motorbike|van|truck|scooter|road tax)\b/;
const isVehicle = (item: Item): boolean => normalize(item.category ?? '') === 'vehicle' || vehicle.test(normalize(item.title));

function suggestionId(kind: Suggestion['kind'], evidenceIds: string[]): string {
  return `${kind}:${evidenceIds.map(id => encodeURIComponent(id)).join(':')}`;
}

/**
 * Review-only suggestions from caller-authorized items. The caller must filter private
 * sources before invoking this function; this module neither fetches nor checks membership.
 * Dismissed entries are excluded. Title matches are POSSIBLE duplicates, never proof.
 * Vehicle coverage is a household-wide heuristic, not a claim about a specific vehicle.
 * Proposals contain no inferred dates, recurrence, amounts, or automatic actions.
 */
export function buildSuggestions(items: Item[], today: string): Suggestion[] {
  calendarDate(today);
  for (const item of items) ItemSchema.parse(item);
  const visible = items.filter(item => item.status !== 'dismissed').sort((a, b) => compare(a.id, b.id));
  const result: Suggestion[] = [];
  const titles = new Map<string, Item[]>();
  for (const item of visible) {
    if (item.expiresAt === null) {
      const evidenceIds = [item.id];
      result.push({
        id: suggestionId('missing-date', evidenceIds), kind: 'missing-date',
        title: `Add a date for ${item.title.trim()}`,
        reason: 'No expiry or renewal date is recorded. Check the source before choosing a date.',
        evidenceIds, proposals: [],
      });
    }
    const key = normalize(item.title);
    const matches = titles.get(key) ?? [];
    matches.push(item);
    titles.set(key, matches);
  }
  for (const matches of titles.values()) {
    const evidenceIds = [...new Set(matches.map(item => item.id))];
    if (evidenceIds.length < 2) continue;
    result.push({
      id: suggestionId('possible-duplicate', evidenceIds), kind: 'possible-duplicate',
      title: 'Review possible duplicates',
      reason: 'These entries have the same normalized title. They may represent different obligations; review before changing anything.',
      evidenceIds, proposals: [],
    });
  }
  const vehicles = visible.filter(isVehicle);
  if (vehicles.length) {
    const proposals: Suggestion['proposals'] = [];
    const missing: string[] = [];
    if (!vehicles.some(item => registration.test(normalize(item.title)))) {
      proposals.push({ title: 'Vehicle registration', category: 'vehicle' });
      missing.push('registration');
    }
    if (!vehicles.some(item => service.test(normalize(item.title)))) {
      proposals.push({ title: 'Vehicle service', category: 'vehicle' });
      missing.push('service');
    }
    if (proposals.length) {
      const evidenceIds = [...new Set(vehicles.map(item => item.id))];
      result.push({
        id: `${suggestionId('vehicle-checklist', evidenceIds)}:${missing.join(',')}`,
        kind: 'vehicle-checklist', title: 'Review your vehicle checklist',
        reason: 'Vehicle-related entries are present, but registration or service entries may be missing. Confirm what applies and check dates yourself.',
        evidenceIds, proposals,
      });
    }
  }
  return result.sort((a, b) => compare(a.id, b.id));
}
