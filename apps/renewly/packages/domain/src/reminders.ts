import { Temporal } from '@js-temporal/polyfill';
import { calendarDate } from './calendar';
import { ItemSchema, ReminderPreferencesSchema, type Item } from './schemas';

export interface ReminderPreferences { digestHour: number; quietStart: number; quietEnd: number }
export interface Reminder { itemId: string; offsetDays: number; fireAt: string }

function resolveWall(wall: Temporal.PlainDateTime, timezone: string): Temporal.ZonedDateTime {
  const earlier = wall.toZonedDateTime(timezone, { disambiguation: 'earlier' });
  if (earlier.toPlainDateTime().equals(wall)) return earlier;
  const later = wall.toZonedDateTime(timezone, { disambiguation: 'later' });
  // Gap: locate the transition itself, NOT wall time + the gap duration.
  let low = earlier.epochMilliseconds, high = later.epochMilliseconds;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    const local = Temporal.Instant.fromEpochMilliseconds(middle).toZonedDateTimeISO(timezone).toPlainDateTime();
    if (Temporal.PlainDateTime.compare(local, wall) < 0) low = middle; else high = middle;
  }
  return Temporal.Instant.fromEpochMilliseconds(high).toZonedDateTimeISO(timezone);
}

function quietEnd(wall: Temporal.PlainDateTime, preferences: ReminderPreferences): Temporal.PlainDateTime {
  const { quietStart: start, quietEnd: end } = preferences;
  if (start === end) return wall; // Equal endpoints disable quiet hours.
  const hour = wall.hour;
  const quiet = start < end ? hour >= start && hour < end : hour >= start || hour < end;
  if (!quiet) return wall;
  const nextDay = start > end && hour >= start;
  return wall.add({ days: nextDay ? 1 : 0 }).with({ hour: end, minute: 0, second: 0, millisecond: 0, microsecond: 0, nanosecond: 0 });
}

/** Calendar offsets in item timezone; future-only, unique offsets. No I/O or scheduling. */
export function generateReminders(item: Item, preferences: ReminderPreferences, now: string): Reminder[] {
  ItemSchema.parse(item); ReminderPreferencesSchema.parse(preferences);
  const instant = Temporal.Instant.from(now);
  if (!item.expiresAt || item.status !== 'active') return [];
  const expiry=calendarDate(item.expiresAt);
  const days=new Set<string>();
  return [...new Set(item.reminderOffsets)].map(offsetDays => {
    const date = calendarDate(item.expiresAt!).subtract({ days: offsetDays });
    let wall = quietEnd(date.toPlainDateTime({ hour: preferences.digestHour }), preferences);
    let zoned = resolveWall(wall, item.timezone);
    // A gap can move an otherwise allowed wall time into quiet hours.
    wall = quietEnd(zoned.toPlainDateTime(), preferences);
    if (!wall.equals(zoned.toPlainDateTime())) zoned = resolveWall(wall, item.timezone);
    return { itemId: item.id, offsetDays, fireAt: zoned.toInstant().toString() };
  }).filter(reminder => Temporal.Instant.compare(Temporal.Instant.from(reminder.fireAt), instant) > 0)
    .sort((a, b) => Temporal.Instant.compare(Temporal.Instant.from(a.fireAt), Temporal.Instant.from(b.fireAt)) || b.offsetDays - a.offsetDays)
    .filter(reminder=>{
      const day=Temporal.Instant.from(reminder.fireAt).toZonedDateTimeISO(item.timezone).toPlainDate();
      if(Temporal.PlainDate.compare(day,expiry)>0 || days.has(day.toString())) return false;
      days.add(day.toString());return true;
    });
}
