import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, getAuthState } from '../../auth/store';
import { clinic, ownerUser } from '../../test-utils/fixtures';
import { server } from '../../test-utils/msw';
import { LocationProbe, renderRoute } from '../../test-utils/router';
import { ActivatePage } from './ActivatePage';
import { handleActivateAccount, handleGetClinic } from '../../api/generated/portal/msw.gen';

function renderActivate(search: string) {
  return renderRoute(null, {
    route: `/portal/north-paws/activate${search}`,
    routes: [
      { path: '/portal/:clinicSlug/activate', element: <ActivatePage /> },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

describe('ActivatePage', () => {
  let bodies: unknown[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    bodies = [];
    server.use(
      handleGetClinic(() => HttpResponse.json(clinic)),
      handleActivateAccount(async ({ request }) => {
        const body = (await request.json()) as { token: string };
        bodies.push(body);
        if (body.token !== 'good-token')
          return HttpResponse.json(
            { error: { code: 'VALIDATION_ERROR', message: 'This invite link is no longer valid' } },
            { status: 400 },
          );
        return HttpResponse.json({ accessToken: 'tok', user: ownerUser });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('sets the password, logs the client in and opens their portal', async () => {
    const { user } = renderActivate('?token=good-token');
    await user.type(await screen.findByTestId('password-input'), 'Passw0rd!');
    await user.click(screen.getByTestId('activate-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/portal/north-paws/home'));
    expect(bodies).toEqual([{ token: 'good-token', password: 'Passw0rd!' }]);
    expect(getAuthState().user?.email).toBe(ownerUser.email);
  });

  it('checks the password length and shows an expired link', async () => {
    const { user } = renderActivate('?token=old-token');
    await user.type(await screen.findByTestId('password-input'), 'short');
    await user.click(screen.getByTestId('activate-button'));
    expect(await screen.findByText('At least 8 characters')).toBeInTheDocument();
    await user.type(screen.getByTestId('password-input'), '-but-longer');
    await user.click(screen.getByTestId('activate-button'));
    expect(await screen.findByTestId('activate-error')).toHaveTextContent('no longer valid');
  });

  it('explains a link without a token', async () => {
    renderActivate('');
    expect(await screen.findByTestId('activate-error')).toHaveTextContent('incomplete');
    expect(screen.queryByTestId('password-input')).not.toBeInTheDocument();
  });
});
