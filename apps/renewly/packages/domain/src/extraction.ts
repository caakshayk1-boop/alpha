import { z } from 'zod';
import { AmountMinorSchema, CalendarDateSchema, CurrencySchema } from './schemas';
import { validateCalendarDate } from './calendar';
import { parseMoney } from './money';

export const ExtractionCandidateSchema = z.object({
  title: z.string().min(1).max(200), expiresAt: CalendarDateSchema.nullable(),
  ambiguousDate: z.object({ text: z.string(), options: z.array(CalendarDateSchema).min(2) }).strict().nullable(),
  amountMinor: AmountMinorSchema.nullable(), currency: CurrencySchema.nullable(),
  category: z.string().nullable(), provider: z.string().nullable(), referenceNumber: z.string().nullable(),
  notes: z.string().nullable(), requiresConfirmation: z.literal(true),
}).strict().superRefine((value, ctx) => {
  if (value.ambiguousDate && value.expiresAt !== null) ctx.addIssue({ code: 'custom', path: ['expiresAt'], message: 'Ambiguous dates require explicit selection' });
  if (value.amountMinor !== null && value.currency === null) ctx.addIssue({ code: 'custom', path: ['currency'], message: 'Amount requires currency' });
});
/** A review draft, never an Item. Ambiguous numeric dates leave expiresAt null. */
export type ExtractionCandidate = z.infer<typeof ExtractionCandidateSchema>;
const currencyLocales: Record<string, string> = { MYR: 'en-MY', SGD: 'en-SG', GBP: 'en-GB', AED: 'en-AE', INR: 'en-IN', USD: 'en-US', EUR: 'de-DE', JPY: 'ja-JP' };

/** Conservative deterministic extraction: no clock, inferred dates, persistence or auto-save. */
export function extractCandidate(text: string, currencyHint: string | null): ExtractionCandidate {
  let expiresAt: string | null = null;
  let ambiguousDate: ExtractionCandidate['ambiguousDate'] = null;
  const dates=new Set<string>();let ambiguous=false;let ambiguousText:string|null=null;
  for(const iso of text.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)) if(validateCalendarDate(iso[0])) dates.add(iso[0]);
  for(const numeric of text.matchAll(/\b(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})\b/g)) {
      const [, a, b, year] = numeric;
      const options = [...new Set([`${year}-${b.padStart(2, '0')}-${a.padStart(2, '0')}`, `${year}-${a.padStart(2, '0')}-${b.padStart(2, '0')}`])].filter(validateCalendarDate);
       if(options.length>1) {ambiguous=true;ambiguousText=ambiguousText===null?numeric[0]:'Source date interpretations';}
       options.forEach(option=>dates.add(option));
  }
  if(dates.size>1 || ambiguous) ambiguousDate={text:dates.size===2&&ambiguousText?ambiguousText:'Source date interpretations',options:[...dates]};
  else if(dates.size===1) expiresAt=[...dates][0];
  let currency = CurrencySchema.safeParse(currencyHint).success ? currencyHint : null;
  let amountMinor: number | null = null;
  const money = text.match(/\b(MYR|SGD|GBP|AED|INR|USD|EUR|JPY)\s*([0-9]+(?:[,.][0-9]+)*)\b/i);
  if (money) {
    currency = money[1].toUpperCase();
    try { amountMinor = parseMoney(money[2], currency, currencyLocales[currency]); } catch { /* Leave unsupported/ambiguous amount for review. */ }
  }
  const title = text.split(/\r?\n/).map(line => line.trim()).find(Boolean)?.slice(0, 200) ?? 'Untitled renewal';
  const reference = text.match(/(?:reference|policy|account|invoice)(?:\s*(?:number|no\.?|#))?\s*[:#]\s*([A-Z0-9][A-Z0-9\-/]+)/i)?.[1] ?? null;
  return ExtractionCandidateSchema.parse({ title, expiresAt, ambiguousDate, amountMinor, currency, category: null, provider: null, referenceNumber: reference, notes: null, requiresConfirmation: true });
}
