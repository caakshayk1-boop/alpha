import { defineConfig } from '@playwright/test';

const port = Number(process.env.MOBILE_CLOUD_PORT);
if (!Number.isInteger(port) || port < 1024 || port > 65535 || !process.env.MOBILE_CLOUD_BUNDLE) {
  throw new Error('Cloud UI requires a freshly exported bundle and loopback port from local-backend-check.ts --cloud-ui.');
}
for (const key of ['TEST_SUPABASE_URL', 'TEST_SUPABASE_ANON_KEY', 'TEST_CLOUD_FIXTURE_KEY']) {
  if (!process.env[key]) throw new Error(`Missing cloud UI configuration: ${key}`);
}
export default defineConfig({
  testDir: './tests/mobile-cloud',
  testMatch: '**/*.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  outputDir: `${process.env.MOBILE_CLOUD_BUNDLE}/test-output`,
  reporter: './tests/mobile-cloud/reporter.ts',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 390, height: 844 },
    trace: 'off', screenshot: 'off', video: 'off',
  },
  webServer: {
    command: 'node tests/mobile-cloud/server.mjs',
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    stdout: 'ignore', stderr: 'ignore',
  },
});
