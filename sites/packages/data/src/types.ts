/** The screen feed's shape, as far as the family reads it. Every figure is nullable: missing stays missing. */
export interface ScreenRow {
  sym: string; name?: string | null; sector?: string | null; tier?: string | null;
  price?: number | null; r1d?: number | null; r1w?: number | null; r1m?: number | null; r3m?: number | null; r6m?: number | null; r1y?: number | null;
  sma20?: number | null; sma50?: number | null; sma200?: number | null; high52?: number | null; low52?: number | null; from_high?: number | null; rsi?: number | null;
  mcap_cr?: number | null; pe?: number | null; pb?: number | null; roce_med?: number | null; roe?: number | null; de?: number | null;
  net_margin?: number | null; rev_cagr?: number | null; eps_cagr?: number | null; div_yield?: number | null; piotroski?: number | null;
  comp?: number | null; q?: number | null; g?: number | null; v?: number | null; tech?: number | null;
  risk_lvl?: string | null; risk_top?: string | null; next_earnings?: string | null; last_date?: string | null; [k: string]: unknown;
}
export interface Screen { built_on: string | null; built_at?: string | null; count?: number; breadth?: { as_of?: string | null; [k: string]: unknown }; rows: ScreenRow[] }

export interface Summary {
  as_of: string | null; built_on: string | null; count: number;
  day: { up: number; down: number; flat: number; counted: number; excludedDate: number; excludedChange: number };
  above200: { above: number; withHistory: number };
  sectors: { name: string; n: number; median: number | null }[];
}

/** [symbol, sector index, market cap in crore (0 dp), day change % (2 dp)] */
export type FieldRow = [string, number, number | null, number | null];
export interface Field { built_on: string | null; as_of: string | null; sectors: string[]; rows: FieldRow[] }

/** [symbol, sector, name, 200-day average, 52-week high, optional market cap in ₹ crore] */
export type UniverseRow = [string, string, string, number | null, number | null, (number | null)?];
export interface Universe { built_on: string | null; built_at: string | null; as_of: string | null; count: number; rows: UniverseRow[] }
