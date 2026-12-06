import { describe, expect, it } from 'vitest';
import { buildToday, formatMoney, parseMoney, renewItem, type Item } from '../src';

const item = (changes: Partial<Item> = {}): Item => ({
  id: '11111111-1111-4111-8111-111111111111', title: 'Policy', expiresAt: '2026-03-08',
  timezone: 'America/New_York', amountMinor: 29, currency: 'USD', category: 'insurance',
  provider: null, referenceNumber: null, renewalCycle: 'monthly', cycleMonths: null,
  anchorDay: 31, reminderOffsets: [7, 0], status: 'active', source: 'manual', notes: null,
  history: [], ...changes,
});

describe('Today projection', () => {
  it('returns the empty shape', () => {
    expect(buildToday([], '2026-03-08')).toEqual({ dueNow: [], soon: [], needsDate: [], completedCount: 0 });
  });

  it('includes overdue/today, separates the next 30 days, and leaves later out', () => {
    const overdue = item({ expiresAt: '2026-03-07', status: 'expired' });
    const due = item();
    const tomorrow = item({ expiresAt: '2026-03-09' });
    const end = item({ expiresAt: '2026-04-07' });
    const later = item({ expiresAt: '2026-04-08' });
    const result = buildToday([later, end, tomorrow, due, overdue], '2026-03-08');
    expect(result.dueNow).toEqual([overdue, due]);
    expect(result.soon).toEqual([tomorrow, end]);
    expect(result.needsDate).toEqual([]);
  });

  it('keeps null dates unknown and routes incomplete entries to review', () => {
    const unknown = item({ expiresAt: null, status: 'incomplete' });
    const incomplete = item({ status: 'incomplete' });
    const result = buildToday([incomplete, unknown], '2026-03-08');
    expect(result.needsDate).toEqual([unknown, incomplete]);
    expect(result.dueNow).toEqual([]);
    expect(result.soon).toEqual([]);
    expect(unknown.expiresAt).toBeNull();
  });

  it('excludes dismissed entries from all buckets and completion metrics', () => {
    expect(buildToday([item({ status: 'dismissed', history: [{ type: 'closed', occurredAt: '2026-03-08T12:00:00Z' }] })], '2026-03-08'))
      .toEqual({ dueNow: [], soon: [], needsDate: [], completedCount: 0 });
  });

  it('counts events, including multiple on one item, within exactly seven inclusive dates', () => {
    const original = item({ history: [
      { type: 'renewed', occurredAt: '2026-03-02T12:00:00Z' },
      { type: 'closed', occurredAt: '2026-03-08T12:00:00Z' },
      { type: 'renewed', occurredAt: '2026-03-08T13:00:00Z' },
      { type: 'renewed', occurredAt: '2026-03-01T12:00:00Z' },
      { type: 'closed', occurredAt: '2026-03-09T12:00:00Z' },
      { type: 'created', occurredAt: '2026-03-08T12:00:00Z' },
    ] });
    expect(buildToday([original], '2026-03-08').completedCount).toBe(3);
  });

  it('uses item-local calendar dates at midnight and across DST', () => {
    const original = item({ history: [
      // March 1 locally: outside the seven-day window.
      { type: 'renewed', occurredAt: '2026-03-02T04:59:59Z' },
      { type: 'renewed', occurredAt: '2026-03-02T05:00:00Z' },
      // March 8 locally even though UTC is already March 9.
      { type: 'closed', occurredAt: '2026-03-09T03:59:59Z' },
      { type: 'closed', occurredAt: '2026-03-09T04:00:00Z' },
    ] });
    expect(buildToday([original], '2026-03-08').completedCount).toBe(2);
  });

  it('sorts deterministically by date/title/id without mutating frozen input', () => {
    const b = item({ title: 'B' });
    const a2 = item({ title: 'A', id: '22222222-2222-4222-8222-222222222222' });
    const a1 = item({ title: 'A' });
    const items = [b, a2, a1];
    const snapshot = structuredClone(items);
    for (const entry of items) {
      Object.freeze(entry.history); Object.freeze(entry.reminderOffsets); Object.freeze(entry);
    }
    Object.freeze(items);
    const projection = buildToday(items, '2026-03-08');
    expect(projection.dueNow).toEqual([a1, a2, b]);
    expect(buildToday([...items].reverse(), '2026-03-08')).toEqual(projection);
    expect(items).toEqual(snapshot);
  });

  it.each(['2026-02-30', '2026-3-08', '2026-03-08T00:00:00Z'])('rejects malformed today %s even with no items', today => {
    expect(() => buildToday([], today)).toThrow();
  });

  it('rejects malformed expiry and event dates without repairing them', () => {
    expect(() => buildToday([item({ expiresAt: '2026-02-30' })], '2026-03-08')).toThrow();
    expect(() => buildToday([item({ history: [{ type: 'closed', occurredAt: 'invalid' }] })], '2026-03-08')).toThrow();
  });

  it('preserves clamped recurrence anchors and exact money through projection', () => {
    const original = item({ expiresAt: '2026-01-31' });
    const february = renewItem(original, '2026-01-31', '2026-01-31T12:00:00Z');
    const projected = buildToday([february], '2026-02-28').dueNow[0];
    expect(projected.expiresAt).toBe('2026-02-28');
    expect(renewItem(projected, '2026-02-28', '2026-02-28T12:00:00Z').expiresAt).toBe('2026-03-31');
    expect(projected.amountMinor).toBe(29);
    expect(parseMoney(formatMoney(projected.amountMinor!, 'USD', 'en-US'), 'USD', 'en-US')).toBe(29);
  });
});
