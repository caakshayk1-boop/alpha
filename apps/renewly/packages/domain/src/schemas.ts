import { z } from 'zod';
import { Temporal } from '@js-temporal/polyfill';
import { validateCalendarDate } from './calendar';

export const CalendarDateSchema = z.string().refine(validateCalendarDate, 'Expected a valid YYYY-MM-DD Gregorian date');
export const TimezoneSchema = z.string().refine(value => {
  if (/^[+-]/.test(value)) return false;
  try { Temporal.Instant.from('2026-01-01T00:00:00Z').toZonedDateTimeISO(value); return true; } catch { return false; }
}, 'Expected an IANA timezone');
export const InstantSchema = z.string().refine(value => {
  try { Temporal.Instant.from(value); return true; } catch { return false; }
}, 'Expected an ISO instant with an offset');
export const CurrencySchema = z.string().regex(/^[A-Z]{3}$/).refine(value =>
  Intl.supportedValuesOf('currency').includes(value), 'Unsupported ISO currency');
export const AmountMinorSchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const RenewalCycleSchema = z.enum(['none', 'monthly', 'quarterly', 'annual', 'biennial', 'custom']);
export const HistoryEntrySchema = z.object({
  type: z.string().min(1), occurredAt: InstantSchema,
  previousDate: CalendarDateSchema.nullable().optional(), nextDate: CalendarDateSchema.nullable().optional(),
}).strict();

export const ItemSchema = z.object({
  id: z.string().uuid(), title: z.string().trim().min(1).max(200),
  expiresAt: CalendarDateSchema.nullable(), timezone: TimezoneSchema,
  amountMinor: AmountMinorSchema.nullable(), currency: CurrencySchema.nullable(),
  category: z.string().max(100).nullable(), provider: z.string().max(200).nullable(), referenceNumber: z.string().max(200).nullable(),
  renewalCycle: RenewalCycleSchema, cycleMonths: z.number().int().min(1).max(120).nullable(),
  anchorDay: z.number().int().min(1).max(31).nullable(),
  reminderOffsets: z.array(z.number().int().min(0).max(3650)).max(12),
  status: z.enum(['active', 'incomplete', 'dismissed', 'expired']),
  source: z.enum(['manual', 'starter', 'email', 'photo', 'file']), notes: z.string().max(10000).nullable(),
  history: z.array(HistoryEntrySchema),
}).strict().superRefine((item, ctx) => {
  if (item.expiresAt === null && item.status !== 'incomplete') ctx.addIssue({ code: 'custom', path: ['status'], message: 'An item without a date must be incomplete' });
  if (item.amountMinor !== null && item.currency === null) ctx.addIssue({ code: 'custom', path: ['currency'], message: 'An amount requires a currency' });
  if (item.renewalCycle === 'custom' && item.cycleMonths === null) ctx.addIssue({ code: 'custom', path: ['cycleMonths'], message: 'Custom recurrence requires cycleMonths' });
});
export type Item = z.infer<typeof ItemSchema>;
export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;
/** Version is on the storage envelope, never an undeclared Item field. */
export const PersistedItemsSchema = z.object({ version: z.literal(1), items: z.array(ItemSchema) }).strict();
export const ReminderPreferencesSchema = z.object({
  digestHour: z.number().int().min(0).max(23), quietStart: z.number().int().min(0).max(23), quietEnd: z.number().int().min(0).max(23),
}).strict();
