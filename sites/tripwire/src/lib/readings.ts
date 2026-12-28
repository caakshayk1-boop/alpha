/** The rule's readings, as stored with each pick, put in plain words for the page (28 Dec 2026, owner: "see what does rule
 *  exactly mean"). The stored text is the record and is never rewritten; this only changes how it reads. A reading that does
 *  not match a known pattern is shown as stored. Figures are copied from the stored text, never recomputed. */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dw = (d: string) => { const [y, m, x] = d.split('-').map(Number); return `${x} ${MON[m - 1]} ${y}`; };
const N = String.raw`(-?[\d.]+)`;

export function readingText(t: string, asOf: string): string {
  const at = `at the ${dw(asOf)} close`;
  let m = t.match(new RegExp(String.raw`^Close above 50-day support proxy and within 15% of the 52-week high; current distance ${N}%\. This is not a confirmed pivot\.`));
  if (m) { const d = Math.abs(Number(m[1])); return `The close was above its 50-day average and within 15% of its 52-week high, as the rule requires: ${d < 0.05 ? 'at the high' : `${d.toFixed(1)}% below the high`} ${at}.`; }
  m = t.match(new RegExp(String.raw`^Close ${N}, 50-day ${N}, 200-day ${N}; rising order confirms\.`));
  if (m) return `Close ${m[1]} above the 50-day average ${m[2]}, which is above the 200-day average ${m[3]}, as the rule requires.`;
  m = t.match(new RegExp(String.raw`^Daily RSI ${N} \(confirm 50–75\); relative strength ${N} pts \(above 0\)\.`));
  if (m) return `Daily RSI ${m[1]}, inside the rule's band of 50 to 75 (both ends count), and ${Math.abs(Number(m[2])).toFixed(1)} points ${Number(m[2]) > 0 ? 'ahead of' : 'behind'} the Nifty over three months (the rule needs ahead).`;
  m = t.match(new RegExp(String.raw`^Magic Formula rank ${N} of ${N}; upper half confirms, bottom quarter is adverse\.`));
  if (m) return `Magic Formula rank ${m[1]} of ${m[2]}, in the upper half as the rule requires.`;
  m = t.match(new RegExp(String.raw`^Close ${N} vs 200-day average ${N}\.$`));
  if (m) return `Close ${m[1]} above its 200-day average ${m[2]}, as the rule requires.`;
  m = t.match(new RegExp(String.raw`^Piotroski ${N}/9; ROCE ${N}%; debt/equity ${N}\. Requires 7\+, 15%\+, ≤1\.(.*)$`));
  if (m) return `Piotroski score ${m[1]} of 9 (needs 7 or more), median return on capital ${m[2]}% (needs 15% or more), debt to equity ${m[3]} (needs 1 or less).${m[4]}`;
  return t;
}
