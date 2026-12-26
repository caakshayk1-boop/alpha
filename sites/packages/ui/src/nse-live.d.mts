export declare const NSE_TAG: string;
export declare const NSE_TERMS: string;
export declare const AGREE_PCT: number;
export declare const SHOWN_EVENT: string;
export declare function istStamp(iso: string | null | undefined): string;
export declare function fmtNum(v: number, d?: number): string;
export declare function fmtPct(v: number): string;
export declare function toneOf(v: number): 'up' | 'down' | 'flat';
export interface NseQuote { px: number; t?: string | null; prev?: number | null; pct?: number | null }
export interface Comparison { checked: number; agree: number; off: { sym: string; shown: number; nse: number; gap: number }[]; nseOnly: number; latest: string }
export declare function compareQuotes(symbols: string[], shown: Map<string, { px: number }>, nse: Record<string, NseQuote> | null, tolerance?: number): Comparison;
export declare function checkHTML(cmp: Comparison, total: number, led?: LedgerComparison | null): string;
export declare function nseQuotes(symbols: string[], signal?: AbortSignal): Promise<Record<string, NseQuote>>;
export declare function mountNseCheck(symbols: string[], options?: { every?: number }): () => void;
export declare function mergeShown(bySource: Map<string, Map<string, { px: number }>>, detail: { source?: string; quotes?: Map<string, { px: number }> } | null | undefined): Map<string, { px: number }> | null;
export declare function nseMarket(signal?: AbortSignal): Promise<any>;
export interface LedgerComparison { checked: number; agree: number; off: Comparison['off']; day: string }
export declare function compareLedger(symbols: string[], ledger: Map<string, { px: number; day: string }>, nse: Record<string, NseQuote & { close?: boolean; date?: string | null }> | null, tolerance?: number): LedgerComparison;
export declare function readLedger(doc?: Document): Map<string, { px: number; day: string }>;
