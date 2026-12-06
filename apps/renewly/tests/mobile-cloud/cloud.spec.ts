import { randomUUID } from 'node:crypto';
import { test, expect, startLocal, installSession, openCloud, createItem, readRows, seed, type Account } from './fixtures';
import type { Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function home(page: Page) {
  await button(page, 'Back').click();
  await expect(button(page, 'Add a renewal')).toBeVisible();
}
async function inbox(page: Page) {
  await button(page, 'Capture a document').click();
  await button(page, 'Open candidate inbox').click();
  await expect(page.getByRole('heading', { name: 'Candidate inbox', exact: true })).toBeVisible();
}
async function candidate(account: Account, title: string, dates: string[] = []) {
  const id = randomUUID();
  await seed('extractions', {
    id, user_id: account.id, adapter: 'regex', candidate_status: 'needs_review', document_id: null,
    candidate: { title, expiresAt: null, amountMinor: null, currency: null, dateOptions: dates, requiresConfirmation: true },
  });
  return id;
}
async function titles(account: Account) {
  return (await readRows(account, 'items?select=title&order=title.asc')).map(row => row.title);
}

test('signed-in cloud CRUD and renewal survive reload with authoritative PostgREST readback', async ({ page, accounts: [owner, other] }) => {
  await startLocal(page);
  await installSession(page, owner);
  await openCloud(page);
  await createItem(page, 'Synthetic cloud policy', '2099-01-31', true);
  const rows = await readRows(owner, 'items?select=id,title,expires_at,renewal_cycle,user_id');
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ title: 'Synthetic cloud policy', expires_at: '2099-01-31', renewal_cycle: 'annual', user_id: owner.id });
  expect(await titles(other)).toEqual([]);
  const id = String(rows[0].id);
  await button(page, 'Edit renewal').click();
  await page.getByTestId('item-title').fill('Synthetic edited cloud policy');
  await page.getByTestId('save-renewal').click();
  await expect(page.getByRole('heading', { name: 'Synthetic edited cloud policy', exact: true })).toBeVisible();
  await button(page, 'Mark renewed').click();
  await expect(page.getByText('Renewal recorded', { exact: true })).toBeVisible();
  expect(await readRows(owner, `items?select=title,expires_at&id=eq.${id}`)).toEqual([{ title: 'Synthetic edited cloud policy', expires_at: '2100-01-31' }]);
  expect((await readRows(owner, `item_events?select=type&item_id=eq.${id}`)).map(row => row.type)).toEqual(expect.arrayContaining(['created', 'updated', 'renewed']));
  await page.reload();
  // Cloud is explicitly opened again after reload; local storage is separate.
  await openCloud(page);
  await page.getByText('Synthetic edited cloud policy', { exact: true }).click();
  await expect(page.getByText('31 Jan 2100', { exact: true })).toBeVisible();
  await button(page, 'Delete renewal').click();
  await button(page, 'Delete').click();
  await expect(button(page, 'Add a renewal')).toBeVisible();
  expect(await readRows(owner, `items?select=id&id=eq.${id}`)).toEqual([]);
  await page.reload();
  await openCloud(page);
  await expect(page.getByText('Synthetic edited cloud policy', { exact: true })).toHaveCount(0);
  expect(await titles(other)).toEqual([]);
});

test('seeded inbox requires both explicit ambiguous-date selection and source verification', async ({ page, accounts: [owner, other] }) => {
  const id = await candidate(owner, 'Synthetic ambiguous inbox policy', ['2099-03-04', '2099-04-03']);
  await candidate(other, 'Synthetic other account candidate');
  await startLocal(page);
  await installSession(page, owner);
  await openCloud(page);
  await inbox(page);
  await expect(page.getByRole('heading', { name: 'Synthetic ambiguous inbox policy', exact: true })).toBeVisible();
  await expect(page.getByText('Synthetic other account candidate', { exact: true })).toHaveCount(0);
  await button(page, 'Review candidate').click();
  await expect(page.getByText(/This date is ambiguous/)).toBeVisible();
  await expect(page.getByTestId('item-date')).toHaveValue('');
  await expect(page.getByTestId('save-renewal')).toBeDisabled();
  await page.getByTestId('confirm-source').click();
  await expect(page.getByTestId('save-renewal')).toBeDisabled();
  expect(await titles(owner)).toEqual([]);
  expect(await readRows(owner, `extractions?select=candidate_status&id=eq.${id}`)).toEqual([{ candidate_status: 'needs_review' }]);
  await button(page, '2099-04-03').click();
  // Choosing a date invalidates prior verification. Every edit needs review.
  await expect(page.getByTestId('save-renewal')).toBeDisabled();
  await page.getByTestId('item-title').fill('Synthetic explicitly reviewed policy');
  await page.getByTestId('confirm-source').click();
  await page.getByTestId('save-renewal').click();
  await expect(page.getByRole('heading', { name: 'Synthetic explicitly reviewed policy', exact: true })).toBeVisible();
  const saved = await readRows(owner, 'items?select=id,title,expires_at,source');
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ title: 'Synthetic explicitly reviewed policy', expires_at: '2099-04-03', source: 'email' });
  expect(await readRows(owner, `extractions?select=candidate_status&id=eq.${id}`)).toEqual([{ candidate_status: 'confirmed' }]);
  expect(await titles(other)).toEqual([]);
  await page.reload();
  await openCloud(page);
  await expect(page.getByText('Synthetic explicitly reviewed policy', { exact: true })).toBeVisible();
  await inbox(page);
  await expect(page.getByText('No candidates need review in this account.', { exact: true })).toBeVisible();
  expect(await titles(owner)).toEqual(['Synthetic explicitly reviewed policy']);
});

test('cloud preference confirmation reads the actual profile schema and survives reload', async ({ page, accounts: [owner] }) => {
  await startLocal(page);
  await installSession(page, owner);
  await openCloud(page);
  await createItem(page, 'Synthetic timezone policy');
  await home(page);
  await button(page, 'Settings').click();
  await page.getByRole('textbox', { name: 'Time zone · IANA', exact: true }).fill('Asia/Singapore');
  await button(page, 'Save preferences').click();
  await expect(page.getByRole('heading', { name: 'Change your profile time zone?', exact: true })).toBeVisible();
  expect(await readRows(owner, 'profiles?select=timezone')).toEqual([{ timezone: 'UTC' }]);
  await button(page, 'Change time zone').click();
  await expect(page.getByText(/Server preferences confirmed/)).toBeVisible();
  expect(await readRows(owner, 'profiles?select=timezone,reminder_minute,quiet_start,quiet_end')).toEqual([
    { timezone: 'Asia/Singapore', reminder_minute: 540, quiet_start: 1320, quiet_end: 480 },
  ]);
  expect(await readRows(owner, 'items?select=timezone,expires_at')).toEqual([{ timezone: 'Asia/Singapore', expires_at: '2099-01-31' }]);
  await page.reload();
  await openCloud(page);
  await button(page, 'Settings').click();
  await expect(page.getByRole('textbox', { name: 'Time zone · IANA', exact: true })).toHaveValue('Asia/Singapore');
});

test('discard cancellation preserves candidate; confirmed discard persists without saving an item', async ({ page, accounts: [owner] }) => {
  const id = await candidate(owner, 'Synthetic discard-only policy');
  await startLocal(page);
  await installSession(page, owner);
  await openCloud(page);
  await inbox(page);
  await expect(page.getByRole('heading', { name: 'Synthetic discard-only policy', exact: true })).toBeVisible();
  await button(page, 'Discard candidate').click();
  await button(page, 'Cancel').click();
  expect(await readRows(owner, `extractions?select=candidate_status&id=eq.${id}`)).toEqual([{ candidate_status: 'needs_review' }]);
  expect(await titles(owner)).toEqual([]);
  await button(page, 'Discard candidate').click();
  // Modal action and underlying row share a label; choose its dialog action.
  await page.getByRole('dialog').getByRole('button', { name: 'Discard candidate', exact: true }).click();
  await expect(page.getByText('No candidates need review in this account.', { exact: true })).toBeVisible();
  expect(await readRows(owner, `extractions?select=candidate_status&id=eq.${id}`)).toEqual([{ candidate_status: 'discarded' }]);
  expect(await titles(owner)).toEqual([]);
  expect(await readRows(owner, 'item_events?select=id')).toEqual([]);
  expect(await readRows(owner, 'reminders?select=id')).toEqual([]);
  await page.reload();
  await openCloud(page);
  await inbox(page);
  await expect(page.getByText('No candidates need review in this account.', { exact: true })).toBeVisible();
});

test('local/cloud separation and logout/account switch never carry another account or unsaved review', async ({ page, accounts: [owner, other] }) => {
  await candidate(owner, 'Synthetic unsaved account A review', ['2099-03-04', '2099-04-03']);
  await candidate(other, 'Synthetic account B inbox');
  await startLocal(page);
  await createItem(page, 'Synthetic local-only policy');
  await installSession(page, owner);
  await openCloud(page);
  await expect(page.getByText('Synthetic local-only policy', { exact: true })).toHaveCount(0);
  expect(await titles(owner)).toEqual([]);
  await createItem(page, 'Synthetic account A policy');
  await home(page);
  await button(page, 'Settings').click();
  await button(page, 'Return to local notebook').click();
  await home(page);
  await expect(page.getByText('Synthetic local-only policy', { exact: true })).toBeVisible();
  await expect(page.getByText('Synthetic account A policy', { exact: true })).toHaveCount(0);
  await button(page, 'Settings').click();
  await button(page, 'Open cloud notebook').click();
  await home(page);
  await inbox(page);
  await button(page, 'Review candidate').click();
  await page.getByTestId('item-title').fill('Synthetic unsaved edited review');
  await button(page, 'Back').click();
  await expect(page.getByRole('heading', { name: 'Candidate inbox', exact: true })).toBeVisible();
  await button(page, 'Back').click();
  await expect(page.getByRole('heading', { name: 'From paper to a plan.', exact: true })).toBeVisible();
  await home(page);
  await button(page, 'Settings').click();
  await button(page, 'Sign out').click();
  await expect(page.getByRole('heading', { name: 'Make room for what matters.', exact: true })).toBeVisible();
  const hasSession = await page.evaluate(() => Object.keys(sessionStorage).some(key => key.startsWith('sb-') && key.endsWith('-auth-token')));
  expect(hasSession).toBe(false);
  expect(await titles(owner)).toEqual(['Synthetic account A policy']);
  // Reload restores the separate local demo. B's actual Auth fixture then
  // replaces the logged-out session; no magic-link UI claim is made here.
  await page.goto('/');
  await expect(page.getByText('Synthetic local-only policy', { exact: true })).toBeVisible();
  await installSession(page, other);
  await openCloud(page);
  await expect(page.getByText('Synthetic account A policy', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Synthetic local-only policy', { exact: true })).toHaveCount(0);
  expect(await titles(other)).toEqual([]);
  await createItem(page, 'Synthetic account B policy');
  await home(page);
  await inbox(page);
  await expect(page.getByRole('heading', { name: 'Synthetic account B inbox', exact: true })).toBeVisible();
  await expect(page.getByText('Synthetic unsaved account A review', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Synthetic unsaved edited review', { exact: true })).toHaveCount(0);
  expect(await titles(owner)).toEqual(['Synthetic account A policy']);
  expect(await titles(other)).toEqual(['Synthetic account B policy']);
  const leakedStorage = await page.evaluate(() => Object.values(localStorage).some(value => /Synthetic account [AB] policy|Synthetic unsaved/.test(value)));
  expect(leakedStorage).toBe(false);
});
