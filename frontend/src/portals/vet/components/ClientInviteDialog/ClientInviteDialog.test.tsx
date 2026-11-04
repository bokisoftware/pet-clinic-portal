import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { vetUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { OWNER_ID } from '../../../../test-utils/vet-fixtures';
import { ClientInviteDialog } from './ClientInviteDialog';
import { handleCreateClientInvite } from '../../../../api/generated/portal/msw.gen';

const PATH = '/portal/north-paws/activate?token=abc';

describe('ClientInviteDialog', () => {
  let invites: string[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', vetUser);
    invites = [];
    server.use(
      handleCreateClientInvite(({ params }) => {
        invites.push(String(params.id));
        return HttpResponse.json({ path: PATH, expiresAt: '2026-06-22T10:00:00.000Z' });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.restoreAllMocks();
  });

  function renderDialog() {
    const onCopied = vi.fn();
    const view = renderRoute(
      <ClientInviteDialog
        open
        ownerId={OWNER_ID}
        ownerName="Mia Owner"
        onClose={vi.fn()}
        onCopied={onCopied}
      />,
    );
    return { ...view, onCopied };
  }

  it('creates a link for the client and copies it', async () => {
    const { user, onCopied } = renderDialog();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const input = await screen.findByTestId('invite-link-input');
    expect(input).toHaveValue(`${window.location.origin}${PATH}`);
    expect(invites).toEqual([OWNER_ID]);
    await user.click(screen.getByTestId('copy-invite-button'));
    await waitFor(() => expect(onCopied).toHaveBeenCalledTimes(1));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}${PATH}`);
  });

  it('tells the vet to copy by hand when the clipboard refuses', async () => {
    const { user, onCopied } = renderDialog();
    const writeText = vi.fn().mockRejectedValue(new Error('no'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await screen.findByTestId('invite-link-input');
    await user.click(screen.getByTestId('copy-invite-button'));
    expect(await screen.findByTestId('invite-copy-failed')).toBeInTheDocument();
    expect(onCopied).not.toHaveBeenCalled();
  });

  it('shows the reason when no link can be made', async () => {
    server.use(
      handleCreateClientInvite(() =>
        HttpResponse.json(
          { error: { code: 'CONFLICT', message: 'This client already uses the portal' } },
          { status: 409 },
        ),
      ),
    );
    renderDialog();
    expect(await screen.findByTestId('invite-error')).toHaveTextContent('already uses the portal');
    expect(screen.getByTestId('copy-invite-button')).toBeDisabled();
  });
});
