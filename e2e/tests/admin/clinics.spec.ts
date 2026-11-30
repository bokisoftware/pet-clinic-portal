import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { apiAs } from '../../fixtures/api.js';
import { loginViaUi } from '../../fixtures/auth.js';
import { clinic, pet, user } from '../../fixtures/seed.js';

const WEEKDAY = { open: '09:00', close: '17:00' };
const PASSWORD = 'tall-otter-sails-42';

type Staff = { displayName: string; isManager?: boolean; specialties?: string[] };
type SeededClinic = { id: string; slug: string; staff: Record<string, string> };

function unique(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

function clinicRow(page: Page, slug: string) {
  return page.getByTestId('clinic-item').filter({ has: page.locator(`[data-slug="${slug}"]`) });
}

async function findClinic(page: Page, slug: string) {
  await expect(page.getByTestId('clinic-item').first()).toBeVisible();
  const search = page.getByTestId('clinics-table-search');
  if (await search.count()) await search.fill(slug);
  return clinicRow(page, slug);
}

async function openClinic(page: Page, slug: string) {
  await findClinic(page, slug);
  await clinicRow(page, slug).getByTestId('clinic-link').click();
  await expect(page.getByTestId('clinic-detail-page')).toBeVisible();
}

async function createClinic(admin: APIRequestContext, staff: Staff[]): Promise<SeededClinic> {
  const slug = unique('e2e-clinic');
  const created = await admin.post('/api/v1/clinics', {
    data: {
      slug,
      name: `Clinic ${slug}`,
      address: '1 Test Road',
      timezone: 'Europe/Vienna',
      openingHours: {
        mon: WEEKDAY,
        tue: WEEKDAY,
        wed: WEEKDAY,
        thu: WEEKDAY,
        fri: WEEKDAY,
        sat: null,
        sun: null,
      },
    },
  });
  expect(created.status()).toBe(201);
  const { id } = (await created.json()) as { id: string };
  const ids: Record<string, string> = {};
  for (const member of staff) {
    const res = await admin.post(`/api/v1/clinics/${id}/staff`, {
      data: { ...member, email: `${unique('staff')}@test.com`, password: PASSWORD },
    });
    expect(res.status()).toBe(201);
    ids[member.displayName] = ((await res.json()) as { id: string }).id;
  }
  return { id, slug, staff: ids };
}

async function openTeam(page: Page, seeded: SeededClinic) {
  await loginViaUi(page, 'admin');
  await openClinic(page, seeded.slug);
  await page.getByTestId('tab-team').click();
}

function staffRow(page: Page, name: string) {
  return page.getByTestId('staff-item').filter({ hasText: name });
}

async function staffAction(page: Page, name: string, action: string) {
  await staffRow(page, name).getByTestId('staff-actions-button').click();
  await page.getByTestId(action).click();
}

test.describe('admin clinics', () => {
  test('lists and finds the seeded clinics', async ({ page }) => {
    await loginViaUi(page, 'admin');
    await expect(page.getByTestId('clinics-page')).toBeVisible();
    await expect(await findClinic(page, clinic('northPaws').slug)).toBeVisible();
    await expect(await findClinic(page, clinic('southTails').slug)).toBeVisible();
  });

  test('keeps the demo sandboxes on their own tab', async ({ page }) => {
    await loginViaUi(page, 'admin');
    await expect(page.getByTestId('clinics-page')).toBeVisible();
    await expect(await findClinic(page, 'demo-01')).toHaveCount(0);
    await page.getByTestId('demo-clinics-tab').click();
    await expect(page).toHaveURL(/view=demo/);
    await expect(page.getByTestId('demo-clinics-note')).toBeVisible();
    await expect(await findClinic(page, 'demo-01')).toBeVisible();
    await expect(await findClinic(page, clinic('northPaws').slug)).toHaveCount(0);
    await clinicRow(page, 'demo-01').getByTestId('clinic-link').click();
    await expect(page.getByTestId('back-to-clinics-link')).toHaveAttribute(
      'href',
      '/admin/clinics?view=demo',
    );
  });

  test('creates a clinic with Saturday hours and opens it', async ({ page }) => {
    await loginViaUi(page, 'admin');
    const slug = unique('east-wing');
    await page.getByTestId('create-clinic-button').click();
    await page.getByTestId('clinic-name-input').fill('East Wing Clinic');
    await page.getByTestId('clinic-slug-input').fill(slug);
    await page.getByTestId('clinic-timezone-input').fill('Europe/Vienna');
    await page.getByTestId('clinic-address-input').fill('1 East Road');
    await page.getByTestId('hours-sat-open-checkbox').check();
    await page.getByTestId('save-clinic-button').click();
    await expect(page.getByTestId('clinic-form-dialog')).toHaveCount(0);

    await expect(page.getByTestId('clinic-detail-page')).toBeVisible();
    await expect(page.getByTestId('clinic-name')).toHaveText('East Wing Clinic');
    await expect(page.getByTestId('clinic-status')).toHaveText('active');
    await page.getByTestId('tab-settings').click();
    await expect(page.getByTestId('hours-sat-from-input')).toHaveValue('09:00');
    await expect(page.getByTestId('hours-sat-to-input')).toHaveValue('13:00');
    await expect(page.getByTestId('hours-sun-from-input')).toHaveCount(0);
  });

  test('a duplicate slug is reported on the field', async ({ page }) => {
    await loginViaUi(page, 'admin');
    await page.getByTestId('create-clinic-button').click();
    await page.getByTestId('clinic-name-input').fill('Dup');
    await page.getByTestId('clinic-slug-input').fill(clinic('northPaws').slug);
    await page.getByTestId('clinic-address-input').fill('x');
    await page.getByTestId('save-clinic-button').click();
    await expect(page.getByTestId('clinic-form-dialog')).toContainText('Already taken');
  });

  test('edits the address and opens Sunday in the settings tab', async ({ page }) => {
    const admin = await apiAs('admin');
    const seeded = await createClinic(admin, []);
    await admin.dispose();
    await loginViaUi(page, 'admin');
    await openClinic(page, seeded.slug);

    await page.getByTestId('tab-settings').click();
    await page.getByTestId('clinic-address-input').fill('2 East Road');
    await page.getByTestId('hours-sun-open-switch').click();
    await page.getByTestId('save-bar-save').click();
    await expect(page.getByTestId('save-bar')).toHaveCount(0);
    await expect(page.getByTestId('clinic-address')).toHaveText('2 East Road');
    await page.reload();
    await expect(page.getByTestId('hours-sun-from-input')).toBeVisible();
  });

  test('adds a manager with specialties and a vet to an empty team', async ({ page }) => {
    const admin = await apiAs('admin');
    const seeded = await createClinic(admin, []);
    await admin.dispose();
    await openTeam(page, seeded);
    await expect(page.getByTestId('team-table-empty')).toBeVisible();

    await page.getByTestId('create-staff-button').click();
    await page.getByTestId('staff-name-input').fill('Dr East');
    await page.getByTestId('staff-email-input').fill(`${unique('dr.east')}@test.com`);
    await expect(page.getByTestId('staff-invite-note')).toBeVisible();
    await page.getByTestId('staff-specialties-input').click();
    await page.getByRole('option', { name: 'Exotics' }).click();
    await page.getByRole('option', { name: 'Surgery' }).click();
    await page.keyboard.press('Escape');
    await page.getByTestId('staff-manager-switch').click();
    await page.getByTestId('save-staff-button').click();
    await expect(page.getByTestId('staff-form-dialog')).toHaveCount(0);
    await expect(staffRow(page, 'Dr East')).toContainText('Exotics');
    await expect(staffRow(page, 'Dr East').getByTestId('staff-role')).toHaveText('Manager');

    await page.getByTestId('create-staff-button').click();
    await page.getByTestId('staff-name-input').fill('Dr West');
    await page.getByTestId('staff-email-input').fill(`${unique('dr.west')}@test.com`);
    await page.getByTestId('save-staff-button').click();
    await expect(staffRow(page, 'Dr West').getByTestId('staff-role')).toHaveText('Vet');
  });

  test('renames a staff member', async ({ page }) => {
    const admin = await apiAs('admin');
    const seeded = await createClinic(admin, [{ displayName: 'Dr West' }]);
    await admin.dispose();
    await openTeam(page, seeded);

    await staffAction(page, 'Dr West', 'edit-staff-button');
    await page.getByTestId('staff-name-input').fill('Dr West-Wing');
    await page.getByTestId('save-staff-button').click();
    await expect(staffRow(page, 'Dr West-Wing')).toBeVisible();
  });

  test('hands the manager role over and refuses to remove the last manager', async ({ page }) => {
    const admin = await apiAs('admin');
    const seeded = await createClinic(admin, [
      { displayName: 'Dr East', isManager: true },
      { displayName: 'Dr West' },
    ]);
    await admin.dispose();
    await openTeam(page, seeded);
    const east = staffRow(page, 'Dr East');
    const west = staffRow(page, 'Dr West');

    await staffAction(page, 'Dr West', 'toggle-manager-button');
    await page.getByTestId('confirm-button').click();
    await expect(west.getByTestId('staff-role')).toHaveText('Manager');

    await staffAction(page, 'Dr East', 'toggle-manager-button');
    await page.getByTestId('confirm-button').click();
    await expect(east.getByTestId('staff-role')).toHaveText('Vet');

    await staffAction(page, 'Dr West', 'toggle-manager-button');
    await page.getByTestId('confirm-button').click();
    await expect(page.getByTestId('confirm-error')).toContainText('at least one manager');
    await page.getByTestId('cancel-button').click();
    await expect(west.getByTestId('staff-role')).toHaveText('Manager');
  });

  test('deactivates a staff member', async ({ page }) => {
    const admin = await apiAs('admin');
    const seeded = await createClinic(admin, [
      { displayName: 'Dr Manager', isManager: true },
      { displayName: 'Dr Leaving' },
    ]);
    await admin.dispose();
    await openTeam(page, seeded);

    await staffAction(page, 'Dr Leaving', 'deactivate-staff-button');
    await page.getByTestId('confirm-button').click();
    const leaving = staffRow(page, 'Dr Leaving');
    await expect(leaving.getByTestId('staff-status')).toHaveText('inactive');
    await expect(leaving.getByTestId('staff-actions-button')).toHaveCount(0);
  });

  test('deactivates a clinic: hidden from Active and its owner login is disabled', async ({ page }) => {
    const admin = await apiAs('admin');
    const seeded = await createClinic(admin, [{ displayName: 'Dr Only', isManager: true }]);
    await admin.dispose();
    await loginViaUi(page, 'admin');
    await openClinic(page, seeded.slug);

    await page.getByTestId('clinic-actions-button').click();
    await page.getByTestId('deactivate-clinic-button').click();
    await page.getByTestId('confirm-button').click();
    await expect(page.getByTestId('clinic-status')).toHaveText('inactive');
    await expect(page.getByTestId('clinic-actions-button')).toHaveCount(0);
    await page.getByTestId('tab-team').click();
    await expect(page.getByTestId('create-staff-button')).toBeDisabled();

    await page.getByTestId('back-to-clinics-link').click();
    await expect(page.getByTestId('clinics-page')).toBeVisible();
    await expect((await findClinic(page, seeded.slug)).getByTestId('clinic-status')).toHaveText('inactive');
    await page.getByTestId('status-filter').click();
    await page.getByRole('menuitem', { name: 'Active', exact: true }).click();
    await expect(page).toHaveURL(/status=active/);
    await expect(clinicRow(page, seeded.slug)).toHaveCount(0);

    await page.goto(`/portal/${seeded.slug}`);
    await expect(page.getByTestId('clinic-inactive')).toBeVisible();
    await expect(page.getByTestId('login-link-button')).toBeDisabled();
  });

  test("shows a seeded clinic's team and patients", async ({ page }) => {
    await loginViaUi(page, 'admin');
    await openClinic(page, clinic('northPaws').slug);
    await page.getByTestId('tab-team').click();
    await expect(page).toHaveURL(/tab=team/);
    await expect(
      page.getByTestId('staff-item').filter({ hasText: user('benCarter').displayName }),
    ).toBeVisible();

    await page.getByTestId('tab-patients').click();
    const patients = page.getByTestId('patients-table');
    await patients.getByTestId('patients-search').fill(pet('luna').name);
    await expect(patients.getByTestId('patient-item').filter({ hasText: pet('luna').name })).toBeVisible();
    await patients.getByTestId('patients-search').fill(pet('rocky').name);
    await expect(patients.getByTestId('patients-empty')).toBeVisible();
  });
});
