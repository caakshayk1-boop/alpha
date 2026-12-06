import { advance, calendarDate, daysBetween } from './calendar';
import { InstantSchema, ItemSchema, type Item } from './schemas';

/** Renew strictly beyond today, preserving original anchor and appending one event. */
export function renewItem(item: Item, today: string, occurredAt: string): Item {
  ItemSchema.parse(item); calendarDate(today); InstantSchema.parse(occurredAt);
  if (item.renewalCycle === 'none') throw new Error('One-off items require a new replacement date or explicit closure before renewal.');
  if (!item.expiresAt) throw new Error('Set an expiry date before renewing this incomplete item.');
  const months = { monthly: 1, quarterly: 3, annual: 12, biennial: 24, custom: item.cycleMonths! }[item.renewalCycle];
  const anchor = item.anchorDay ?? calendarDate(item.expiresAt).day;
  // Skip elapsed cycles in constant time, then correct for the clamped day.
  const start = calendarDate(item.expiresAt), end = calendarDate(today);
  const monthDistance = (end.year - start.year) * 12 + end.month - start.month;
  let cycles = Math.max(1, Math.floor(monthDistance / months));
  let nextDate = advance(item.expiresAt, cycles * months, anchor);
  if (daysBetween(today, nextDate) <= 0) nextDate = advance(item.expiresAt, ++cycles * months, anchor);
  return ItemSchema.parse({ ...item, expiresAt: nextDate, anchorDay: anchor, status: 'active', history: [...item.history, { type: 'renewed', occurredAt, previousDate: item.expiresAt, nextDate }] });
}

export type ItemGroupKey = 'overdue' | 'next30' | 'next90' | 'later' | 'incomplete';
export interface ItemGroup { key: ItemGroupKey; items: Item[] }
/** Always returns five groups. Dismissed items are excluded; each group is date/title/id sorted. */
export function groupItems(items: Item[], today: string): ItemGroup[] {
  calendarDate(today);
  const groups: ItemGroup[] = ['overdue', 'next30', 'next90', 'later', 'incomplete'].map(key => ({ key: key as ItemGroupKey, items: [] }));
  for (const item of items) {
    ItemSchema.parse(item);
    if (item.status === 'dismissed') continue;
    const days = item.expiresAt === null ? null : daysBetween(today, item.expiresAt);
    const index = item.status === 'incomplete' || days === null ? 4 : days < 0 ? 0 : days <= 30 ? 1 : days <= 90 ? 2 : 3;
    groups[index].items.push(item);
  }
  for (const group of groups) group.items.sort((a, b) => (a.expiresAt ?? '').localeCompare(b.expiresAt ?? '') || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  return groups;
}
