import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Administrator } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { adminUser, clinic } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { AdministratorsPage } from './AdministratorsPage';
import {
  handleAddAdministrator,
  handleListAdministrators,
  handleListAllClinics,
  handleRemoveAdministrator,
} from '../../../../api/generated/portal/msw.gen';

const root: Administrator = {
  id: adminUser.id,
  displayName: 'Platform Admin',
  email: 'admin@test.com',
  clinicId: null,
};
const ann: Administrator = {
  id: '33333333-3333-4333-8333-333333333333',
  displayName: 'Dr. Ann James',
  email: 'ann.james@test.com',
  clinicId: clinic.id,
};

describe('AdministratorsPage', () => {
  let list: Administrator[];
  let granted: unknown[];
  let revoked: string[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', adminUser);
    list = [root];
    granted = [];
    revoked = [];
    server.use(
      handleListAllClinics(() => HttpResponse.json([clinic])),
      handleListAdministrators(() => HttpResponse.json(list)),
      handleAddAdministrator(async ({ request }) => {
        const body = (await request.json()) as { email: string };
        granted.push(body);
        if (body.email === 'nobody@test.com')
          return HttpResponse.json(
            {
              error: {
                code: 'VALIDATION_ERROR',
                message: 'No active vet with this email',
                details: [{ path: 'email', message: 'Not an active vet' }],
              },
            },
            { status: 400 },
          );
        list = [root, ann];
        return HttpResponse.json(ann, { status: 201 });
      }),
      handleRemoveAdministrator(({ params }) => {
        revoked.push(String(params['id']));
        list = [root];
        return HttpResponse.json(list);
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('adds a vet by email, shows their clinic, and removes their access after confirming', async () => {
    const { user } = renderRoute(<AdministratorsPage />);
    await screen.findByTestId('administrators-table');
    expect(screen.queryByTestId('revoke-admin-button')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('grant-admin-button'));
    await user.type(screen.getByTestId('admin-email-input'), 'nobody@test.com');
    await user.click(screen.getByTestId('save-admin-button'));
    expect(await screen.findByText('Not an active vet')).toBeInTheDocument();
    await user.clear(screen.getByTestId('admin-email-input'));
    await user.type(screen.getByTestId('admin-email-input'), 'ann.james@test.com');
    await user.click(screen.getByTestId('save-admin-button'));
    await waitFor(() => expect(screen.getAllByTestId('administrator-item')).toHaveLength(2));
    const annRow = screen
      .getAllByTestId('administrator-item')
      .find((row) => row.textContent?.includes('Ann'))!;
    expect(within(annRow).getByText(clinic.name)).toBeInTheDocument();
    await user.click(within(annRow).getByTestId('revoke-admin-button'));
    await user.click(await screen.findByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.getAllByTestId('administrator-item')).toHaveLength(1));
    expect(revoked).toEqual([ann.id]);
    expect(granted).toHaveLength(2);
  });
});
