import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, getAuthState, setSession } from '../../../auth/store';
import { clinic, ownerUser, vetUser } from '../../../test-utils/fixtures';
import { setPhone } from '../../../test-utils/media';
import { server } from '../../../test-utils/msw';
import { LocationProbe, renderRoute } from '../../../test-utils/router';

vi.mock('../../../realtime/socket', () => ({
  socket: { on: () => undefined, off: () => undefined, connected: false },
  connectSocket: () => undefined,
  disconnectSocket: () => undefined,
}));

import { AppShell } from '.';
import type { NavItem } from './AppShell.types';
import {
  handleGetDemoScenarioProgress,
  handleGetDemoSession,
  handleListDemoEvents,
  handleGetUnreadNotificationCount,
  handleListNotifications,
  handleLogOut,
  handleSaveDemoTutorial,
  handleSwitchDemoRole,
  handleSwitchRole,
} from '../../../api/generated/msw.gen';
import type { Props } from './AppShell.test.types';
import { problem } from '../../../test-utils/problems';

const nav: NavItem[] = [
  { to: '/clinic/today', label: 'Today', testId: 'nav-today', icon: <span>T</span> },
  { to: '/clinic/patients', label: 'Patients', testId: 'nav-patients', icon: <span>P</span> },
];

function renderShell(props: Props = {}) {
  return renderRoute(null, {
    route: props.route ?? '/clinic/today',
    routes: [
      {
        path: '/clinic',
        element: (
          <AppShell
            title="North Paws"
            portal="vet"
            nav={nav}
            clinic={props.withClinic === false ? undefined : clinic}
          />
        ),
        children: [
          { path: 'today', element: <p>Today page</p> },
          { path: 'patients', element: <p>Patients page</p> },
        ],
      },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

describe('AppShell', () => {
  let logoutCalls = 0;
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    logoutCalls = 0;
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-06-15T10:00:00Z') });
    setSession('tok', vetUser);
    server.use(
      handleListNotifications(() => HttpResponse.json({ items: [], nextCursor: null })),
      handleGetUnreadNotificationCount(() => HttpResponse.json({ count: 0 })),
      handleLogOut(() => {
        logoutCalls++;
        return HttpResponse.json({ ok: true });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    clearSession();
  });

  it('shows a sidebar with navigation, the user and the clinic footer on desktop', () => {
    renderShell();
    expect(screen.getByTestId('vet-shell')).toBeInTheDocument();
    const navigation = screen.getByRole('navigation', { name: 'Portal navigation' });
    expect(within(navigation).getByRole('link', { name: /Today/ })).toHaveClass('active');
    expect(screen.getByTestId('shell-user-name')).toHaveTextContent('Dr Ann Vet');
    expect(screen.getByText('Today page')).toBeInTheDocument();
    expect(screen.getByTestId('shell-footer')).toHaveTextContent('Bulevar 1, Novi Sad');
    expect(screen.getByTestId('footer-hours')).toHaveTextContent('Open today 08:00–17:00');
    expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument();
  });

  it('omits the footer without a clinic and navigates with the sidebar links', async () => {
    const { user } = renderShell({ withClinic: false });
    expect(screen.queryByTestId('shell-footer')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('nav-patients'));
    expect(screen.getByText('Patients page')).toBeInTheDocument();
  });

  it('switches a vet who is also an admin to the admin console', async () => {
    let requested: unknown;
    server.use(
      handleSwitchRole(async ({ request }) => {
        requested = await request.json();
        return HttpResponse.json({
          accessToken: 'admin-token',
          user: { ...vetUser, role: 'admin', roles: ['vet', 'admin'] },
        });
      }),
    );
    setSession('tok', { ...vetUser, roles: ['vet', 'admin'] });
    const { user } = renderShell();
    await user.click(screen.getByTestId('switch-role-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/admin/clinics'));
    expect(requested).toEqual({ role: 'admin' });
    expect(getAuthState().user?.role).toBe('admin');
  });

  it('says why the switch failed and stays where it is', async () => {
    server.use(handleSwitchRole(() => problem(403, 'This account does not have that role')));
    setSession('tok', { ...vetUser, roles: ['vet', 'admin'] });
    const { user } = renderShell();
    await user.click(screen.getByTestId('switch-role-button'));
    expect(await screen.findByTestId('switch-role-error')).toHaveTextContent(
      'This account does not have that role',
    );
    expect(screen.getByText('Today page')).toBeInTheDocument();
    expect(getAuthState().user?.role).toBe('vet');
    expect(screen.getByTestId('switch-role-button')).toBeEnabled();
  });

  it('offers no switch to an account with one role', () => {
    renderShell();
    expect(screen.queryByTestId('switch-role-button')).not.toBeInTheDocument();
  });

  it('logs out, ends the session and returns to the clinic login', async () => {
    const { user } = renderShell();
    await user.click(screen.getByRole('button', { name: 'Log out' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/));
    expect(getAuthState().status).toBe('anonymous');
    expect(logoutCalls).toBe(1);
  });

  it('sends an owner back to their clinic portal on logout', async () => {
    setSession('tok', ownerUser);
    const { user } = renderShell();
    await user.click(screen.getByTestId('logout-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/portal/north-paws'));
  });

  it('uses a top bar and a drawer menu on a phone that closes after navigating', async () => {
    setPhone(true);
    const { user } = renderShell();
    expect(screen.queryByRole('navigation', { name: 'Portal navigation' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const drawer = await screen.findByRole('presentation');
    await user.click(within(drawer).getByTestId('nav-patients'));
    expect(screen.getByText('Patients page')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('navigation', { name: 'Portal navigation' })).not.toBeInTheDocument(),
    );
  });

  it('shows the demo banner with AI requests left and switches to the pet owner in one click', async () => {
    let switched: unknown = null;
    setSession('tok', { ...vetUser, demo: true });
    server.use(
      handleGetDemoSession(() =>
        HttpResponse.json({
          clinicName: 'Riverside Vets',
          clinicSlug: 'demo-01',
          expiresAt: '2026-06-15T12:00:00.000Z',
          resetsAt: '2026-06-16T03:00:00.000Z',
          aiCallsLeft: 37,
          aiExhausted: false,
          tutorial: {},
        }),
      ),
      handleSwitchDemoRole(async ({ request }) => {
        switched = await request.json();
        return HttpResponse.json({
          accessToken: 'owner-tok',
          user: { ...ownerUser, clinicSlug: 'demo-01', demo: true },
        });
      }),
    );
    const { user } = renderShell();
    const banner = await screen.findByTestId('demo-banner');
    expect(banner).toHaveTextContent('Demo');
    expect(await within(banner).findByTestId('demo-ai-left')).toHaveTextContent('37 AI requests left');
    await user.click(within(banner).getByTestId('scenarios-button'));
    expect(await screen.findByTestId('help-tour')).toBeInTheDocument();
    expect(screen.getByTestId('help-scenarios')).toBeInTheDocument();
    expect(screen.getByTestId('help-how')).toHaveAttribute('href', '/demo/how-it-works');
    expect(screen.getByTestId('help-ai')).toHaveAttribute('href', '/demo/ai');
    await user.keyboard('{Escape}');
    expect(within(banner).getByTestId('demo-switch-button')).toHaveTextContent('Viewing as: Vet');
    await user.click(within(banner).getByTestId('demo-switch-button'));
    expect(screen.getByTestId('demo-role-admin')).toHaveTextContent('Admin console');
    await user.click(screen.getByTestId('demo-role-owner'));
    await waitFor(() => expect(switched).toEqual({ role: 'owner' }));
    await waitFor(() => expect(getAuthState().user?.role).toBe('owner'));
  });

  it('opens the guided scenarios, the events and the explainer from the demo help menu', async () => {
    setSession('tok', { ...vetUser, demo: true });
    server.use(
      handleGetDemoSession({
        body: {
          clinicName: 'Riverside Vets',
          clinicSlug: 'demo-01',
          expiresAt: '2026-06-15T12:00:00.000Z',
          resetsAt: '2026-06-16T03:00:00.000Z',
          aiCallsLeft: 40,
          aiExhausted: false,
          tutorial: { vet: 'skipped' },
        },
      }),
      handleGetDemoScenarioProgress({ body: {} }),
      handleListDemoEvents({ body: { items: [] } }),
    );
    const { user } = renderShell();
    const banner = await screen.findByTestId('demo-banner');
    await user.click(within(banner).getByTestId('scenarios-button'));
    await user.click(await screen.findByTestId('help-scenarios'));
    await user.click(await screen.findByTestId('scenarios-close'));
    await user.click(within(banner).getByTestId('scenarios-button'));
    await user.click(await screen.findByTestId('help-events'));
    await user.click(await screen.findByTestId('events-close'));
    await user.click(within(banner).getByTestId('scenarios-button'));
    await user.click(await screen.findByTestId('help-tour'));
    await user.click(within(banner).getByTestId('scenarios-button'));
    await user.click(await screen.findByTestId('help-ai'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/demo/ai'));
  });

  it('keeps the vet signed in and says so when switching to the owner fails', async () => {
    setSession('tok', { ...vetUser, demo: true });
    server.use(
      handleGetDemoSession(() =>
        HttpResponse.json({
          clinicName: 'Riverside Vets',
          clinicSlug: 'demo-01',
          expiresAt: '2026-06-15T12:00:00.000Z',
          resetsAt: '2026-06-16T03:00:00.000Z',
          aiCallsLeft: 0,
          aiExhausted: true,
          tutorial: { vet: 'skipped' },
        }),
      ),
      handleSwitchDemoRole(() => problem(503, 'Try later')),
    );
    const { user } = renderShell();
    const banner = await screen.findByTestId('demo-banner');
    expect(await within(banner).findByTestId('demo-ai-left')).toHaveTextContent('AI used up');
    await user.click(within(banner).getByTestId('demo-switch-button'));
    await user.click(screen.getByTestId('demo-role-admin'));
    expect(await within(banner).findByText(/Switching failed/)).toBeInTheDocument();
    expect(within(banner).getByTestId('demo-switch-button')).toBeEnabled();
    expect(getAuthState().user?.role).toBe('vet');
  });

  it('shows no demo banner outside demo sessions', () => {
    renderShell();
    expect(screen.queryByTestId('demo-banner')).not.toBeInTheDocument();
  });

  it('starts the portal tour on the first demo visit and remembers a skip on the server', async () => {
    let saved: unknown = null;
    setSession('tok', { ...vetUser, demo: true });
    server.use(
      handleGetDemoSession(() =>
        HttpResponse.json({
          clinicName: 'Riverside Vets',
          clinicSlug: 'demo-01',
          expiresAt: '2026-06-15T12:00:00.000Z',
          resetsAt: '2026-06-16T03:00:00.000Z',
          aiCallsLeft: 40,
          aiExhausted: false,
          tutorial: saved === null ? {} : { vet: 'skipped' },
        }),
      ),
      handleSaveDemoTutorial(async ({ request, params }) => {
        saved = { portal: params['portal'], body: await request.json() };
        return HttpResponse.json({ vet: 'skipped' });
      }),
    );
    const { user } = renderShell();
    expect(await screen.findByRole('dialog', { name: 'Welcome to the clinic portal' })).toBeInTheDocument();
    await user.click(screen.getByTestId('tour-skip'));
    await waitFor(() => expect(saved).toEqual({ portal: 'vet', body: { state: 'skipped' } }));
    expect(screen.queryByTestId('tour-card')).not.toBeInTheDocument();
  });
});
