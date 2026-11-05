import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import { ConfirmDialog } from '.';

describe('ConfirmDialog', () => {
  it('awaits the confirm handler and shows no error on success', async () => {
    let finish: () => void = () => undefined;
    const onConfirm = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(
      <ConfirmDialog
        open
        title="Archive Max?"
        message="Max will be hidden."
        confirmLabel="Archive"
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Archive Max?' })).toBeInTheDocument();
    expect(screen.getByText('Max will be hidden.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() => expect(screen.queryByTestId('confirm-error')).not.toBeInTheDocument());
  });

  it('shows the API error message when confirming fails', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new ApiError(409, 'CONFLICT', 'Max has open invoices'));
    render(<ConfirmDialog open title="Archive Max?" onConfirm={onConfirm} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByTestId('confirm-error')).toHaveTextContent('Max has open invoices');
  });

  it('shows a generic error for unknown failures and clears it on reopen', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new Error('offline'));
    const props = { title: 'Delete?', onConfirm, onClose: vi.fn() };
    const { rerender } = render(<ConfirmDialog open {...props} />);
    await userEvent.click(screen.getByTestId('confirm-button'));
    expect(await screen.findByTestId('confirm-error')).toHaveTextContent('That did not work. Try again.');
    rerender(<ConfirmDialog open={false} {...props} />);
    rerender(<ConfirmDialog open {...props} />);
    await waitFor(() => expect(screen.queryByTestId('confirm-error')).not.toBeInTheDocument());
  });

  it('cancel closes, and busy disables both buttons', async () => {
    const onClose = vi.fn();
    const { rerender } = render(<ConfirmDialog open title="Delete?" onConfirm={vi.fn()} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    rerender(<ConfirmDialog open busy title="Delete?" onConfirm={vi.fn()} onClose={onClose} />);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByTestId('confirm-button')).toBeDisabled();
  });
});
