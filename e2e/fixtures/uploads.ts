import { expect, type Page } from '@playwright/test';

export async function pickInUploadSheet(page: Page, files: string | string[], crop = false): Promise<void> {
  const sheet = page.getByTestId('upload-sheet');
  await expect(sheet).toBeVisible();
  await sheet.locator('input[type="file"]').first().setInputFiles(files);
  if (crop) await sheet.getByRole('button', { name: 'Save', exact: true }).click();
}

export async function uploadInSheet(page: Page, files: string | string[], crop = false): Promise<void> {
  await pickInUploadSheet(page, files, crop);
  await page
    .getByTestId('upload-sheet')
    .getByRole('button', { name: /^Upload/ })
    .click();
}
