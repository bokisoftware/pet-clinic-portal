import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { problemBody } from '../../../../test-utils/problems';
import { renderRoute } from '../../../../test-utils/router';
import { ClientInviteDialog } from './ClientInviteDialog';
import type { Props } from './ClientInviteDialog.types';

const LINK = 'http://localhost:3000/portal/north-paws/activate?token=abc';

describe('ClientInviteDialog', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  function renderDialog(props: Partial<Props> = {}) {
    const onCopied = vi.fn();
    const view = renderRoute(
      <ClientInviteDialog
        open
        ownerName="Mia Owner"
        link={LINK}
        pending={false}
        error={null}
        onClose={vi.fn()}
        onCopied={onCopied}
        {...props}
      />,
    );
    return { ...view, onCopied };
  }

  it('shows the link and copies it', async () => {
    const { user, onCopied } = renderDialog();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    expect(screen.getByTestId('invite-link-input')).toHaveValue(LINK);
    await user.click(screen.getByTestId('copy-invite-button'));
    await waitFor(() => expect(onCopied).toHaveBeenCalledTimes(1));
    expect(writeText).toHaveBeenCalledWith(LINK);
  });

  it('tells the vet to copy by hand when the clipboard refuses', async () => {
    const { user, onCopied } = renderDialog();
    const writeText = vi.fn().mockRejectedValue(new Error('no'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await user.click(screen.getByTestId('copy-invite-button'));
    expect(await screen.findByTestId('invite-copy-failed')).toBeInTheDocument();
    expect(onCopied).not.toHaveBeenCalled();
  });

  it('shows the reason when no link can be made', () => {
    renderDialog({ link: null, error: problemBody(409, 'This client already uses the portal') });
    expect(screen.getByTestId('invite-error')).toHaveTextContent('already uses the portal');
    expect(screen.getByTestId('copy-invite-button')).toBeDisabled();
  });
});
