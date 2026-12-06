import { test, expect, type Page } from '@playwright/test';

const storageKey = '@renewly/local-demo/v1';
async function notebook(page: Page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)!) as { items: Array<{ id: string; title: string; expiresAt: string | null; category: string | null }> }, storageKey);
}
async function start(page: Page) {
  await page.goto('/');
  await page.getByTestId('start-demo').click();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
}
async function add(page: Page, title: string, date = '') {
  await page.getByTestId('add-renewal').click();
  await page.getByTestId('item-title').fill(title);
  if (date) await page.getByTestId('item-date').fill(date);
  await page.getByTestId('save-renewal').click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await page.goto('/');
}

test('missing date opens the actual source and only saves after explicit review', async ({ page }) => {
  await start(page);
  await add(page, 'Travel permit');
  const before = await notebook(page);
  const item = before.items.find(item => item.title === 'Travel permit')!;
  const suggestion = page.getByTestId('autopilot-missing-date');
  await expect(suggestion.getByText(/Check the source before choosing a date/)).toBeVisible();
  await suggestion.getByRole('button', { name: 'Source: Travel permit', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/item/${item.id}$`));
  await expect(page.getByRole('heading', { name: 'Travel permit', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await suggestion.getByRole('button', { name: 'Review date', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/edit\\?id=${item.id}$`));
  await expect(page.getByTestId('item-date')).toHaveValue('');
  await page.getByTestId('item-date').fill('2035-04-12');
  expect(await notebook(page)).toEqual(before);
  await page.getByTestId('save-renewal').click();
  await expect(page.getByRole('heading', { name: 'Travel permit', exact: true })).toBeVisible();
  expect((await notebook(page)).items.find(saved => saved.id === item.id)?.expiresAt).toBe('2035-04-12');
  await page.goto('/');
  await expect(page.getByTestId('autopilot-missing-date')).toHaveCount(0);
});

test('vehicle proposals are unsaved, editable drafts with no inferred date', async ({ page }) => {
  await start(page);
  await add(page, 'Car insurance', '2035-05-01');
  const before = await notebook(page);
  const suggestion = page.getByTestId('autopilot-vehicle-checklist');
  await expect(suggestion.getByRole('button', { name: 'Source: Car insurance', exact: true })).toBeVisible();
  await suggestion.getByRole('button', { name: 'Review Vehicle registration', exact: true }).click();
  await expect(page.getByTestId('item-title')).toHaveValue('Vehicle registration');
  await expect(page.getByTestId('item-date')).toHaveValue('');
  await expect(page.getByText(/Nothing is added until you choose Save/)).toBeVisible();
  await page.getByRole('button', { name: 'More details', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Category', exact: true })).toHaveValue('vehicle');
  expect(await notebook(page)).toEqual(before);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  expect(await notebook(page)).toEqual(before);
  await suggestion.getByRole('button', { name: 'Review Vehicle service', exact: true }).click();
  await expect(page.getByTestId('item-title')).toHaveValue('Vehicle service');
  await expect(page.getByTestId('item-date')).toHaveValue('');
  expect(await notebook(page)).toEqual(before);
  await page.getByTestId('save-renewal').click();
  await expect(page.getByRole('heading', { name: 'Vehicle service', exact: true })).toBeVisible();
  const after = await notebook(page);
  expect(after.items).toHaveLength(before.items.length + 1);
  expect(after.items.find(item => item.title === 'Vehicle service')).toMatchObject({ expiresAt: null, category: 'vehicle' });
});

test('session dismissal survives navigation but resets on reload without changing items', async ({ page }) => {
  await start(page);
  await add(page, 'Date to check');
  const before = await notebook(page);
  await page.getByTestId('autopilot-missing-date').getByRole('button', { name: 'Dismiss for this session', exact: true }).click();
  await expect(page.getByTestId('autopilot-missing-date')).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByTestId('autopilot-missing-date')).toHaveCount(0);
  expect(await notebook(page)).toEqual(before);
  await page.reload();
  await expect(page.getByTestId('autopilot-missing-date')).toHaveCount(1);
  expect(await notebook(page)).toEqual(before);
});

test('possible duplicates link to each real entry without removing either', async ({ page }) => {
  await start(page);
  await add(page, 'Shared title', '2035-01-01');
  await add(page, 'Shared title', '2035-02-01');
  const before = await notebook(page);
  const ids = before.items.filter(item => item.title === 'Shared title').map(item => item.id);
  const sources = page.getByTestId('autopilot-possible-duplicate').getByRole('button', { name: 'Source: Shared title', exact: true });
  await expect(sources).toHaveCount(2);
  const visited: string[] = [];
  for (let index = 0; index < 2; index++) {
    await sources.nth(index).click();
    visited.push(new URL(page.url()).pathname.split('/').pop()!);
    await expect(page.getByRole('heading', { name: 'Shared title', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
  }
  expect(visited.sort()).toEqual(ids.sort());
  expect(await notebook(page)).toEqual(before);
});

test('Autopilot shows at most three suggestions and proposal saves retain the Free cap', async ({ page }) => {
  await start(page);
  for (let index = 0; index < 4; index++) await add(page, `Missing date ${index}`);
  await expect(page.getByTestId('autopilot-missing-date')).toHaveCount(3);
  await add(page, 'Car insurance', '2035-05-01');
  for (let index = 0; index < 5; index++) await add(page, `Dated policy ${index}`, '2035-06-01');
  // Reveal the vehicle review by dismissing the missing-date suggestions.
  // page.goto returns before notebook hydration; wait for the saved suggestions
  // rather than mistaking an initial zero count for an empty suggestion list.
  await expect(page.getByTestId('autopilot-missing-date')).toHaveCount(3);
  while (await page.getByTestId('autopilot-missing-date').count()) {
    const suggestion = page.getByTestId('autopilot-missing-date').first();
    const title = await suggestion.getByRole('heading').innerText();
    await suggestion.getByRole('button', { name: 'Dismiss for this session', exact: true }).click();
    await expect(page.getByRole('heading', { name: title, exact: true })).toHaveCount(0);
  }
  const before = await notebook(page);
  expect(before.items).toHaveLength(10);
  await page.getByRole('button', { name: 'Review Vehicle registration', exact: true }).click();
  await page.getByTestId('save-renewal').click();
  await expect(page.getByText(/Free notebooks track 10 active items/)).toBeVisible();
  expect(await notebook(page)).toEqual(before);
});
