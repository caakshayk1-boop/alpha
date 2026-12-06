/** Read-only guard: a legacy decision cannot be given an invented receipt. */
export const candidateMigration = "202610070007_candidate_inbox.sql";

export function candidateMigrationPreflightSql(): string {
  return `DO $preflight$
DECLARE missing_receipts bigint;
BEGIN
  IF to_regclass('public.extractions') IS NULL THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='extractions' AND column_name='confirmed_item_id') THEN
    EXECUTE 'SELECT count(*) FROM public.extractions WHERE candidate_status=''confirmed'' AND confirmed_item_id IS NULL'
      INTO missing_receipts;
  ELSE
    EXECUTE 'SELECT count(*) FROM public.extractions WHERE candidate_status=''confirmed'''
      INTO missing_receipts;
  END IF;
  IF missing_receipts > 0 THEN
    RAISE EXCEPTION 'candidate migration blocked: % legacy confirmed candidates have no receipt; explicit operator reconciliation required', missing_receipts
      USING ERRCODE='23514';
  END IF;
END $preflight$;`;
}

/** pgTAP failure is TAP text, not necessarily a nonzero psql exit code. */
export function assertTapPassed(output: string): number {
  const lines = output.split(/\r?\n/);
  if (lines.some((line) => /^(?:not ok\b|Bail out!)/i.test(line))) {
    throw new Error("pgTAP reported a failed assertion or bailout");
  }
  const plans = lines.filter((line) => /^1\.\.\d+(?:\s|$)/.test(line));
  const assertions = lines.filter((line) => /^ok\s+\d+(?:\s|$)/.test(line));
  const count = plans.length === 1 ? Number(plans[0].match(/^1\.\.(\d+)/)?.[1]) : 0;
  if (count < 1 || count !== assertions.length ||
    assertions.some((line, index) => Number(line.match(/^ok\s+(\d+)/)?.[1]) !== index + 1) ||
    assertions.some((line) => /#\s*(?:SKIP|TODO)\b/i.test(line))) {
    throw new Error("pgTAP output is incomplete, skipped, or has an invalid plan");
  }
  return count;
}

/** Keep upstream Storage schema, never replay an application's existing policies. */
export function storageBootstrapSql(dump: string): string {
  // pg_dump emits top-level statements at column zero. Fail closed for an
  // unexpected policy instead of silently preserving a current app policy.
  return dump.replace(/^CREATE POLICY [\s\S]*?;\n/gm, (statement) => {
    if (!/^CREATE POLICY renewly_documents_read ON storage\.objects\b/.test(statement)) {
      throw new Error("unrecognized Storage policy in bootstrap; inspect before proceeding");
    }
    return "";
  });
}
