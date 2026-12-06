import { test, expect } from '@playwright/test';

test('fresh notebook persists, supports navigation and exports a backup', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start fresh', exact: true }).click();
  await page.getByTestId('start-demo').click();
  await expect(page.getByText('Your fresh start.', { exact: true })).toBeVisible();
  await expect(page.getByText('0 active responsibilities', { exact: false })).toBeVisible();
  await page.getByRole('tab', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON', exact: true }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(chunk);
  expect(JSON.parse(Buffer.concat(chunks).toString()).items).toEqual([]);
  await page.getByRole('tab', { name: 'Today', exact: true }).click();
  await page.reload();
  await expect(page.getByText('Your fresh start.', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
