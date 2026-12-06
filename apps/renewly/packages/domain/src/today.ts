import { calendarDate, daysBetween, todayInZone } from './calendar';
import { ItemSchema, type Item } from './schemas';

export interface TodayProjection {
  dueNow: Item[];
  soon: Item[];
  needsDate: Item[];
  completedCount: number;
}

const compare = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;
const compareItems = (a: Item, b: Item): number =>
  compare(a.expiresAt ?? '', b.expiresAt ?? '') || compare(a.title, b.title) || compare(a.id, b.id);

/**
 * Pure projection of caller-authorized items; access filtering is the caller's responsibility.
 * Due now includes overdue/today; soon is days 1–30. Incomplete items need a date review.
 * Dismissed items are excluded throughout. completedCount counts renewed/closed EVENTS,
 * not distinct items, on today and the preceding six calendar dates in each item's timezone.
 * Multiple completion events on one item each count; future/older events do not.
 */
export function buildToday(items: Item[], today: string): TodayProjection {
  calendarDate(today);
  const result: TodayProjection = { dueNow: [], soon: [], needsDate: [], completedCount: 0 };
  for (const item of items) {
    ItemSchema.parse(item);
    if (item.status === 'dismissed') continue;
    const days = item.expiresAt === null ? null : daysBetween(today, item.expiresAt);
    if (item.status === 'incomplete' || days === null) result.needsDate.push(item);
    else if (days <= 0) result.dueNow.push(item);
    else if (days <= 30) result.soon.push(item);
    for (const event of item.history) {
      if (event.type !== 'renewed' && event.type !== 'closed') continue;
      const age = daysBetween(todayInZone(item.timezone, event.occurredAt), today);
      if (age >= 0 && age <= 6) result.completedCount++;
    }
  }
  result.dueNow.sort(compareItems);
  result.soon.sort(compareItems);
  result.needsDate.sort(compareItems);
  return result;
}
