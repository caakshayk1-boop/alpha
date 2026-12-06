import { test as base, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

type Session = { access_token: string; refresh_token: string; expires_in: number; user: { id: string }; expires_at?: number };
export type Account = { id: string; session: Session };
type Row = Record<string, unknown>;
const url = process.env.TEST_SUPABASE_URL;
const anon = process.env.TEST_SUPABASE_ANON_KEY;
const fixtureKey = process.env.TEST_CLOUD_FIXTURE_KEY;
if (!url || !anon || !fixtureKey) throw new Error('All disposable cloud UI configuration is required; no skipped checks.');
const parsed = new URL(url);
if (parsed.hostname !== '127.0.0.1' || parsed.protocol !== 'http:' || parsed.pathname !== '/' || parsed.search || parsed.hash || parsed.username || parsed.password) {
  throw new Error('Cloud UI accepts only the disposable loopback origin.');
}
// Admin/seed calls run in this Node test worker. The harness substitutes the
// service credential server-side; that credential never enters Playwright.
async function request(method: string, path: string, body?: unknown, account?: Account, fixture = false): Promise<unknown> {
  try {
    const response = await fetch(`${parsed.origin}${fixture ? '/__cloud_ui' : ''}${path}`, {
      method, redirect: 'error', signal: AbortSignal.timeout(15_000),
      headers: { apikey: anon!, ...(fixture ? { 'x-renewly-fixture': fixtureKey! } : account ? { Authorization: `Bearer ${account.session.access_token}` } : {}), 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok && !(method === 'DELETE' && response.status === 404)) {
      throw new Error(`Cloud fixture HTTP ${response.status} (body withheld)`);
    }
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  } catch (error) {
    if (error instanceof Error && /^Cloud fixture HTTP \d+ \(body withheld\)$/.test(error.message)) throw error;
    throw new Error('Cloud fixture transport failed (request and response withheld)');
  }
}
export const readRows = async (account: Account, path: string): Promise<Row[]> => {
  const rows = await request('GET', `/rest/v1/${path}`, undefined, account);
  if (!Array.isArray(rows)) throw new Error('Expected cloud readback rows (body withheld)');
  return rows;
};
export const seed = (path: string, body: unknown) => request('POST', `/rest/v1/${path}`, body, undefined, true);

export async function installSession(page: Page, account: Account) {
  // Actual GoTrue password grant; this is a fixture, not magic-link UI evidence.
  await page.goto('/');
  const storageKey = `sb-${parsed.hostname.split('.')[0]}-auth-token`;
  await page.evaluate(({ key, session }) => sessionStorage.setItem(key, JSON.stringify(session)), { key: storageKey, session: account.session });
  await page.reload();
}
export async function openCloud(page: Page) {
  const diagnostics: string[] = [];
  const response = (res: import('@playwright/test').Response) => {
    if (res.url().startsWith(parsed.origin)) diagnostics.push(`${new URL(res.url()).pathname}: ${res.status()}`);
  };
  const failed = (req: import('@playwright/test').Request) => {
    if (req.url().startsWith(parsed.origin)) diagnostics.push(`${new URL(req.url()).pathname}: ${req.failure()?.errorText ?? 'request failed'}; header names ${Object.keys(req.headers()).join('/')}`);
  };
  page.on('response', response); page.on('requestfailed', failed);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Open cloud notebook', exact: true }).click();
  try { await expect(page.getByRole('button', { name: 'Refresh cloud notebook', exact: true })).toBeVisible(); }
  catch { throw new Error(`Cloud notebook did not open; HTTP diagnostics: ${diagnostics.join(', ')}`); }
  finally { page.off('response', response); page.off('requestfailed', failed); }
  // Navigate through the UI, preserving the in-memory cloud notebook.
  await page.getByRole('button', { name: 'Back', exact: true }).click();
}
export async function startLocal(page: Page) {
  await page.goto('/');
  await page.getByTestId('start-demo').click();
}
export async function createItem(page: Page, title: string, date = '2099-01-31', annual = false) {
  await page.getByRole('button', { name: 'Add a renewal', exact: true }).click();
  await page.getByTestId('item-title').fill(title);
  await page.getByTestId('item-date').fill(date);
  if (annual) {
    await page.getByRole('button', { name: 'More details', exact: true }).click();
    await page.getByRole('button', { name: 'Annual', exact: true }).click();
  }
  await page.getByTestId('save-renewal').click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
}

export const test = base.extend<{ accounts: [Account, Account] }>({
  accounts: async ({}, use) => {
    const cleanup = new Set<string>();
    try {
      const accounts: Account[] = [];
      for (let i = 0; i < 2; i++) {
        const id = randomUUID();
        const email = `synthetic-cloud-ui-${id}@example.invalid`;
        const password = `Local-${randomUUID()}-9a!`;
        cleanup.add(id);
        const user = await request('POST', '/auth/v1/admin/users', { id, email, password, email_confirm: true }, undefined, true) as { id: string };
        if (!user?.id || !/^[a-f0-9-]{36}$/i.test(user.id)) throw new Error('No valid disposable Auth identity');
        cleanup.add(user.id);
        const session = await request('POST', '/auth/v1/token?grant_type=password', { email, password }) as Session;
        if (!session.access_token || !session.refresh_token || session.user?.id !== user.id) throw new Error('No valid Auth-issued password-grant session');
        session.expires_at = Math.floor(Date.now() / 1000) + session.expires_in;
        accounts.push({ id: user.id, session });
      }
      await use(accounts as [Account, Account]);
    } finally {
      let failed = 0;
      for (const id of cleanup) {
        try { await request('DELETE', `/auth/v1/admin/users/${id}`, undefined, undefined, true); }
        catch { failed++; }
      }
      if (failed) throw new Error(`Disposable account cleanup failed for ${failed} identities (details withheld)`);
    }
  },
});
export { expect };
