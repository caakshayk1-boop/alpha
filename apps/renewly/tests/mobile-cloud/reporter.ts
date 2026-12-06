import type { Reporter, TestCase, TestResult, FullResult } from '@playwright/test/reporter';
function safe(text: string) {
  for (const name of ['TEST_CLOUD_FIXTURE_KEY', 'TEST_SUPABASE_ANON_KEY', 'TEST_SUPABASE_SERVICE_ROLE_KEY']) {
    const value = process.env[name];
    if (value) text = text.replaceAll(value, '[redacted]');
  }
  return text.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted-jwt]');
}
export default class CloudReporter implements Reporter {
  private passed = 0;
  private failed = 0;
  private skipped = 0;
  onTestEnd(test: TestCase, result: TestResult) {
    if (result.status === 'passed') this.passed++;
    else if (result.status === 'skipped') this.skipped++;
    else this.failed++;
    console.info(safe(`${result.status}: ${test.title}`));
    for (const error of result.errors) console.error(safe(error.stack ?? error.message ?? 'Cloud UI failure (details withheld)'));
  }
  onError(error: { message?: string }) { console.error(safe(error.message ?? 'Cloud UI runner failure')); }
  onEnd(result: FullResult) {
    console.info(`Cloud UI checks: ${this.passed} passed, ${this.failed} failed, ${this.skipped} skipped; ${result.status}`);
  }
}
