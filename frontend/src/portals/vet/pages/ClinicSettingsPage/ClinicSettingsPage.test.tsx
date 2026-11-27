import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  LetterheadBody,
  TemplateBody,
  TemplateResponse,
  Clinic,
  Me,
  UpdateClinicBody,
} from '../../../../api/generated';
import { clearSession, setSession } from '../../../../auth/store';
import { clinic, managerUser, vetUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { priceList, team } from '../../../../test-utils/vet-fixtures';
import { ClinicSettingsPage } from './ClinicSettingsPage';
import {
  handleCreateTemplate,
  handleDeleteTemplate,
  handleGetLetterhead,
  handleListTemplates,
  handlePreviewTemplatePdf,
  handleReplaceLetterheadLogo,
  handleSaveLetterhead,
  handleUpdateTemplate,
  handleChangePassword,
  handleDeactivateStaffMember,
  handleGetClinic,
  handleListClinicTeam,
  handleUpdateClinic,
  handleUpdateStaffMember,
  handleGetPriceList,
  handleReplacePriceList,
} from '../../../../api/generated/msw.gen';
import type { Calls } from './ClinicSettingsPage.test.types';
import { problem } from '../../../../test-utils/problems';

let calls: Calls;
let current: Clinic;
let letterheadSaves: LetterheadBody[];
let templates: TemplateResponse[];

function renderAs(user: Me, tab?: string) {
  setSession('tok', user);
  return renderRoute(<ClinicSettingsPage />, {
    path: '/clinic/settings',
    route: tab ? `/clinic/settings?tab=${tab}` : '/clinic/settings',
  });
}

async function sectionLoaded() {
  await screen.findByTestId('clinic-name-input');
  await screen.findByTestId('team-table');
  await screen.findAllByTestId('price-row');
}

describe('ClinicSettingsPage', { timeout: 20000 }, () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });
  beforeEach(() => {
    calls = { clinicPatches: [], staffPatches: [], deactivated: [], prices: [], passwords: [] };
    current = structuredClone(clinic);
    letterheadSaves = [];
    templates = [];
    server.use(
      handleGetLetterhead(() =>
        HttpResponse.json({
          clinicName: 'North Paws',
          addressLines: ['Bulevar 1'],
          phone: '+381 21 000',
          email: 'hello@test.com',
          website: '',
          accentColor: '#1f6b62',
          footer: '',
          hasLogo: false,
        }),
      ),
      handleSaveLetterhead(async ({ request }) => {
        const body = (await request.json()) as LetterheadBody;
        letterheadSaves.push(body);
        return HttpResponse.json({ ...body, hasLogo: false });
      }),
      handleReplaceLetterheadLogo(() => problem(415, 'Logo must be PNG or JPEG')),
      handleListTemplates(() => HttpResponse.json(templates)),
      handleCreateTemplate(async ({ request }) => {
        const body = (await request.json()) as TemplateBody;
        const created = {
          intro: '',
          closing: '',
          isDefault: false,
          ...body,
          id: 't0000000-0000-4000-8000-000000000001',
          clinicId: clinic.id,
        };
        templates = [created];
        return HttpResponse.json(created, { status: 201 });
      }),
      handleUpdateTemplate(async ({ request }) => {
        const body = (await request.json()) as Partial<TemplateBody>;
        templates = templates.map((t) => ({ ...t, ...body }));
        return HttpResponse.json(templates[0]);
      }),
      handleDeleteTemplate(() => {
        templates = [];
        return new HttpResponse(null, { status: 204 });
      }),
      handlePreviewTemplatePdf(() =>
        HttpResponse.arrayBuffer(new TextEncoder().encode('%PDF-1.7').buffer, {
          headers: { 'Content-Type': 'application/pdf' },
        }),
      ),
      handleGetClinic(() => HttpResponse.json(current)),
      handleUpdateClinic(async ({ request }) => {
        const body = (await request.json()) as UpdateClinicBody;
        calls.clinicPatches.push(body);
        current = { ...current, ...body } as Clinic;
        return HttpResponse.json(current);
      }),
      handleListClinicTeam(() => HttpResponse.json(team)),
      handleUpdateStaffMember(async ({ request, params }) => {
        const body = await request.json();
        calls.staffPatches.push({ userId: String(params['userId']), body });
        return HttpResponse.json({ ...team[0], ...(body as object) });
      }),
      handleDeactivateStaffMember(({ params }) => {
        calls.deactivated.push(String(params['userId']));
        return HttpResponse.json({ ...team[0], isActive: false });
      }),
      handleGetPriceList(() => HttpResponse.json(priceList)),
      handleReplacePriceList(async ({ request }) => {
        const body = await request.json();
        calls.prices.push(body.items ?? []);
        return HttpResponse.json({ ...priceList, items: body.items ?? [] });
      }),
      handleChangePassword(async ({ request }) => {
        calls.passwords.push(await request.json());
        return HttpResponse.json({ accessToken: 'renewed', user: managerUser });
      }),
    );
  });

  it('shows a plain vet read-only clinic fields, no team or price actions, but an editable profile', async () => {
    renderAs(vetUser);
    await sectionLoaded();
    expect(screen.getByTestId('clinic-name-input')).toBeDisabled();
    expect(screen.getByTestId('clinic-address-input')).toBeDisabled();
    expect(screen.getByTestId('clinic-slug-input')).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Monday open' })).toBeDisabled();
    expect(
      within(screen.getByTestId('section-general')).getByText('Only a clinic manager can change these.'),
    ).toBeInTheDocument();
    expect(
      within(await screen.findByTestId('section-letterhead')).getByText(
        'Only a clinic manager can change these.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('add-vet-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('add-price-button')).not.toBeInTheDocument();
    for (const input of within(screen.getByTestId('section-prices')).getAllByLabelText('Code'))
      expect(input).toBeDisabled();
    expect(await screen.findByTestId('profile-name-input')).toBeEnabled();
    expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument();
  });

  it('lets a manager edit the clinic and the save bar patches only the changed fields', async () => {
    const { user } = renderAs(managerUser);
    await sectionLoaded();
    const name = screen.getByTestId('clinic-name-input');
    expect(name).toBeEnabled();
    await user.clear(name);
    await user.type(name, '  North Paws Centar  ');
    expect(await screen.findByTestId('save-bar')).toHaveTextContent('Unsaved changes');
    await user.click(screen.getByTestId('save-bar-save'));
    await waitFor(() => expect(calls.clinicPatches).toEqual([{ name: 'North Paws Centar' }]));
    await waitFor(() => expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument());
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(screen.getByTestId('clinic-name-input')).toHaveValue('North Paws Centar');
  });

  it(
    'lets a manager save the letterhead and manage PDF templates with a preview',
    { timeout: 45_000 },
    async () => {
      URL.createObjectURL = vi.fn(() => 'blob:preview');
      URL.revokeObjectURL = vi.fn();
      setSession('tok', managerUser);
      const { user } = renderRoute(<ClinicSettingsPage />);
      const letterhead = await screen.findByTestId('section-letterhead');
      const phone = within(letterhead).getByTestId('letterhead-phone-input');
      await user.clear(phone);
      await user.type(phone, '+381 21 999');
      await user.clear(within(letterhead).getByTestId('letterhead-accent-input'));
      await user.type(within(letterhead).getByTestId('letterhead-accent-input'), 'red');
      await user.click(await screen.findByTestId('save-bar-save'));
      expect(await within(letterhead).findByText('Not in the expected format')).toBeInTheDocument();
      await user.clear(within(letterhead).getByTestId('letterhead-accent-input'));
      await user.type(within(letterhead).getByTestId('letterhead-accent-input'), '#aa3300');
      await user.click(screen.getByTestId('save-bar-save'));
      await waitFor(() => expect(letterheadSaves).toHaveLength(1));
      expect(letterheadSaves[0]).toMatchObject({
        phone: '+381 21 999',
        accentColor: '#aa3300',
        addressLines: ['Bulevar 1'],
      });
      await user.click(within(letterhead).getByTestId('upload-logo-button'));
      expect(await screen.findByTestId('upload-sheet')).toHaveTextContent('Clinic logo');
      await user.click(screen.getByTestId('upload-close'));
      await waitFor(() => expect(screen.queryByTestId('upload-sheet')).not.toBeInTheDocument());

      const section = screen.getByTestId('section-templates');
      expect(await within(section).findByTestId('templates-empty')).toBeInTheDocument();
      await user.click(within(section).getByTestId('new-template-button'));
      const sheet = await screen.findByTestId('template-sheet');
      await user.type(within(sheet).getByTestId('template-name-input'), 'Friendly report');
      await user.click(within(sheet).getByLabelText('Lab results'));
      await user.click(within(sheet).getByTestId('template-default-switch'));
      await user.click(within(sheet).getByTestId('save-template-button'));
      expect(await within(section).findByText('Friendly report')).toBeInTheDocument();
      expect(templates[0]).toMatchObject({ kind: 'visit_report', isDefault: true });
      expect(templates[0]?.sections).not.toContain('labs');
      await user.click(within(section).getByTestId('template-preview-button'));
      expect(await screen.findByTestId('file-viewer')).toBeInTheDocument();
      await user.click(screen.getByTestId('viewer-close'));
      await waitFor(() => expect(screen.queryByTestId('file-viewer')).not.toBeInTheDocument());
      await user.click(within(section).getByTestId('edit-template-button'));
      const edit = await screen.findByTestId('template-sheet');
      await user.clear(within(edit).getByTestId('template-name-input'));
      await user.type(within(edit).getByTestId('template-name-input'), 'Short report');
      await user.click(within(edit).getByTestId('save-template-button'));
      expect(await within(section).findByText('Short report')).toBeInTheDocument();
      await user.click(within(section).getByTestId('delete-template-button'));
      await user.click(await screen.findByRole('button', { name: 'Delete' }));
      expect(await within(section).findByTestId('templates-empty')).toBeInTheDocument();
    },
  );

  it('saves opening hours as a full week with closed days as null', async () => {
    const { user } = renderAs(managerUser);
    await sectionLoaded();
    await user.click(screen.getByRole('switch', { name: 'Sunday open' }));
    await user.click(screen.getByRole('switch', { name: 'Saturday open' }));
    expect(within(screen.getByTestId('hours-sat')).getByText('Closed')).toBeInTheDocument();
    await user.click(await screen.findByTestId('save-bar-save'));
    await waitFor(() => expect(calls.clinicPatches).toHaveLength(1));
    expect(calls.clinicPatches[0]).toEqual({
      openingHours: {
        ...clinic.openingHours,
        sat: null,
        sun: { open: '09:00', close: '17:00' },
      },
    });
  });

  it('refuses hours that close before they open', async () => {
    const { user } = renderAs(managerUser);
    await sectionLoaded();
    const closes = screen.getByLabelText('Monday closes');
    fireEvent.change(closes, { target: { value: '07:00' } });
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByText('Closes before it opens')).toBeInTheDocument();
    expect(calls.clinicPatches).toEqual([]);
    expect(screen.getByTestId('save-bar')).toHaveTextContent('Some changes could not be saved');
  });

  it('discard puts every dirty section back to the saved values', async () => {
    const { user } = renderAs(managerUser);
    await sectionLoaded();
    await user.type(screen.getByTestId('clinic-address-input'), ' 2');
    await user.click(screen.getByRole('switch', { name: 'Sunday open' }));
    await user.click(await screen.findByTestId('save-bar-discard'));
    await waitFor(() => expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument());
    expect(screen.getByTestId('clinic-address-input')).toHaveValue(clinic.address);
    expect(screen.getByRole('switch', { name: 'Sunday open' })).not.toBeChecked();
    expect(calls.clinicPatches).toEqual([]);
  });

  it('keeps the bar and shows the server field error when the new portal address is taken', async () => {
    server.use(
      handleUpdateClinic(() =>
        problem(409, 'Slug taken', [{ path: 'slug', message: 'That address is taken' }]),
      ),
    );
    const { user } = renderAs(managerUser);
    await sectionLoaded();
    const slug = screen.getByTestId('clinic-slug-input');
    await user.clear(slug);
    await user.type(slug, 'south-paws');
    expect(screen.getByTestId('copy-portal-link')).toBeDisabled();
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByText('That address is taken')).toBeInTheDocument();
    expect(screen.getByTestId('save-bar')).toHaveTextContent('Some changes could not be saved');
  });

  it('shows a root error when the server rejects without field details', async () => {
    server.use(handleUpdateClinic(() => problem(403, 'Not your clinic')));
    const { user } = renderAs(managerUser);
    await sectionLoaded();
    await user.type(screen.getByTestId('clinic-name-input'), 'x');
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByText('Not your clinic')).toBeInTheDocument();
  });

  it('validates the portal address format before saving', async () => {
    const { user } = renderAs(managerUser);
    await sectionLoaded();
    const slug = screen.getByTestId('clinic-slug-input');
    await user.clear(slug);
    await user.type(slug, 'Bad Slug');
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByText('Not in the expected format')).toBeInTheDocument();
    expect(calls.clinicPatches).toEqual([]);
  });

  it('replaces the price list with trimmed upper-case codes and cents', async () => {
    const { user } = renderAs(managerUser, 'documents');
    await sectionLoaded();
    await user.click(screen.getByTestId('add-price-button'));
    const rows = screen.getAllByTestId('price-row');
    expect(rows).toHaveLength(3);
    const added = within(rows[2]!);
    await user.type(added.getByLabelText('Code'), ' xray ');
    await user.type(added.getByLabelText('Item'), 'X-ray');
    const price = added.getByLabelText('Price');
    await user.clear(price);
    await user.type(price, '42.5');
    await user.click(within(rows[1]!).getByRole('button', { name: 'Remove item' }));
    await user.click(await screen.findByTestId('save-bar-save'));
    await waitFor(() => expect(calls.prices).toHaveLength(1));
    expect(calls.prices[0]).toEqual([
      { code: 'EXAM', name: 'General examination', unitPriceCents: 3500 },
      { code: 'XRAY', name: 'X-ray', unitPriceCents: 4250 },
    ]);
  });

  it('rejects duplicate price codes', async () => {
    const { user } = renderAs(managerUser, 'documents');
    await sectionLoaded();
    await user.click(screen.getByTestId('add-price-button'));
    const added = within(screen.getAllByTestId('price-row')[2]!);
    await user.type(added.getByLabelText('Code'), 'exam');
    await user.type(added.getByLabelText('Item'), 'Again');
    await user.click(await screen.findByTestId('save-bar-save'));
    expect((await screen.findAllByText('Codes must be unique')).length).toBeGreaterThan(0);
    expect(calls.prices).toEqual([]);
  });

  it('saves the vet profile name through the staff endpoint', async () => {
    const { user } = renderAs(vetUser, 'account');
    await sectionLoaded();
    const name = await screen.findByTestId('profile-name-input');
    await user.clear(name);
    await user.type(name, ' Dr Ann James ');
    await user.click(await screen.findByTestId('save-bar-save'));
    await waitFor(() =>
      expect(calls.staffPatches).toEqual([
        { userId: vetUser.id, body: { displayName: 'Dr Ann James', specialties: ['general'] } },
      ]),
    );
  });

  it('sorts the team by manager and status', async () => {
    const { user, router } = renderAs(managerUser, 'team');
    await sectionLoaded();
    for (const header of ['Manager', 'Status']) {
      const column = within(screen.getByTestId('team-table')).getByRole('columnheader', { name: header });
      await user.click(within(column).getByRole('button'));
      expect(router.state.location.search).toContain(`${header.toLowerCase()}%3Aasc`);
    }
  });

  it('lets a manager promote a colleague and deactivate them after confirming', async () => {
    const { user } = renderAs(managerUser, 'team');
    await sectionLoaded();
    const rows = screen.getAllByTestId('team-row');
    expect(rows.map((r) => within(r).getAllByRole('cell')[0]!.textContent)).toEqual([
      expect.stringContaining('Dr Ann Vet'),
      expect.stringContaining('Dr Mark Manager'),
      expect.stringContaining('Dr Old Timer'),
    ]);
    expect(within(rows[1]!).getByText('You')).toBeInTheDocument();
    expect(within(rows[2]!).getByTestId('manager-switch').querySelector('input')).toBeDisabled();
    await user.click(screen.getByRole('switch', { name: 'Dr Ann Vet is a manager' }));
    await waitFor(() =>
      expect(calls.staffPatches).toEqual([{ userId: vetUser.id, body: { isManager: true } }]),
    );
    await user.click(screen.getByRole('button', { name: 'Actions for Dr Ann Vet' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Deactivate' }));
    expect(await screen.findByText('Deactivate Dr Ann Vet?')).toBeInTheDocument();
    await user.click(screen.getByTestId('confirm-button'));
    await waitFor(() => expect(calls.deactivated).toEqual([vetUser.id]));
    expect(screen.queryByRole('button', { name: 'Actions for Dr Mark Manager' })).not.toBeInTheDocument();
  });

  it('shows why a manager role change failed', async () => {
    server.use(handleUpdateStaffMember(() => problem(403, 'Keep at least one manager')));
    const { user } = renderAs(managerUser, 'team');
    await sectionLoaded();
    await user.click(screen.getByRole('switch', { name: 'Dr Ann Vet is a manager' }));
    expect(await screen.findByTestId('team-role-error')).toHaveTextContent('Keep at least one manager');
  });

  it('changes the password after validating the repeat and reports server errors', async () => {
    const { user } = renderAs(vetUser, 'account');
    await sectionLoaded();
    const section = within(screen.getByTestId('section-password'));
    await user.type(section.getByLabelText('Current password'), 'old-pass');
    await user.type(section.getByLabelText('New password'), 'short');
    await user.type(section.getByLabelText('Repeat new password'), 'other');
    await user.click(section.getByRole('button', { name: 'Change password' }));
    expect(await section.findByText('At least 10 characters')).toBeInTheDocument();
    expect(section.getByText('Does not match')).toBeInTheDocument();
    await user.clear(section.getByLabelText('New password'));
    await user.type(section.getByLabelText('New password'), 'quiet-harbor-lamp-73');
    await user.clear(section.getByLabelText('Repeat new password'));
    await user.type(section.getByLabelText('Repeat new password'), 'quiet-harbor-lamp-73');
    await user.click(section.getByRole('button', { name: 'Change password' }));
    expect(await section.findByText('Password changed')).toBeInTheDocument();
    expect(calls.passwords).toEqual([{ currentPassword: 'old-pass', newPassword: 'quiet-harbor-lamp-73' }]);
    expect(section.getByLabelText('Current password')).toHaveValue('');
    server.use(
      handleChangePassword(() =>
        problem(400, 'Invalid', [{ path: 'currentPassword', message: 'Wrong password' }]),
      ),
    );
    await user.type(section.getByLabelText('Current password'), 'nope-nope');
    await user.type(section.getByLabelText('New password'), 'quiet-harbor-lamp-73');
    await user.type(section.getByLabelText('Repeat new password'), 'quiet-harbor-lamp-73');
    await user.click(section.getByRole('button', { name: 'Change password' }));
    expect(await section.findByText('Wrong password')).toBeInTheDocument();
  });

  it('offers a retry when the clinic cannot be loaded', async () => {
    let fail = true;
    server.use(handleGetClinic(() => (fail ? problem(500, 'down') : HttpResponse.json(current))));
    const { user } = renderAs(vetUser);
    expect(await screen.findByText('Settings could not be loaded.')).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByTestId('clinic-name-input')).toBeInTheDocument();
  });
});
