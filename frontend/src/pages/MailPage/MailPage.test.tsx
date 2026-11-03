import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, getAuthState, setSession } from '../../auth/store';
import { mailItems, mailMessage } from '../../test-utils/campaign-fixtures';
import { ownerUser, vetUser } from '../../test-utils/fixtures';
import { setPhone } from '../../test-utils/media';
import { server } from '../../test-utils/msw';
import { LocationProbe, renderRoute } from '../../test-utils/router';
import { MAIL_POLL_MS } from '../../api/hooks/useMailbox';
import { MailPage } from './MailPage';

function renderMail(route = '/mail') {
  const element = (
    <>
      <MailPage />
      <LocationProbe />
    </>
  );
  return renderRoute(null, {
    route,
    routes: [
      { path: '/mail', element },
      { path: '/mail/login', element: <LocationProbe /> },
      { path: '/mail/:messageId', element },
      { path: '*', element: <LocationProbe /> },
    ],
    userOptions: { delay: null },
  });
}

describe('MailPage', () => {
  let listCalls = 0;
  let opened: string[] = [];
  let loggedOut = 0;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    listCalls = 0;
    opened = [];
    loggedOut = 0;
    document.title = 'Pet Portal';
    setSession('tok', ownerUser);
    server.use(
      http.get('/api/campaigns/v1/mailbox', () => {
        listCalls++;
        return HttpResponse.json({ items: mailItems });
      }),
      http.get('/api/campaigns/v1/mailbox/:id', ({ params }) => {
        opened.push(String(params['id']));
        return params['id'] === 'mail-1'
          ? HttpResponse.json(mailMessage)
          : params['id'] === 'mail-2'
            ? HttpResponse.json({
                ...mailMessage,
                id: 'mail-2',
                subject: 'Your visit is confirmed',
                html: '',
              })
            : HttpResponse.json({ title: 'Not found' }, { status: 404 });
      }),
      http.post('/api/v1/auth/logout', () => {
        loggedOut++;
        return HttpResponse.json({ ok: true });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('lists the mail with unread messages in bold and their count in the title', async () => {
    renderMail();
    const items = await screen.findAllByTestId('mail-item');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveAttribute('data-unread', 'true');
    expect(items[0]).toHaveClass('unread');
    expect(items[1]).not.toHaveClass('unread');
    expect(items[0]).toHaveAttribute('href', '/mail/mail-1');
    await waitFor(() => expect(document.title).toBe('(1) Mail · Pet Portal'));
    expect(screen.getByTestId('mail-address')).toHaveTextContent(ownerUser.email);
    expect(screen.getByText('Choose a message to read it.')).toBeInTheDocument();
    expect(screen.getByTestId('mail-portal-link')).toHaveAttribute('href', '/portal/north-paws/home');
  });

  it('opens a message in a sandboxed frame whose links open in a new tab and marks it read', async () => {
    const { user } = renderMail();
    await user.click((await screen.findAllByTestId('mail-item'))[0]!);
    const frame = await screen.findByTestId('mail-frame');
    expect(frame).toHaveAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
    expect(frame.getAttribute('srcdoc')).toContain('<head><base target="_blank"></head>');
    expect(frame).toHaveAttribute('title', 'Message: Time for a vaccination check');
    expect(screen.getByTestId('mail-subject')).toHaveTextContent('Time for a vaccination check');
    expect(screen.getByText(/To mia@example.com/)).toBeInTheDocument();
    expect(opened).toEqual(['mail-1']);
    await waitFor(() => expect(screen.getAllByTestId('mail-item')[0]).not.toHaveClass('unread'));
    await waitFor(() => expect(document.title).toBe('Mail · Pet Portal'));
  });

  it('shows the plain text when a message has no HTML and says when a message is not there', async () => {
    renderMail('/mail/mail-2');
    expect(await screen.findByTestId('mail-text')).toHaveTextContent('A vaccination is due.');
    cleanup();
    renderMail('/mail/missing');
    expect(await screen.findByText('This message is not in your mailbox.')).toBeInTheDocument();
  });

  it('shows the list, then the message with a way back on a phone', async () => {
    setPhone(true);
    const { user } = renderMail();
    await user.click((await screen.findAllByTestId('mail-item'))[0]!);
    expect(await screen.findByTestId('mail-frame')).toBeInTheDocument();
    expect(screen.queryByTestId('mail-list')).not.toBeInTheDocument();
    expect(screen.getByTestId('mail-portal-link')).toHaveTextContent('Portal');
    await user.click(screen.getByTestId('mail-back'));
    expect(await screen.findByTestId('mail-list')).toBeInTheDocument();
    expect(screen.queryByTestId('mail-message')).not.toBeInTheDocument();
  });

  it('refreshes on demand and every 30 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { user } = renderMail();
    await screen.findAllByTestId('mail-item');
    expect(listCalls).toBe(1);
    await user.click(screen.getByTestId('mail-refresh'));
    await waitFor(() => expect(listCalls).toBe(2));
    await vi.advanceTimersByTimeAsync(MAIL_POLL_MS + 100);
    await waitFor(() => expect(listCalls).toBe(3));
  });

  it('explains that clinic mail and campaigns arrive here when the mailbox is empty', async () => {
    server.use(http.get('/api/campaigns/v1/mailbox', () => HttpResponse.json({ items: [] })));
    renderMail();
    expect(await screen.findByTestId('mail-empty')).toHaveTextContent(/Email from your clinic/);
    expect(screen.getByTestId('mail-empty')).toHaveTextContent(/news/);
  });

  it('offers a retry when the mailbox cannot be loaded', async () => {
    server.use(
      http.get('/api/campaigns/v1/mailbox', () => HttpResponse.json({ title: 'x' }, { status: 502 })),
    );
    renderMail();
    expect(await screen.findByText('Your mail could not be loaded.')).toBeInTheDocument();
  });

  it('signs an owner out to the mail login of their clinic', async () => {
    const { user } = renderMail();
    await user.click(await screen.findByTestId('mail-sign-out'));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/mail/login?clinic=north-paws'),
    );
    expect(getAuthState().status).toBe('anonymous');
    expect(loggedOut).toBe(1);
  });

  it('sends a visitor who is not signed in to the mail login', async () => {
    clearSession();
    renderMail();
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/mail/login'));
  });

  it('shows the demo banner without its mail button in a demo session', async () => {
    setSession('tok', { ...vetUser, demo: true });
    server.use(
      http.get('/api/v1/demo/session', () =>
        HttpResponse.json({
          clinicName: 'Riverside Vets',
          clinicSlug: 'demo-01',
          expiresAt: '2026-06-15T12:00:00.000Z',
          resetsAt: '2026-06-16T03:00:00.000Z',
          aiCallsLeft: 10,
          aiExhausted: false,
          tutorial: { vet: 'finished' },
        }),
      ),
    );
    renderMail();
    const banner = await screen.findByTestId('demo-banner');
    expect(within(banner).queryByTestId('demo-mail-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('mail-portal-link')).toHaveAttribute('href', '/clinic/today');
  });
});
