/* Paper-only language. Words that read as advice, tips or promised returns never reach a screen; tests and the build scan for them. */
export const ADVICE_WORDS: readonly string[] = [
  'buy', 'buying', 'sell', 'selling', 'tip', 'tips', 'sure-shot', 'multibagger', 'guarantee', 'guaranteed',
  'recommend', 'recommends', 'recommended', 'recommendation', 'recommendations', 'jackpot', 'target price', 'assured return', 'assured returns', 'double your money',
];
const RX = new RegExp(`(?<![\\w-])(${[...ADVICE_WORDS].sort((a, b) => b.length - a.length).map((w) => w.replace(/[-\s]/g, (c) => (c === ' ' ? '\\s+' : '-'))).join('|')})(?![\\w-])`, 'gi');
/** Cost wording that names a side of a paper fill, not an instruction (e.g. "after buy charges"). Removed before the scan. */
export const COST_PHRASES = /\b(buy|sell)(?:\s+(?:and|or|&)\s+(?:buy|sell))?(?:-side|\s+side|\s+charges?|\s+costs?|\s+brokerage)\b/gi;
/** Advice words found in the text, in order, each once, lower case. */
export function adviceHits(text: string): string[] {
  const out: string[] = [];
  for (const m of text.replace(COST_PHRASES, ' ').matchAll(RX)) { const w = m[1].toLowerCase().replace(/\s+/g, ' '); if (!out.includes(w)) out.push(w); }
  return out;
}
