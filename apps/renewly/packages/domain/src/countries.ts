import { z } from 'zod';
import { CurrencySchema, RenewalCycleSchema, TimezoneSchema } from './schemas';
import MY from './countries/MY.json';
import SG from './countries/SG.json';
import GB from './countries/GB.json';
import AE from './countries/AE.json';
import IN from './countries/IN.json';

export const CountryPackSchema = z.object({
  country: z.enum(['MY', 'SG', 'GB', 'AE', 'IN']),
  defaultCurrency: CurrencySchema, defaultLocale: z.string().min(1), timezone: TimezoneSchema,
  starterItems: z.array(z.object({
    key: z.string().min(1), label: z.string().min(1), category: z.string(),
    cycle: RenewalCycleSchema, offsets: z.array(z.number().int().nonnegative()),
    cycleMonths: z.number().int().positive().optional(),
  }).strict()).min(1),
}).strict();
export type CountryPack = z.infer<typeof CountryPackSchema>;
export type CountryCode = CountryPack['country'];
/** Optional starting suggestions, never invented expiry dates or legal renewal rules. */
export const countryPacks: Record<CountryCode, CountryPack> = {
  MY: CountryPackSchema.parse(MY), SG: CountryPackSchema.parse(SG), GB: CountryPackSchema.parse(GB),
  AE: CountryPackSchema.parse(AE), IN: CountryPackSchema.parse(IN),
};
