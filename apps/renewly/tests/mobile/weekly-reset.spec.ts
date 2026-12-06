import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';

const storageKey = '@renewly/local-demo/v1';
async function stored(page: Page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)!), storageKey);
}
async function seed(page: Page) {
  await page.goto('/');
  await page.getByTestId('start-demo').click();
  await page.getByTestId('add-renewal').click();
  await page.getByTestId('item-title').fill('Fixture');
  await page.getByTestId('save-renewal').click();
  await expect(page.getByRole('heading', { name: 'Fixture', exact: true })).toBeVisible();
  const notebook = await stored(page);
  const base = notebook.items.find((item: { title: string }) => item.title === 'Fixture');
  const items = [
    { ...base, id: randomUUID(), title: 'Later policy', expiresAt: '2035-07-12', status: 'active' },
    { ...base, id: randomUUID(), title: 'Unknown permit', expiresAt: null, status: 'incomplete' },
    { ...base, id: randomUUID(), title: 'Early policy', expiresAt: '2020-01-31', status: 'active' },
    { ...base, id: randomUUID(), title: 'Closed policy', expiresAt: '2019-01-31', status: 'dismissed' },
  ];
  await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: storageKey, value: { ...notebook, items } });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  return items;
}

test('weekly review counts Next visits, excludes skips, preserves progress through source/edit and never mutates items', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const items = await seed(page);
  const before = await stored(page);
  await page.getByTestId('weekly-reset').click();
  await expect(page.getByRole('heading', { name: 'Unknown permit', exact: true })).toBeVisible();
  await expect(page.getByText('Date unknown', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Source: Unknown permit', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/item/${items[1].id}$`));
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Early policy', exact: true })).toBeVisible();
  await expect(page.getByText(/Exact date: 2020-01-31/)).toBeVisible();
  await page.getByRole('button', { name: 'Review/edit item', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/edit\\?id=${items[2].id}$`));
  await expect(page.getByTestId('item-date')).toHaveValue('2020-01-31');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByText('0 reviewed · 1 skipped in this session', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Next item', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Later policy', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Next item', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Reviewed 2 of 3', exact: true })).toBeVisible();
  expect(await stored(page)).toEqual(before);
  await page.getByRole('button', { name: 'Restart review', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Unknown permit', exact: true })).toBeVisible();
  await expect(page.getByText('0 reviewed · 0 skipped in this session', { exact: true })).toBeVisible();
  expect(await stored(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test('empty review offers an unsaved add flow and refreshes the session snapshot', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/');
  await page.getByTestId('start-demo').click();
  const initial = await stored(page);
  await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: storageKey, value: { ...initial, items: [] } });
  await page.goto('/');
  const before = await stored(page);
  await page.getByTestId('weekly-reset').click();
  await expect(page.getByRole('heading', { name: 'Nothing to review yet.', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add an item', exact: true }).click();
  await expect(page.getByTestId('item-date')).toHaveValue('');
  expect(await stored(page)).toEqual(before);
  await page.getByTestId('item-title').fill('New item');
  await page.getByTestId('save-renewal').click();
  await expect(page.getByRole('heading', { name: 'New item', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Refresh review list', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'New item', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('deleting a current source preserves snapshot positions and does not count it reviewed', async ({ page }) => {
  await seed(page);
  await page.getByTestId('weekly-reset').click();
  await page.getByRole('button', { name: 'Source: Unknown permit', exact: true }).click();
  await page.getByRole('button', { name: 'Delete renewal', exact: true }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'This item is no longer active.', exact: true })).toBeVisible();
  const afterDelete = await stored(page);
  await page.getByRole('button', { name: 'Next item', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Early policy', exact: true })).toBeVisible();
  await expect(page.getByText('0 reviewed · 1 skipped in this session', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Reviewed 0 of 3', exact: true })).toBeVisible();
  expect(await stored(page)).toEqual(afterDelete);
});
