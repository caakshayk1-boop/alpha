import { describe, expect, it } from 'vitest';
import { nextStep } from '../src/data/nextStep';
import type { Item } from '@renewly/domain';
const item = (id: string, date: string | null, status: Item['status'] = date ? 'active' : 'incomplete') => ({ id, title: id, expiresAt: date, status } as Item);
describe('next small step priority', () => {
  it('puts oldest overdue first regardless of insertion order', () => {
    const recent = item('recent', '2026-11-11');
    const oldest = item('oldest', '2026-10-01');
    expect(nextStep([item('unknown', null), recent, oldest], '2026-11-12')).toBe(oldest);
  });
  it('puts today ahead of unknown dates, then unknown ahead of future dates', () => {
    const today = item('today', '2026-11-12');
    const unknown = item('unknown', null);
    const future = item('future', '2026-12-01');
    expect(nextStep([future, unknown, today], '2026-11-12')).toBe(today);
    expect(nextStep([future, unknown], '2026-11-12')).toBe(unknown);
  });
  it('ignores closed items, orders upcoming dates and does not mutate the notebook', () => {
    const soon = item('soon', '2026-11-13');
    const records = [item('later', '2027-01-01'), item('closed', '2020-01-01', 'dismissed'), soon];
    const before = [...records];
    expect(nextStep(records, '2026-11-12')).toBe(soon);
    expect(records).toEqual(before);
    expect(nextStep([item('closed', '2020-01-01', 'dismissed')], '2026-11-12')).toBeUndefined();
  });
});
