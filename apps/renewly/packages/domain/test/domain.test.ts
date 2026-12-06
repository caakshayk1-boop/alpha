import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { Temporal } from '@js-temporal/polyfill';
import {
  advance, countryPacks, daysBetween, extractCandidate, ExtractionCandidateSchema,
  formatDate, formatMoney, generateReminders, groupItems, ItemSchema, parseMoney,
  PersistedItemsSchema, renewItem, todayInZone, validateCalendarDate, type Item,
} from '../src';

const item = (changes: Partial<Item> = {}): Item => ({
  id: '01d09de4-f471-4d6e-9f2b-c1c7f9e3f8bb', title: 'Insurance', expiresAt: '2026-01-31',
  timezone: 'Asia/Kuala_Lumpur', amountMinor: 10000, currency: 'MYR', category: 'insurance',
  provider: null, referenceNumber: null, renewalCycle: 'monthly', cycleMonths: null,
  anchorDay: 31, reminderOffsets: [30, 7, 1, 0], status: 'active', source: 'manual', notes: null,
  history: [], ...changes,
});

describe('strict calendar dates and recurrence', () => {
  it.each(['2024-02-29', '2000-02-29', '0001-01-01', '9999-12-31'])('accepts real date %s', date => expect(validateCalendarDate(date)).toBe(true));
  it.each(['2023-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-00-01', '2026-01-00', '2026-1-01', '0000-01-01', '2026-01-01T00:00Z', ' 2026-01-01'])('rejects invalid date %s', date => expect(validateCalendarDate(date)).toBe(false));
  it('clamps January 31 to February and restores March anchor', () => {
    expect(advance('2026-01-31', 1, 31)).toBe('2026-02-28');
    expect(advance('2026-02-28', 1, 31)).toBe('2026-03-31');
  });
  it('clamps leap-year anniversaries', () => expect(advance('2024-02-29', 12, 29)).toBe('2025-02-28'));
  it('supports quarterly and biennial arithmetic', () => {
    expect(advance('2026-01-31', 3, 31)).toBe('2026-04-30');
    expect(advance('2024-02-29', 24, 29)).toBe('2026-02-28');
  });
  it.each([0, -1, 1.5, NaN, Infinity])('rejects invalid months %s', months => expect(() => advance('2026-01-01', months, 1)).toThrow());
  it.each([0, 32, 1.5])('rejects invalid anchor %s', anchor => expect(() => advance('2026-01-01', 1, anchor)).toThrow());
  it('rejects overflow outside supported years', () => expect(() => advance('9999-12-31', 1, 31)).toThrow());
  it('computes calendar days over spring-forward', () => expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2));
  it('computes signed and zero calendar days', () => {
    expect(daysBetween('2026-01-02', '2026-01-01')).toBe(-1);
    expect(daysBetween('2026-01-02', '2026-01-02')).toBe(0);
  });
  it('gets today from item timezone rather than UTC', () => expect(todayInZone('Asia/Kuala_Lumpur', '2026-01-01T20:00:00Z')).toBe('2026-01-02'));
  it('preserves calendar date in formatted output', () => expect(formatDate('2026-01-01', 'en-GB')).toBe('1 Jan 2026'));
  it('formats first-century years without 1900 adjustment', () => expect(formatDate('0001-01-01', 'en-GB')).toBe('1 Jan 1'));
});

describe('validated items and renewal', () => {
  it('accepts architecture Item', () => expect(ItemSchema.parse(item())).toEqual(item()));
  it('rejects undeclared fields', () => expect(ItemSchema.safeParse({ ...item(), version: 1 }).success).toBe(false));
  it('rejects active item without date', () => expect(ItemSchema.safeParse(item({ expiresAt: null })).success).toBe(false));
  it('accepts incomplete item without date', () => expect(ItemSchema.safeParse(item({ expiresAt: null, status: 'incomplete' })).success).toBe(true));
  it('requires currency for amount', () => expect(ItemSchema.safeParse(item({ currency: null })).success).toBe(false));
  it('rejects unsafe amount', () => expect(ItemSchema.safeParse(item({ amountMinor: Number.MAX_SAFE_INTEGER + 1 })).success).toBe(false));
  it('requires custom cycle length', () => expect(ItemSchema.safeParse(item({ renewalCycle: 'custom' })).success).toBe(false));
  it('rejects fixed offset timezone', () => expect(ItemSchema.safeParse(item({ timezone: '+08:00' })).success).toBe(false));
  it('rejects unknown timezone', () => expect(ItemSchema.safeParse(item({ timezone: 'Mars/Base' })).success).toBe(false));
  it('versions storage envelopes', () => {
    expect(PersistedItemsSchema.safeParse({ version: 1, items: [item()] }).success).toBe(true);
    expect(PersistedItemsSchema.safeParse({ version: 2, items: [item()] }).success).toBe(false);
  });
  it('renews long-lapsed to strictly after today, retaining anchor', () => {
    const result = renewItem(item({ expiresAt: '2020-01-31' }), '2026-03-31', '2026-03-31T12:00:00Z');
    expect(result.expiresAt).toBe('2026-04-30');
    expect(result.anchorDay).toBe(31);
  });
  it('appends history without mutating original item', () => {
    const original = item({ history: [{ type: 'created', occurredAt: '2026-01-01T00:00:00Z' }] });
    const result = renewItem(original, '2026-02-01', '2026-02-01T00:00:00Z');
    expect(result.history).toEqual([...original.history, { type: 'renewed', occurredAt: '2026-02-01T00:00:00Z', previousDate: '2026-01-31', nextDate: '2026-02-28' }]);
    expect(original.expiresAt).toBe('2026-01-31');
    expect(original.history).toHaveLength(1);
  });
  it('renews a future expiry by at least one cycle', () => expect(renewItem(item(), '2026-01-01', '2026-01-01T00:00:00Z').expiresAt).toBe('2026-02-28'));
  it('establishes missing anchor from current date', () => expect(renewItem(item({ anchorDay: null }), '2026-01-31', '2026-01-31T00:00:00Z').anchorDay).toBe(31));
  it.each([['quarterly', '2026-04-30'], ['annual', '2027-01-31'], ['biennial', '2028-01-31']] as const)('renews %s cycle', (renewalCycle, expected) => expect(renewItem(item({ renewalCycle }), '2026-01-31', '2026-01-31T00:00:00Z').expiresAt).toBe(expected));
  it('renews custom cycle', () => expect(renewItem(item({ renewalCycle: 'custom', cycleMonths: 6 }), '2026-01-31', '2026-01-31T00:00:00Z').expiresAt).toBe('2026-07-31'));
  it('one-off requires replacement date', () => expect(() => renewItem(item({ renewalCycle: 'none' }), '2026-01-31', '2026-01-31T00:00:00Z')).toThrow(/new replacement date/));
  it('incomplete renewal needs an explicit date', () => expect(() => renewItem(item({ status: 'incomplete', expiresAt: null }), '2026-01-31', '2026-01-31T00:00:00Z')).toThrow(/expiry date/));
  it('rejects invalid event instant', () => expect(() => renewItem(item(), '2026-01-31', '2026-01-31')).toThrow());
});

describe('urgency grouping', () => {
  it.each([[-1, 'overdue'], [0, 'next30'], [30, 'next30'], [31, 'next90'], [90, 'next90'], [91, 'later']] as const)('groups day offset %s in %s', (offset, key) => {
    const expiresAt = Temporal.PlainDate.from('2026-01-01').add({ days: offset }).toString();
    const groups = groupItems([item({ expiresAt })], '2026-01-01');
    expect(groups).toHaveLength(5);
    expect(groups.find(group => group.key === key)?.items).toHaveLength(1);
  });
  it('keeps incomplete out of urgency groups', () => expect(groupItems([item({ expiresAt: null, status: 'incomplete' })], '2026-01-01')[4].items).toHaveLength(1));
  it('omits dismissed items', () => expect(groupItems([item({ status: 'dismissed' })], '2026-01-01').flatMap(g => g.items)).toHaveLength(0));
  it('sorts dates without mutating input', () => {
    const items = [item({ expiresAt: '2026-01-20' }), item({ expiresAt: '2026-01-10' })];
    expect(groupItems(items, '2026-01-01')[1].items.map(i => i.expiresAt)).toEqual(['2026-01-10', '2026-01-20']);
    expect(items[0].expiresAt).toBe('2026-01-20');
  });
});

describe('exact localized money', () => {
  it.each([
    ['1,234.56', 'MYR', 'en-MY', 123456], ['£1,234.56', 'GBP', 'en-GB', 123456],
    ['12,34,567.89', 'INR', 'en-IN', 123456789], ['1.234,56', 'EUR', 'de-DE', 123456],
    ['1 234,56', 'EUR', 'fr-FR', 123456], ['١٬٢٣٤٫٥٦', 'AED', 'ar-AE-u-nu-arab', 123456],
    ['1234', 'JPY', 'ja-JP', 1234], ['1.234', 'BHD', 'en-US', 1234],
    ['0.29', 'USD', 'en-US', 29], ['0', 'SGD', 'en-SG', 0],
  ])('parses %s %s %s', (input, currency, locale, expected) => expect(parseMoney(String(input), String(currency), String(locale))).toBe(expected));
  it.each(['1,23.45', '1.234,56', '-1', '(1)', '1e3', 'Infinity', 'NaN', '1.005', '1.', '.99', 'USD 1 USD', '€1', ''])('rejects unsupported or ambiguous input %s', input => expect(() => parseMoney(input, 'USD', 'en-US')).toThrow());
  it('rejects unknown currency', () => expect(() => parseMoney('1', 'ZZZ', 'en-US')).toThrow());
  it('rejects unsafe amount', () => expect(() => parseMoney('90071992547409.92', 'USD', 'en-US')).toThrow());
  it('rejects fractional yen', () => expect(() => parseMoney('1.1', 'JPY', 'ja-JP')).toThrow());
  it('formats exact upper-bound minor units', () => expect(formatMoney(Number.MAX_SAFE_INTEGER, 'USD', 'en-US')).toBe('$90,071,992,547,409.91'));
  it('formats zero-decimal currencies', () => expect(formatMoney(1234, 'JPY', 'ja-JP')).toBe('￥1,234'));
  it('formats three-decimal currencies', () => expect(formatMoney(1234, 'BHD', 'en-US')).toContain('1.234'));
  it('rejects fractional minor units', () => expect(() => formatMoney(1.2, 'USD', 'en-US')).toThrow());
});

describe('timezone reminder plans', () => {
  const preferences = { digestHour: 9, quietStart: 22, quietEnd: 8 };
  const plan = (changes: Partial<Item>, prefs = preferences) => generateReminders(item({ expiresAt: '2026-03-08', reminderOffsets: [0], ...changes }), prefs, '2026-01-01T00:00:00Z');
  it('subtracts calendar days in timezone', () => expect(plan({ reminderOffsets: [1] })[0].fireAt).toBe('2026-03-07T01:00:00Z'));
  it('chooses earlier overlap occurrence', () => expect(plan({ timezone: 'America/New_York', expiresAt: '2026-11-01' }, { digestHour: 1, quietStart: 0, quietEnd: 0 })[0].fireAt).toBe('2026-11-01T05:00:00Z'));
  it('moves gap to first valid time', () => expect(plan({ timezone: 'America/New_York' }, { digestHour: 2, quietStart: 0, quietEnd: 0 })[0].fireAt).toBe('2026-03-08T07:00:00Z'));
  it('handles a non-hour DST gap without shifting by its length', () => expect(plan({ timezone: 'Australia/Lord_Howe', expiresAt: '2026-10-04' }, { digestHour: 2, quietStart: 0, quietEnd: 0 })[0].fireAt).toBe('2026-10-03T15:30:00Z'));
  it('quiet hours roll into next local day without crossing expiry', () => expect(plan({reminderOffsets:[1]}, { digestHour: 23, quietStart: 22, quietEnd: 8 })[0].fireAt).toBe('2026-03-08T00:00:00Z'));
  it('quiet morning moves to same-day end', () => expect(plan({}, { digestHour: 6, quietStart: 22, quietEnd: 8 })[0].fireAt).toBe('2026-03-08T00:00:00Z'));
  it('daytime quiet interval moves forward', () => expect(plan({}, { digestHour: 13, quietStart: 12, quietEnd: 15 })[0].fireAt).toBe('2026-03-08T07:00:00Z'));
  it('quiet end itself is allowed', () => expect(plan({}, { digestHour: 8, quietStart: 22, quietEnd: 8 })[0].fireAt).toBe('2026-03-08T00:00:00Z'));
  it('rechecks quiet interval after gap adjustment', () => expect(plan({ timezone: 'America/New_York' }, { digestHour: 2, quietStart: 3, quietEnd: 4 })[0].fireAt).toBe('2026-03-08T08:00:00Z'));
  it('excludes exact-now and past reminders', () => expect(generateReminders(item({ expiresAt: '2026-03-08', reminderOffsets: [0] }), preferences, '2026-03-08T01:00:00Z')).toEqual([]));
  it('deduplicates offsets', () => expect(plan({ reminderOffsets: [0, 0] })).toHaveLength(1));
  it.each(['incomplete', 'dismissed', 'expired'] as const)('does not schedule %s items', status => expect(plan({ status })).toEqual([]));
  it('does not schedule unknown expiry', () => expect(plan({ expiresAt: null, status: 'incomplete' })).toEqual([]));
  it('validates preferences', () => expect(() => plan({}, { digestHour: 24, quietStart: 0, quietEnd: 0 })).toThrow());
});

describe('extraction requires confirmation', () => {
  it('extracts ISO expiry and explicit amount', () => expect(extractCandidate('Insurance\nExpires 2026-12-31\nMYR 1,234.56', 'MYR')).toMatchObject({ title: 'Insurance', expiresAt: '2026-12-31', amountMinor: 123456, requiresConfirmation: true }));
  it('returns ambiguous options without setting expiry', () => expect(extractCandidate('Due 03/04/2026', 'GBP')).toMatchObject({ expiresAt: null, ambiguousDate: { text: '03/04/2026', options: ['2026-04-03', '2026-03-04'] } }));
  it('accepts only possible day-month interpretation', () => expect(extractCandidate('Due 31/12/2026', null).expiresAt).toBe('2026-12-31'));
  it('equal day/month is not ambiguous', () => expect(extractCandidate('Due 04/04/2026', null).expiresAt).toBe('2026-04-04'));
  it('never repairs invalid dates', () => expect(extractCandidate('Due 2026-02-30', null).expiresAt).toBeNull());
  it('does not infer missing year', () => expect(extractCandidate('Due 03/04', null).expiresAt).toBeNull());
  it('returns candidate for empty text', () => expect(extractCandidate('', null)).toMatchObject({ title: 'Untitled renewal', expiresAt: null, requiresConfirmation: true }));
  it('leaves ambiguous amount unset', () => expect(extractCandidate('USD 1,23.45', 'USD').amountMinor).toBeNull());
  it('extracts explicit reference', () => expect(extractCandidate('Policy number: ABC-123', null).referenceNumber).toBe('ABC-123'));
  it('invalid hints remain unknown', () => expect(extractCandidate('Something', 'ZZZ').currency).toBeNull());
  it('candidate is validated but never an Item', () => {
    const candidate = extractCandidate('Annual bill', 'GBP');
    expect(ExtractionCandidateSchema.safeParse(candidate).success).toBe(true);
    expect(ItemSchema.safeParse(candidate).success).toBe(false);
  });
  it('rejects ambiguous candidate with selected expiry', () => expect(ExtractionCandidateSchema.safeParse({ ...extractCandidate('03/04/2026', null), expiresAt: '2026-03-04' }).success).toBe(false));
  it.each(['MY', 'SG', 'GB', 'AE', 'IN'] as const)('validates %s country pack', code => {
    expect(countryPacks[code].country).toBe(code);
    expect(countryPacks[code].starterItems.length).toBeGreaterThan(0);
    expect(todayInZone(countryPacks[code].timezone, '2026-01-01T00:00:00Z')).toMatch(/^2026-01-01$/);
  });
});

describe('property invariants (1,000 cases per property)', () => {
  it('clamped recurrence preserves original anchor across two advances', () => {
    fc.assert(fc.property(fc.integer({ min: 1900, max: 2090 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 31 }), fc.integer({ min: 1, max: 24 }), (year, month, anchor, months) => {
      const start = Temporal.PlainDate.from({ year, month, day: 1 }).with({ day: anchor }).toString();
      const once = advance(start, months, anchor), twice = advance(once, months, anchor);
      expect(twice).toBe(advance(start, months * 2, anchor));
      expect(daysBetween(start, once)).toBeGreaterThan(0);
    }), { numRuns: 1000 });
  });
  it('money format/parse roundtrips every safe generated amount across locales', () => {
    fc.assert(fc.property(fc.maxSafeNat(), fc.constantFrom(['USD', 'en-US'], ['INR', 'en-IN'], ['EUR', 'de-DE'], ['AED', 'ar-AE'], ['JPY', 'ja-JP'], ['BHD', 'en-US']), (amount, [currency, locale]) => {
      expect(parseMoney(formatMoney(amount, currency, locale), currency, locale)).toBe(amount);
    }), { numRuns: 1000 });
  });
  it('recurring renewal is always after today and immutable', () => {
    fc.assert(fc.property(fc.integer({ min: 1970, max: 2025 }), fc.integer({ min: 1, max: 31 }), fc.integer({ min: 1, max: 24 }), (year, anchor, months) => {
      const original = item({ expiresAt: `${year}-01-${String(anchor).padStart(2, '0')}`, anchorDay: anchor, renewalCycle: 'custom', cycleMonths: months });
      const snapshot = JSON.stringify(original);
      const renewed = renewItem(original, '2026-10-05', '2026-10-05T00:00:00Z');
      expect(daysBetween('2026-10-05', renewed.expiresAt!)).toBeGreaterThan(0);
      expect(renewed.history).toHaveLength(1);
      expect(JSON.stringify(original)).toBe(snapshot);
    }), { numRuns: 1000, seed: 20261005 });
  }, 15000);
  it('every arbitrary extraction remains a confirmation-only validated draft', () => {
    fc.assert(fc.property(fc.string(), text => {
      const candidate = extractCandidate(text, 'MYR');
      expect(ExtractionCandidateSchema.safeParse(candidate).success).toBe(true);
      expect(candidate.requiresConfirmation).toBe(true);
      if (candidate.ambiguousDate) expect(candidate.expiresAt).toBeNull();
    }), { numRuns: 1000 });
  });
});
