import { getCalendars, getLocales } from 'expo-localization';
import { countryPacks, todayInZone, type CountryCode } from '@renewly/domain';
import type { ThemeChoice } from '../ui/theme';

export type RegionCode = CountryCode;
export type Preferences = { region: RegionCode; currency: string; timezone: string; locale: string; theme: ThemeChoice };
// Country defaults are only suggestions; they never interpret or invent an expiry.
const regionLabels: Record<RegionCode, string> = { MY: 'Malaysia', SG: 'Singapore', GB: 'United Kingdom', AE: 'United Arab Emirates', IN: 'India' };
export const regions = (Object.keys(countryPacks) as RegionCode[]).map(code => ({ code, label: regionLabels[code], currency: countryPacks[code].defaultCurrency, timezone: countryPacks[code].timezone, locale: countryPacks[code].defaultLocale }));
export function defaults(): Preferences {
  const deviceRegion = getLocales()[0]?.regionCode;
  const region = regions.find(r => r.code === deviceRegion) ?? regions[0];
  return { region: region.code, currency: region.currency, timezone: getCalendars()[0]?.timeZone ?? region.timezone, locale: region.locale, theme: 'system' };
}
export function validatePreferences(value: unknown): Preferences {
  if (!value || typeof value !== 'object') throw new Error('Invalid preferences');
  const p = value as Preferences;
  if (!regions.some(r => r.code === p.region) || !['system', 'light', 'dark'].includes(p.theme) || typeof p.locale !== 'string' || typeof p.timezone !== 'string' || typeof p.currency !== 'string') throw new Error('Invalid preferences');
  todayInZone(p.timezone, new Date().toISOString());
  if (/^[+-]/.test(p.timezone) || !Intl.supportedValuesOf('currency').includes(p.currency)) throw new Error('Use a valid time zone and supported ISO currency.');
  new Intl.DateTimeFormat(p.locale);
  return { region: p.region, currency: p.currency, timezone: p.timezone, locale: p.locale, theme: p.theme };
}
