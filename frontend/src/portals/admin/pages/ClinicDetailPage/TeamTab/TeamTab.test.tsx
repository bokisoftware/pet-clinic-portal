import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { CreateStaffMemberBody, UpdateStaffMemberBody } from '../../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../../auth/store';
import { northPaws, southTails, team, vetAnn } from '../../../../../test-utils/admin-fixtures';
import { adminUser } from '../../../../../test-utils/fixtures';
import { setPhone } from '../../../../../test-utils/media';
import { server } from '../../../../../test-utils/msw';
import { renderRoute } from '../../../../../test-utils/router';
import { TeamTab } from './TeamTab';
import {
  handleCreateStaffMember,
  handleDeactivateStaffMember,
  handleListClinicTeam,
  handleUpdateStaffMember,
} from '../../../../../api/generated/portal/msw.gen';

type Call = { method: string; userId?: string; body?: unknown };

function names() {
  return screen.getAllByTestId('staff-name').map((node) => node.textContent);
}

function rowOf(name: string) {
  const row = screen.getAllByTestId('staff-item').find((node) => node.textContent?.includes(name));
  if (!row) throw new Error(`no row for ${name}`);
  return row;
}

describe('TeamTab', () => {
  let calls: Call[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    calls = [];
    setPhone(false);
    setSession('tok', adminUser);
    server.use(
      handleListClinicTeam(() => HttpResponse.json(team)),
      handleCreateStaffMember(async ({ request }) => {
        const body = (await request.json()) as CreateStaffMemberBody;
        calls.push({ method: 'create', body });
        return HttpResponse.json(
          { id: 'cccccccc-cccc-4ccc-8ccc-cccccccc0001', ...body, clinicId: northPaws.id, isActive: true },
          { status: 201 },
        );
      }),
      handleUpdateStaffMember(async ({ request, params }) => {
        const body = (await request.json()) as UpdateStaffMemberBody;
        calls.push({ method: 'update', userId: String(params['userId']), body });
        return HttpResponse.json({ ...vetAnn, ...body });
      }),
      handleDeactivateStaffMember(({ params }) => {
        calls.push({ method: 'deactivate', userId: String(params['userId']) });
        return HttpResponse.json({ ...vetAnn, isActive: false });
      }),
    );
  });
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('lists the team by name with role, specialties and status', async () => {
    renderRoute(<TeamTab clinic={northPaws} />, { userOptions: { delay: null } });
    await screen.findAllByTestId('staff-item');
    expect(names()).toEqual(['Dr Ann Vet', 'Dr George Former', 'Dr Mark Manager']);
    expect(within(rowOf('Ann')).getByTestId('staff-role')).toHaveTextContent('Vet');
    expect(rowOf('Ann')).toHaveTextContent('surgery, dentistry');
    expect(within(rowOf('Mark')).getByTestId('staff-role')).toHaveTextContent('Manager');
    expect(rowOf('Mark')).toHaveTextContent('–');
    expect(within(rowOf('George')).getByTestId('staff-status')).toHaveTextContent('inactive');
    expect(within(rowOf('George')).queryByTestId('staff-actions-button')).not.toBeInTheDocument();
  });

  it('filters by role and status and says when nothing matches', async () => {
    const { user } = renderRoute(<TeamTab clinic={northPaws} />, { userOptions: { delay: null } });
    await screen.findAllByTestId('staff-item');
    await user.click(screen.getByTestId('role-filter'));
    await user.click(screen.getByRole('menuitem', { name: 'Manager' }));
    expect(names()).toEqual(['Dr Mark Manager']);
    await user.click(screen.getByTestId('status-filter'));
    await user.click(screen.getByRole('menuitem', { name: 'Inactive' }));
    expect(await screen.findByTestId('team-table-empty')).toHaveTextContent('No vets match.');
    await user.click(screen.getByTestId('role-filter'));
    await user.click(screen.getByTestId('role-filter-all'));
    expect(names()).toEqual(['Dr George Former']);
  });

  it('says the clinic has no vets yet when the team is empty', async () => {
    server.use(handleListClinicTeam(() => HttpResponse.json([])));
    renderRoute(<TeamTab clinic={northPaws} />, { userOptions: { delay: null } });
    expect(await screen.findByTestId('team-table-empty')).toHaveTextContent('No vets yet.');
  });

  it('shows an error when the team cannot be loaded', async () => {
    server.use(
      handleListClinicTeam(() =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'boom' } }, { status: 500 }),
      ),
    );
    renderRoute(<TeamTab clinic={northPaws} />, { userOptions: { delay: null } });
    expect(await screen.findByText('The team could not be loaded.')).toBeInTheDocument();
  });

  it('adds a vet with the typed details', async () => {
    const { user } = renderRoute(<TeamTab clinic={northPaws} />, { userOptions: { delay: null } });
    await screen.findAllByTestId('staff-item');
    await user.click(screen.getByTestId('create-staff-button'));
    await user.type(screen.getByTestId('staff-name-input'), 'Dr Nancy New');
    await user.type(screen.getByTestId('staff-email-input'), 'nina@test.com');
    await user.type(screen.getByTestId('staff-password-input'), 'Passw0rd!long');
    await user.type(screen.getByTestId('staff-specialties-input'), 'exotics, birds');
    await user.click(screen.getByTestId('save-staff-button'));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toEqual({
      method: 'create',
      body: {
        displayName: 'Dr Nancy New',
        email: 'nina@test.com',
        password: 'Passw0rd!long',
        specialties: ['exotics', 'birds'],
        isManager: false,
      },
    });
  });

  it('cannot add vets to an inactive clinic', async () => {
    renderRoute(<TeamTab clinic={southTails} />);
    await screen.findAllByTestId('staff-item');
    expect(screen.getByTestId('create-staff-button')).toBeDisabled();
  });

  it('edits a vet’s name and specialties', async () => {
    const { user } = renderRoute(<TeamTab clinic={northPaws} />, { userOptions: { delay: null } });
    await screen.findAllByTestId('staff-item');
    await user.click(within(rowOf('Ann')).getByTestId('staff-actions-button'));
    await user.click(await screen.findByTestId('edit-staff-button'));
    const name = await screen.findByTestId('staff-name-input');
    expect(name).toHaveValue('Dr Ann Vet');
    await user.clear(name);
    await user.type(name, 'Dr Ann Baker');
    await user.click(screen.getByTestId('save-staff-button'));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toEqual({
      method: 'update',
      userId: vetAnn.id,
      body: { displayName: 'Dr Ann Baker', specialties: ['surgery', 'dentistry'] },
    });
  });

  it('promotes a vet to manager after confirming', async () => {
    const { user } = renderRoute(<TeamTab clinic={northPaws} />, { userOptions: { delay: null } });
    await screen.findAllByTestId('staff-item');
    await user.click(within(rowOf('Ann')).getByTestId('staff-actions-button'));
    expect(await screen.findByTestId('toggle-manager-button')).toHaveTextContent('Make manager');
    await user.click(screen.getByTestId('toggle-manager-button'));
    const dialog = await screen.findByTestId('manager-dialog');
    expect(dialog).toHaveTextContent('Make Dr Ann Vet a manager?');
    await user.click(within(dialog).getByTestId('confirm-button'));
    await waitFor(() =>
      expect(calls).toEqual([{ method: 'update', userId: vetAnn.id, body: { isManager: true } }]),
    );
    await waitFor(() => expect(screen.queryByTestId('manager-dialog')).not.toBeInTheDocument());
  });

  it('removing a manager shows the server error and keeps the dialog open', async () => {
    server.use(
      handleUpdateStaffMember(() =>
        HttpResponse.json(
          { error: { code: 'LAST_MANAGER', message: 'A clinic needs at least one manager' } },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderRoute(<TeamTab clinic={northPaws} />, { userOptions: { delay: null } });
    await screen.findAllByTestId('staff-item');
    await user.click(within(rowOf('Mark')).getByTestId('staff-actions-button'));
    await user.click(await screen.findByTestId('toggle-manager-button'));
    const dialog = await screen.findByTestId('manager-dialog');
    expect(dialog).toHaveTextContent('Remove Dr Mark Manager as manager?');
    await user.click(within(dialog).getByTestId('confirm-button'));
    expect(await within(dialog).findByTestId('confirm-error')).toHaveTextContent(
      'A clinic needs at least one manager',
    );
    await user.click(within(dialog).getByTestId('cancel-button'));
    await waitFor(() => expect(screen.queryByTestId('manager-dialog')).not.toBeInTheDocument());
  });

  it('deactivates a vet after confirming', async () => {
    const { user } = renderRoute(<TeamTab clinic={northPaws} />, { userOptions: { delay: null } });
    await screen.findAllByTestId('staff-item');
    await user.click(within(rowOf('Ann')).getByTestId('staff-actions-button'));
    await user.click(await screen.findByTestId('deactivate-staff-button'));
    const dialog = await screen.findByTestId('confirm-dialog');
    expect(dialog).toHaveTextContent('Deactivate Dr Ann Vet?');
    await user.click(within(dialog).getByTestId('confirm-button'));
    await waitFor(() => expect(calls).toEqual([{ method: 'deactivate', userId: vetAnn.id }]));
  });

  it('shows members as cards with their menu on a phone', async () => {
    setPhone(true);
    const { user } = renderRoute(<TeamTab clinic={northPaws} />, { userOptions: { delay: null } });
    const cards = await screen.findAllByTestId('staff-item');
    expect(cards[0]).toHaveTextContent('Vet · ann@test.com');
    await user.click(within(cards[0]!).getByTestId('staff-actions-button'));
    expect(await screen.findByTestId('edit-staff-button')).toBeInTheDocument();
  });
});
