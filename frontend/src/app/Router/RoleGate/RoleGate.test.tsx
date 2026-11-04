import { screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../auth/store';
import { server } from '../../../test-utils/msw';
import { renderWithProviders } from '../../../test-utils/render';
import { RoleGate } from './RoleGate';
import { handleLogOut, handleSwitchRole } from '../../../api/generated/portal/msw.gen';

const owner = {
  id: 'u1',
  email: 'o@x',
  role: 'owner' as const,
  roles: ['owner' as const],
  displayName: 'Mia',
  clinicId: 'c1',
  clinicSlug: 'north-paws',
  isManager: false,
  phone: null,
  preferences: { timeZone: null, dateOrder: null, hourCycle: null },
  demo: false,
};

function renderAt(route: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/portal/:clinicSlug">
        <Route index element={<div data-testid="login">login</div>} />
        <Route element={<RoleGate role="owner" />}>
          <Route path="pets" element={<div data-testid="pets">pets</div>} />
          <Route path="home" element={<div data-testid="home">home</div>} />
        </Route>
      </Route>
      <Route path="/clinic" element={<RoleGate role="vet" />}>
        <Route path="schedule" element={<div data-testid="schedule">schedule</div>} />
      </Route>
      <Route path="/" element={<div data-testid="clinic-login">clinic login</div>} />
      <Route path="/admin" element={<RoleGate role="admin" />}>
        <Route path="clinics" element={<div data-testid="admin">admin</div>} />
      </Route>
      <Route path="/admin/login" element={<div data-testid="admin-login">admin login</div>} />
    </Routes>,
    { route },
  );
}

describe('RoleGate', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());
  beforeEach(() => clearSession());

  it('renders the child route for the right role and clinic', () => {
    setSession('tok', owner);
    renderAt('/portal/north-paws/pets');
    expect(screen.getByTestId('pets')).toBeInTheDocument();
  });

  it('redirects an anonymous user to the portal login', () => {
    renderAt('/portal/north-paws/pets');
    expect(screen.getByTestId('login')).toBeInTheDocument();
  });

  it('redirects an anonymous admin visitor to /admin/login', () => {
    renderAt('/admin/clinics');
    expect(screen.getByTestId('admin-login')).toBeInTheDocument();
  });

  it('redirects a user with the wrong role to their own home', () => {
    setSession('tok', owner);
    renderAt('/clinic/schedule');
    expect(screen.getByTestId('home')).toBeInTheDocument();
  });

  it("logs out and redirects when the URL's clinic is not the token's clinic", async () => {
    let logoutCalls = 0;
    server.use(
      handleLogOut(() => {
        logoutCalls++;
        return HttpResponse.json({ ok: true });
      }),
    );
    setSession('tok', owner);
    renderAt('/portal/south-tails/pets');
    await waitFor(() => expect(screen.getByTestId('login')).toBeInTheDocument());
    expect(logoutCalls).toBe(1);
    expect(screen.queryByTestId('pets')).not.toBeInTheDocument();
  });

  it('switches a vet who is also an admin into the admin role when they open an admin page', async () => {
    server.use(
      handleSwitchRole(() =>
        HttpResponse.json({
          accessToken: 'admin',
          user: { ...owner, role: 'admin', roles: ['vet', 'admin'], clinicSlug: null },
        }),
      ),
    );
    setSession('tok', { ...owner, role: 'vet', roles: ['vet', 'admin'] });
    renderAt('/admin/clinics');
    expect(await screen.findByTestId('admin')).toBeInTheDocument();
  });

  it('logs out when the role switch is refused', async () => {
    server.use(
      handleSwitchRole(() =>
        HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'no' } }, { status: 403 }),
      ),
      handleLogOut(() => HttpResponse.json({ ok: true })),
    );
    setSession('tok', { ...owner, role: 'vet', roles: ['vet', 'admin'] });
    renderAt('/admin/clinics');
    expect(await screen.findByTestId('admin-login')).toBeInTheDocument();
  });
});
