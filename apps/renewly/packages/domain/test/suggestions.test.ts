import { describe, expect, it } from 'vitest';
import { buildSuggestions, type Item } from '../src';

const item = (changes: Partial<Item> = {}): Item => ({
  id: '11111111-1111-4111-8111-111111111111', title: 'Policy', expiresAt: '2026-10-31',
  timezone: 'Asia/Kuala_Lumpur', amountMinor: null, currency: null, category: 'insurance',
  provider: null, referenceNumber: null, renewalCycle: 'annual', cycleMonths: null,
  anchorDay: 31, reminderOffsets: [7, 0], status: 'active', source: 'manual', notes: null,
  history: [], ...changes,
});
const secondId = '22222222-2222-4222-8222-222222222222';
const thirdId = '33333333-3333-4333-8333-333333333333';
const today = '2026-10-06';

describe('review-only suggestions', () => {
  it('returns no suggestions for empty input or a complete unrelated item', () => {
    expect(buildSuggestions([], today)).toEqual([]);
    expect(buildSuggestions([item()], today)).toEqual([]);
  });

  it('suggests checking a source for a missing date without inventing a date', () => {
    const original = item({ expiresAt: null, status: 'incomplete' });
    const result = buildSuggestions([original], today);
    expect(result).toEqual([{
      id: `missing-date:${original.id}`, kind: 'missing-date', title: 'Add a date for Policy',
      reason: 'No expiry or renewal date is recorded. Check the source before choosing a date.',
      evidenceIds: [original.id], proposals: [],
    }]);
    expect(original.expiresAt).toBeNull();
  });

  it('groups case, compatibility and whitespace-normalized title matches as possible duplicates', () => {
    const items = [item(), item({ id: secondId, title: '  ＰＯＬＩＣＹ  ' }), item({ id: thirdId, title: 'policy' })];
    const matches = buildSuggestions(items, today).filter(s => s.kind === 'possible-duplicate');
    expect(matches).toHaveLength(1);
    expect(matches[0].evidenceIds).toEqual([items[0].id, secondId, thirdId]);
    expect(matches[0].title).toBe('Review possible duplicates');
    expect(matches[0].reason).toContain('may represent different obligations');
    expect(matches[0].proposals).toEqual([]);
    expect(items.map(entry => entry.status)).toEqual(['active', 'active', 'active']);
    expect(buildSuggestions([item({ title: 'Home  insurance' }), item({ id: secondId, title: 'home insurance' })], today)[0].kind).toBe('possible-duplicate');
  });

  it('does not declare duplicates for only similar titles or a repeated evidence ID', () => {
    expect(buildSuggestions([item(), item({ id: secondId, title: 'Policy 2' })], today)).toEqual([]);
    expect(buildSuggestions([item(), item()], today)).toEqual([]);
  });

  it('excludes archived/dismissed evidence from duplicate detection and all suggestions', () => {
    expect(buildSuggestions([item(), item({ id: secondId, status: 'dismissed' })], today)).toEqual([]);
    expect(buildSuggestions([item({ title: 'Car policy', status: 'dismissed' })], today)).toEqual([]);
  });

  it('suggests missing vehicle registration/service as proposals without dates or amounts', () => {
    const original = item({ title: 'Car insurance' });
    const result = buildSuggestions([original], today);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ kind: 'vehicle-checklist', evidenceIds: [original.id], proposals: [
      { title: 'Vehicle registration', category: 'vehicle' },
      { title: 'Vehicle service', category: 'vehicle' },
    ] });
    for (const proposal of result[0].proposals) expect(Object.keys(proposal).sort()).toEqual(['category', 'title']);
  });

  it('recognizes vehicle category and suppresses checklist proposals already recorded, even without dates', () => {
    const original = item({ title: 'Family transport', category: 'vehicle' });
    const registration = item({ id: secondId, title: 'Vehicle registration', expiresAt: null, status: 'incomplete' });
    const service = item({ id: thirdId, title: 'Vehicle service', category: 'vehicle' });
    expect(buildSuggestions([original, registration], today).find(s => s.kind === 'vehicle-checklist')?.proposals)
      .toEqual([{ title: 'Vehicle service', category: 'vehicle' }]);
    expect(buildSuggestions([original, registration, service], today).filter(s => s.kind === 'vehicle-checklist')).toEqual([]);
    expect(buildSuggestions([original, registration, service], today).filter(s => s.kind === 'missing-date')).toHaveLength(1);
  });

  it('recognizes road tax and vehicle maintenance as existing checklist coverage', () => {
    expect(buildSuggestions([item({ title: 'Road tax' }), item({ id: secondId, title: 'Car maintenance' })], today)).toEqual([]);
    expect(buildSuggestions([item({ title: 'Customer service', category: 'utilities' }), item({ id: secondId, title: 'Car insurance' })], today)
      .find(s => s.kind === 'vehicle-checklist')?.proposals).toHaveLength(2);
  });

  it('builds one checklist with stable sorted evidence and stable IDs across input order/today', () => {
    const items = [item({ title: 'Car insurance', expiresAt: null, status: 'incomplete' }), item({ id: secondId, title: 'car insurance' })];
    const result = buildSuggestions(items, today);
    expect(buildSuggestions([...items].reverse(), today)).toEqual(result);
    expect(buildSuggestions(items, '2026-10-07')).toEqual(result);
    expect(new Set(result.map(s => s.id)).size).toBe(result.length);
    expect(result.find(s => s.kind === 'vehicle-checklist')?.evidenceIds).toEqual([items[0].id, secondId]);
  });

  it('does not mutate frozen input or include unrelated sensitive fields in outputs', () => {
    const original = item({ title: 'Car insurance', notes: 'PRIVATE NOTE', referenceNumber: 'SECRET REF', provider: 'PRIVATE PROVIDER' });
    const items = [original];
    const snapshot = structuredClone(items);
    Object.freeze(original.history); Object.freeze(original.reminderOffsets); Object.freeze(original); Object.freeze(items);
    const output = JSON.stringify(buildSuggestions(items, today));
    expect(items).toEqual(snapshot);
    for (const privateValue of ['PRIVATE NOTE', 'SECRET REF', 'PRIVATE PROVIDER']) expect(output).not.toContain(privateValue);
    // No external source: excluded entries cannot affect evidence or detection.
    expect(buildSuggestions([item()], today)).toEqual([]);
  });

  it.each(['2026-02-30', '2026-10-6', 'invalid'])('rejects invalid today %s', date => {
    expect(() => buildSuggestions([], date)).toThrow();
  });

  it('rejects malformed dates in input rather than silently repairing them', () => {
    expect(() => buildSuggestions([item({ expiresAt: '2026-04-31' })], today)).toThrow();
    expect(() => buildSuggestions([item({ history: [{ type: 'created', occurredAt: '2026-10-06' }] })], today)).toThrow();
  });
});
