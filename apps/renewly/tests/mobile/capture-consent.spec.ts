import { expect, test } from '@playwright/test';

test('local file capture is a no-upload manual fallback with private filenames omitted', async ({ page }) => {
  const remoteRequests: string[] = [];
  page.on('request', request => { if (/document-ingest|\/functions\/v1\//.test(request.url())) remoteRequests.push(request.url()); });
  await page.goto('/'); await page.getByTestId('start-demo').click();
  await page.getByRole('button', { name: 'Capture a document', exact: true }).click();
  await expect(page.getByText(/Local capture never uploads selected files or photos/)).toBeVisible();
  const picker = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose file', exact: true }).click();
  await (await picker).setFiles({ name: 'private-passport-123456.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-private source') });
  await expect(page.getByRole('heading', { name: 'Check every detail.', exact: true })).toBeVisible();
  await expect(page.getByText('OCR is unavailable. Your selected file has not been read or uploaded. Use text or enter details manually.').last()).toBeVisible();
  await expect(page.getByTestId('save-renewal')).toBeDisabled();
  await expect(page.getByRole('textbox', { name: 'Notes', exact: true })).toHaveValue('Selected a document. Contents were not read or uploaded.');
  expect(page.url()).not.toContain('private-passport');
  await expect(page.getByText(/private-passport-123456/)).toHaveCount(0);
  expect(remoteRequests).toEqual([]);
});
