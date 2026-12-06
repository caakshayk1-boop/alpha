import { expect, test } from '@playwright/test';

test('local inbox is honestly unavailable and never creates fabricated candidates', async ({ page }) => {
  await page.goto('/'); await page.getByTestId('start-demo').click();
  await page.getByRole('button', { name: 'Capture a document', exact: true }).click();
  await page.getByRole('button', { name: 'Open candidate inbox', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Candidate inbox', exact: true })).toBeVisible();
  await expect(page.getByText(/Local demo has no incoming cloud candidates/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review candidate', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Discard candidate', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to capture', exact: true }).click();
  await page.getByRole('textbox', { name: 'Document text', exact: true }).fill('Inbox regression policy\nExpires 03/04/2027\nUSD 120.00');
  await page.getByRole('button', { name: 'Review text draft', exact: true }).click();
  await expect(page.getByTestId('save-renewal')).toBeDisabled();
  await page.getByTestId('confirm-source').click();
  await expect(page.getByTestId('save-renewal')).toBeDisabled();
  await page.getByRole('button', { name: '2027-04-03', exact: true }).click();
  await page.getByTestId('confirm-source').click();
  await page.getByTestId('save-renewal').click();
  await expect(page.getByRole('heading', { name: 'Inbox regression policy', exact: true })).toBeVisible();
  await page.goto('/'); await expect(page.getByText('Inbox regression policy', { exact: true })).toBeVisible();
});
