/* Launch prep (Phase A2). The price ladder and the switches that hold launch. Nothing here takes payment: there is no payment code in
   this app. The pricing page is built only when flags.pricing_page is on, or into the separate draft build (dist-pricing) that CI
   screenshots and never deploys. See LAUNCH.md for who flips each switch and what evidence unlocks it. */
export type Flags = { public: boolean; payments: boolean; pricing_page: boolean };
export type Plan = { id: string; name: string; monthly: number; yearly: number | null; status: 'open' | 'proposed'; line: string; includes: string[] };
type PricingCfg = { plans: Array<{ id: string; name: string; monthly?: number; yearly?: number; status?: string; line: string; includes: string[] }> };

export const yearlyPerMonth = (yearly: number) => Math.round(yearly / 12);
export const yearlySaving = (monthly: number, yearly: number) => Math.max(0, Math.round((1 - yearly / (monthly * 12)) * 100));
export const ladder = (p: PricingCfg): Plan[] => p.plans.map((x) => ({
  id: x.id, name: x.name, monthly: x.monthly ?? 0, yearly: x.yearly ?? null, status: x.status === 'open' ? 'open' : 'proposed', line: x.line, includes: x.includes,
}));
export const pricingBuilt = (f: Flags, env: Record<string, string | undefined>) => !!f.pricing_page || env.SITOUT_PRICING_DRAFT === '1';
/** True only with every launch switch on. Even then this app has no payment code; charging is a separate build after the SEBI gate. */
export const canCharge = (f: Flags) => !!(f.public && f.payments && f.pricing_page);
