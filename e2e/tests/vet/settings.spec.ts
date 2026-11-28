import { expect, test } from '@playwright/test';
import { apiAs } from '../../fixtures/api.js';
import { NEW_ACCOUNT_PASSWORD, submitLogin } from '../../fixtures/auth.js';
import { clinic } from '../../fixtures/seed.js';

test.describe('clinic settings', () => {
  test('shows the portal link and renames the portal', async ({ page }) => {
    const stamp = Date.now();
    const admin = await apiAs('admin');
    const created = await admin.post('/api/v1/clinics', {
      data: {
        slug: `settings-${stamp}`,
        name: 'Settings Clinic',
        address: '1 Config Lane',
        timezone: 'Europe/Vienna',
        openingHours: {
          mon: { open: '09:00', close: '17:00' },
          tue: null,
          wed: null,
          thu: null,
          fri: null,
          sat: null,
          sun: null,
        },
      },
    });
    expect(created.status()).toBe(201);
    const { id } = (await created.json()) as { id: string };
    const vetEmail = `settings.vet.${stamp}@example.com`;
    expect(
      (
        await admin.post(`/api/v1/clinics/${id}/staff`, {
          data: {
            email: vetEmail,
            password: NEW_ACCOUNT_PASSWORD,
            displayName: 'Dr Config',
            isManager: true,
          },
        })
      ).status(),
    ).toBe(201);
    await admin.dispose();

    await page.goto('/login');
    await submitLogin(page, vetEmail, NEW_ACCOUNT_PASSWORD);
    await expect(page.getByTestId('vet-shell')).toBeVisible();
    await page.getByTestId('nav-settings').click();
    await expect(page.getByTestId('clinic-settings-page')).toBeVisible();
    await expect(page.getByTestId('clinic-slug-input')).toHaveValue(`settings-${stamp}`);
    await expect(page.getByTestId('clinic-name-input')).toHaveValue('Settings Clinic');
    await expect(page.getByTestId('save-bar')).toHaveCount(0);

    await page.getByTestId('clinic-slug-input').fill(`configured-${stamp}`);
    await page.getByTestId('clinic-address-input').fill('2 Config Lane');
    await expect(page.getByTestId('save-bar')).toBeVisible();
    await page.getByTestId('save-bar-save').click();
    await expect(page.getByTestId('save-bar')).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('clinic-slug-input')).toHaveValue(`configured-${stamp}`);
    await expect(page.getByTestId('clinic-address-input')).toHaveValue('2 Config Lane');

    await page.goto(`/portal/configured-${stamp}`);
    await expect(page.getByTestId('login-clinic-name')).toHaveText('Settings Clinic');
  });

  test('a vet cannot edit another clinic; the portal name must be unique', async () => {
    const ann = await apiAs('annJames');
    expect(
      (await ann.patch(`/api/v1/clinics/${clinic('southTails').id}`, { data: { name: 'x' } })).status(),
    ).toBe(403);
    expect(
      (
        await ann.patch(`/api/v1/clinics/${clinic('northPaws').id}`, {
          data: { slug: clinic('southTails').slug },
        })
      ).status(),
    ).toBe(409);
    await ann.dispose();
  });
});
