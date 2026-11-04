import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Me } from '../../../../api/generated/portal';
import { clearSession, getAuthState, setSession } from '../../../../auth/store';
import { clinic, ownerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { AccountPage } from './AccountPage';
import {
  handleChangePassword,
  handleGetClinic,
  handleGetMe,
  handleUpdateMe,
} from '../../../../api/generated/portal/msw.gen';

const renderAccount = () =>
  renderRoute(<AccountPage />, { path: '/portal/:clinicSlug/account', route: '/portal/north-paws/account' });

const fieldError = (path: string, message: string, status = 400) =>
  HttpResponse.json(
    { error: { code: 'VALIDATION', message: 'Invalid', details: [{ path, message }] } },
    { status },
  );

describe('owner AccountPage', { timeout: 20_000 }, () => {
  let me: Me;
  let patches: unknown[];
  let passwords: unknown[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', ownerUser);
    me = { ...ownerUser };
    patches = [];
    passwords = [];
    server.use(
      handleGetClinic(() => HttpResponse.json(clinic)),
      handleGetMe(() => HttpResponse.json(me)),
      handleUpdateMe(async ({ request }) => {
        const body = (await request.json()) as Partial<Me>;
        patches.push(body);
        me = { ...me, ...body };
        return HttpResponse.json(me);
      }),
      handleChangePassword(async ({ request }) => {
        passwords.push(await request.json());
        return HttpResponse.json({ accessToken: 'renewed', user: me });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('offers a time zone that defaults to the clinic time', async () => {
    renderRoute(<AccountPage />, {
      path: '/portal/:clinicSlug/account',
      route: '/portal/north-paws/account',
    });
    await waitFor(() =>
      expect(screen.getByTestId('regional-timezone-input')).toHaveValue(`Clinic time (${clinic.timezone})`),
    );
  });

  it('shows the profile with a read-only email and no save bar until something changes', async () => {
    renderAccount();
    expect(await screen.findByTestId('display-name-input')).toHaveValue('Mia Owner');
    expect(screen.getByTestId('phone-input')).toHaveValue(ownerUser.phone);
    expect(screen.getByTestId('account-email')).toBeDisabled();
    expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument();
  });

  it('saves trimmed profile changes from the save bar and updates the session', async () => {
    const { user } = renderAccount();
    const name = await screen.findByTestId('display-name-input');
    await user.clear(name);
    await user.type(name, '  Mia Walker ');
    await user.click(await screen.findByTestId('save-bar-save'));
    await waitFor(() => expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument());
    expect(patches).toEqual([{ displayName: 'Mia Walker', phone: ownerUser.phone }]);
    expect(getAuthState().user?.displayName).toBe('Mia Walker');
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  it('requires name and phone and keeps the bar with a failure message', async () => {
    const { user } = renderAccount();
    await user.clear(await screen.findByTestId('phone-input'));
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByText('Required')).toBeInTheDocument();
    expect(screen.getByTestId('save-bar')).toHaveTextContent('Some changes could not be saved');
    expect(patches).toEqual([]);
  });

  it('discarding restores the saved values', async () => {
    const { user } = renderAccount();
    const phone = await screen.findByTestId('phone-input');
    await user.type(phone, '9');
    await user.click(await screen.findByTestId('save-bar-discard'));
    expect(phone).toHaveValue(ownerUser.phone);
    await waitFor(() => expect(screen.queryByTestId('save-bar')).not.toBeInTheDocument());
  });

  it('puts server field errors on the field and other failures in an alert', async () => {
    let attempt = 0;
    server.use(
      handleUpdateMe(() => {
        attempt++;
        return attempt === 1
          ? fieldError('phone', 'Not a phone number')
          : HttpResponse.json(
              { error: { code: 'INTERNAL', message: 'Profile service down' } },
              { status: 500 },
            );
      }),
    );
    const { user } = renderAccount();
    await user.type(await screen.findByTestId('phone-input'), 'x');
    await user.click(await screen.findByTestId('save-bar-save'));
    expect(await screen.findByText('Not a phone number')).toBeInTheDocument();
    await user.click(screen.getByTestId('save-bar-save'));
    expect(await screen.findByTestId('profile-error')).toHaveTextContent('Profile service down');
  });

  it('checks the new password locally before sending it', async () => {
    const { user } = renderAccount();
    expect(await screen.findByTestId('change-password-button')).toBeDisabled();
    await user.type(screen.getByTestId('current-password-input'), 'Passw0rd!');
    await user.type(screen.getByTestId('new-password-input'), 'short');
    await user.type(screen.getByTestId('confirm-password-input'), 'other');
    await user.click(screen.getByTestId('change-password-button'));
    expect(screen.getByText('At least 8 characters')).toBeInTheDocument();
    expect(screen.getByText('Does not match')).toBeInTheDocument();
    expect(passwords).toEqual([]);
  });

  it('changes the password and clears the fields', async () => {
    const { user } = renderAccount();
    await user.type(await screen.findByTestId('current-password-input'), 'Passw0rd!');
    await user.type(screen.getByTestId('new-password-input'), 'N3wPassw0rd!');
    await user.type(screen.getByTestId('confirm-password-input'), 'N3wPassw0rd!');
    await user.click(screen.getByTestId('change-password-button'));
    expect(await screen.findByTestId('password-result')).toHaveTextContent('Password changed');
    expect(passwords).toEqual([{ currentPassword: 'Passw0rd!', newPassword: 'N3wPassw0rd!' }]);
    expect(screen.getByTestId('current-password-input')).toHaveValue('');
  });

  it('shows a wrong current password on the field and other failures as a message', async () => {
    let attempt = 0;
    server.use(
      handleChangePassword(() => {
        attempt++;
        return attempt === 1
          ? fieldError('currentPassword', 'Current password is wrong')
          : HttpResponse.json(
              { error: { code: 'RATE_LIMITED', message: 'Too many attempts' } },
              { status: 429 },
            );
      }),
    );
    const { user } = renderAccount();
    await user.type(await screen.findByTestId('current-password-input'), 'nope');
    await user.type(screen.getByTestId('new-password-input'), 'N3wPassw0rd!');
    await user.type(screen.getByTestId('confirm-password-input'), 'N3wPassw0rd!');
    await user.click(screen.getByTestId('change-password-button'));
    expect(await screen.findByText('Current password is wrong')).toBeInTheDocument();
    await user.click(screen.getByTestId('change-password-button'));
    expect(await screen.findByTestId('password-result')).toHaveTextContent('Too many attempts');
  });

  it('offers a retry when the account cannot be loaded', async () => {
    server.use(handleGetMe(() => HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status: 500 })));
    renderAccount();
    expect(await screen.findByText('Your account could not be loaded.')).toBeInTheDocument();
  });
});
