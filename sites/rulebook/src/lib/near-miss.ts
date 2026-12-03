type NearMiss = { failed_rule: string; gap?: string };
type Explanation = { requirement: string; detail: string };

const clean = (s: string) => s.trim().replace(/[.!?]+$/u, '');
const rupees = /^₹([\d,]+(?:\.\d+)?)$/u;
function money(s: string): number | null {
  const num = rupees.exec(s.trim());
  if (!num) return null;
  const value = Number(num[1].replaceAll(',', ''));
  return Number.isFinite(value) ? value : null;
}

/** Archived rule labels describe pass criteria, not the stock's actual result. Keep
 * the original data; clarify how the verified inputs failed the rule at display time. */
export function explainNearMiss({ failed_rule, gap = '' }: NearMiss): Explanation {
  const requirement = clean(failed_rule);
  if (!requirement) return { requirement: '', detail: 'This run did not archive the failed requirement.' };
  if (/^failed\s+vs\s+test passed\b/i.test(gap)) {
    return { requirement, detail: 'The feed reports this test failed. It does not provide the underlying figures.' };
  }
  // Some archived gaps themselves contain “vs”. Split at the final delimiter,
  // so two reported figures can remain together rather than become fake thresholds.
  const split = gap.lastIndexOf(' vs ');
  const observation = split >= 0 ? clean(gap.slice(0, split)) : clean(gap);
  const threshold = split >= 0 ? clean(gap.slice(split + 4)) : '';
  if (requirement === 'Price is above its 200-day average' && threshold === 'close > 200-day') {
    const [close, average, ...extra] = observation.split(' vs ');
    const p = money(close), ma = average ? money(average) : null;
    if (!extra.length && p != null && ma != null) {
      const label = 'The close must be above the 200-day average';
      if (p < ma) return { requirement: label, detail: `Close ${close} was below the 200-day average of ${average}.` };
      if (p === ma) return { requirement: label, detail: `The displayed close and 200-day average both round to ${close}.` };
      return { requirement: label, detail: `The recorded result and displayed values disagree (close ${close}; average ${average}).` };
    }
  }
  if (threshold && observation) return { requirement, detail: `Recorded: ${observation}. Required: ${threshold}.` };
  return {
    requirement,
    detail: observation ? `Recorded: ${observation}.` : 'The run does not give the figures behind this result.',
  };
}
