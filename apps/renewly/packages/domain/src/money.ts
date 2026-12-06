import { AmountMinorSchema, CurrencySchema } from './schemas';

function moneyFormat(currency: string, locale: string): Intl.NumberFormat {
  CurrencySchema.parse(currency);
  return new Intl.NumberFormat(locale, { style: 'currency', currency });
}

/** Parse exactly using the locale's separators, grouping and digits. No float rounding. */
export function parseMoney(input: string, currency: string, locale: string): number {
  const formatter = moneyFormat(currency, locale);
  const precision = formatter.resolvedOptions().maximumFractionDigits!;
  const numberFormat = new Intl.NumberFormat(locale);
  const sample = numberFormat.formatToParts(123456789.1);
  const group = sample.find(p => p.type === 'group')?.value;
  const decimal = sample.find(p => p.type === 'decimal')?.value ?? '.';
  const symbols = new Set([currency, ...formatter.formatToParts(1).filter(p => p.type === 'currency').map(p => p.value)]);
  let text = input.trim().replace(/[\u200e\u200f\u061c]/g, '');
  for (const symbol of [...symbols].sort((a, b) => b.length - a.length)) {
    if (text.startsWith(symbol)) { text = text.slice(symbol.length).trim(); break; }
    if (text.endsWith(symbol)) { text = text.slice(0, -symbol.length).trim(); break; }
  }
  const digits = Array.from({ length: 10 }, (_, i) => new Intl.NumberFormat(locale, { useGrouping: false }).format(i));
  for (let i = 0; i < 10; i++) text = text.split(digits[i]).join(String(i));
  // Space grouping may be typed with either NBSP, narrow NBSP or a regular space.
  if (group && /\s/.test(group)) text = text.replace(/[ \u00a0\u202f]/g, group);
  const parts = text.split(decimal);
  if (parts.length > 2) throw new Error('Ambiguous money separators');
  const integer = parts[0];
  const fraction = parts[1] ?? '';
  if (parts.length === 2 && !fraction) throw new Error('Missing fractional digits');
  const rawInteger = group ? integer.split(group).join('') : integer;
  if (!/^\d+$/.test(rawInteger) || (fraction && !/^\d+$/.test(fraction))) throw new Error('Unsupported money input');
  if (fraction.length > precision) throw new Error(`Currency ${currency} permits at most ${precision} fractional digits`);
  if (group && integer.includes(group)) {
    // Validate locale-specific grouping (including India's 12,34,567 pattern).
    const canonical = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(BigInt(rawInteger));
    let normalized = canonical;
    for (let i = 0; i < 10; i++) normalized = normalized.split(digits[i]).join(String(i));
    if (integer !== normalized) throw new Error('Invalid or ambiguous digit grouping');
  }
  const amount = BigInt(rawInteger) * 10n ** BigInt(precision) + BigInt(fraction.padEnd(precision, '0') || '0');
  if (amount > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Amount exceeds safe integer range');
  return Number(amount);
}

/** Localized currency display preserving all minor units, even near MAX_SAFE_INTEGER. */
export function formatMoney(amountMinor: number, currency: string, locale: string): string {
  AmountMinorSchema.parse(amountMinor);
  const formatter = moneyFormat(currency, locale);
  const precision = formatter.resolvedOptions().maximumFractionDigits!;
  const factor = 10n ** BigInt(precision), amount = BigInt(amountMinor);
  const fraction = (amount % factor).toString().padStart(precision, '0');
  const digitFormatter = new Intl.NumberFormat(locale, { useGrouping: false });
  const localizedFraction = [...fraction].map(d => digitFormatter.format(Number(d))).join('');
  return formatter.formatToParts(amount / factor).map(part => part.type === 'fraction' ? localizedFraction : part.value).join('');
}
