/** Classify feed labels once for both the headline and each table row. Unknown is not healthy. */
export function dataStatus(raw: unknown): 'healthy' | 'warning' | 'unhealthy' | 'unknown' {
  if (typeof raw !== 'string' || !raw.trim()) return 'unknown';
  const s = raw.trim().toUpperCase();
  if (['LIVE', 'FRESH', 'OK', 'HEALTHY', 'CURRENT'].includes(s)) return 'healthy';
  if (['DEGRADED', 'DELAYED', 'PARTIAL'].includes(s)) return 'warning';
  if (['STALE', 'FAILED', 'DOWN', 'ERROR', 'MISSING', 'UNAVAILABLE', 'UNHEALTHY'].includes(s)) return 'unhealthy';
  return 'unknown';
}
export function statusCounts(rows: readonly { status?: unknown }[]) {
  const total = rows.length;
  const healthy = rows.filter(x => dataStatus(x.status) === 'healthy').length;
  const unknown = rows.filter(x => dataStatus(x.status) === 'unknown').length;
  return {total, healthy, unknown, issues: total - healthy - unknown};
}
