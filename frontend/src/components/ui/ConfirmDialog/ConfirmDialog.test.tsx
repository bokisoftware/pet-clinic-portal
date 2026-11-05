import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { problemBody } from '../../../test-utils/problems';
import { ConfirmDialog } from '.';

describe('ConfirmDialog', () => {
  it('asks with its title and message and calls the confirm handler', async () => {
    const onConfirm = vi.fn();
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
    expect(screen.queryByTestId('confirm-error')).not.toBeInTheDocument();
  });

  it('shows the detail of a failed confirmation and a generic line for anything else', () => {
    const props = { open: true, title: 'Archive Max?', onConfirm: vi.fn(), onClose: vi.fn() };
    const { rerender } = render(
      <ConfirmDialog {...props} error={problemBody(409, 'Max has open invoices')} />,
    );
    expect(screen.getByTestId('confirm-error')).toHaveTextContent('Max has open invoices');
    rerender(<ConfirmDialog {...props} error={new Error('offline')} />);
    expect(screen.getByTestId('confirm-error')).toHaveTextContent('That did not work. Try again.');
    rerender(<ConfirmDialog {...props} error={null} />);
    expect(screen.queryByTestId('confirm-error')).not.toBeInTheDocument();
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
