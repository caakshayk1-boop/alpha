import { randomUUID } from 'expo-crypto';
import { advance, countryPacks, ItemSchema, parseMoney, todayInZone, type Item } from '@renewly/domain';
import type { Preferences } from './preferences';

export const starterChoices = (preferences: Preferences) => countryPacks[preferences.region].starterItems;
export function newItem(preferences: Preferences, source: Item['source'] = 'manual'): Item {
  return { id: randomUUID(), title: '', expiresAt: null, timezone: preferences.timezone, amountMinor: null, currency: preferences.currency, category: null, provider: null, referenceNumber: null, renewalCycle: 'none', cycleMonths: null, anchorDay: null, reminderOffsets: [30, 7, 1], status: 'incomplete', source, notes: null, history: [] };
}
export function starterItem(title: string, expiresAt: string | null, preferences: Preferences): Item {
  const starter = starterChoices(preferences).find(item => item.label === title);
  return ItemSchema.parse({ ...newItem(preferences, 'starter'), title, expiresAt, category: starter?.category ?? null, reminderOffsets: starter?.offsets ?? [30, 7, 1], anchorDay: expiresAt ? Number(expiresAt.slice(-2)) : null, renewalCycle: starter?.cycle ?? 'annual', cycleMonths: starter?.cycleMonths ?? null, status: expiresAt ? 'active' : 'incomplete', history: [{ type: 'created', occurredAt: new Date().toISOString() }] });
}
export function syntheticItems(preferences: Preferences): Item[] {
  const today = todayInZone(preferences.timezone, new Date().toISOString());
  const upcoming = advance(today, 1, Number(today.slice(-2)));
  return [ItemSchema.parse({ ...starterItem('Example · studio membership', upcoming, preferences), amountMinor: parseMoney('24.00', preferences.currency, 'en-US'), renewalCycle: 'monthly', notes: 'Fictional demo item. Replace or delete it.' })];
}
export type FormValues = { title: string; date: string; unknown: boolean; amount: string; currency: string; timezone: string; category: string; provider: string; referenceNumber: string; notes: string; cycle: Item['renewalCycle']; cycleMonths: string; offsets: string };
export function itemFromForm(form: FormValues, base: Item, locale: string): Item {
  const expiry = form.unknown ? null : form.date.trim();
  const currency = form.currency.trim().toUpperCase() || null;
  const amountMinor = form.amount.trim() ? parseMoney(form.amount.trim(), currency ?? '', locale) : null;
  const offsets = form.offsets.trim() ? form.offsets.split(',').map(n => { if (!/^\d+$/.test(n.trim())) throw new Error('Reminder offsets must be whole nonnegative days.'); return Number(n.trim()); }) : [];
  return ItemSchema.parse({ ...base, title: form.title.trim(), expiresAt: expiry, timezone: form.timezone.trim(), currency, amountMinor,
    category: form.category.trim() || null, provider: form.provider.trim() || null, referenceNumber: form.referenceNumber.trim() || null, notes: form.notes.trim() || null,
    renewalCycle: form.cycle, cycleMonths: form.cycle === 'custom' ? Number(form.cycleMonths) : null,
    anchorDay: expiry ? (expiry === base.expiresAt && base.anchorDay ? base.anchorDay : Number(expiry.slice(-2))) : null,
    reminderOffsets: [...new Set(offsets)].sort((a, b) => b - a), status: expiry ? (base.status === 'dismissed' && expiry === base.expiresAt ? 'dismissed' : 'active') : 'incomplete',
  });
}
export function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'issues' in error && Array.isArray(error.issues)) return error.issues.map((i: { path?: unknown[]; message?: string }) => `${i.path?.join('.') ?? 'Field'}: ${i.message ?? 'Invalid'}`).join('\n');
  return error instanceof Error ? error.message : 'Please try again.';
}
