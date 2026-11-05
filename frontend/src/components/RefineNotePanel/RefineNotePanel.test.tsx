import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/apiError';
import { renderWithProviders } from '../../test-utils/render';
import { RefineNotePanel } from './RefineNotePanel';

describe('RefineNotePanel', () => {
  afterEach(cleanup);

  it('shows the refined note, re-asks in SOAP, lets the vet edit and accept it', async () => {
    const refine = vi.fn(async (notes: string, format: string) => `${format}: ${notes}`);
    const onAccept = vi.fn();
    renderWithProviders(
      <RefineNotePanel source="bar eating" refine={refine} onAccept={onAccept} onClose={vi.fn()} />,
    );
    const user = userEvent.setup();
    expect(await screen.findByTestId('refined-note-input')).toHaveValue('prose: bar eating');
    await user.click(screen.getByTestId('refine-format-soap'));
    await waitFor(() => expect(screen.getByTestId('refined-note-input')).toHaveValue('soap: bar eating'));
    expect(refine).toHaveBeenLastCalledWith('bar eating', 'soap');
    await user.type(screen.getByTestId('refined-note-input'), ' ok');
    await user.click(screen.getByTestId('refine-accept'));
    expect(onAccept).toHaveBeenCalledWith('soap: bar eating ok');
  });

  it('shows the error with a retry, and keeps the original on Keep mine', async () => {
    const refine = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(502, 'UPSTREAM', 'The model is busy'))
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce('Fine.');
    const onClose = vi.fn();
    renderWithProviders(<RefineNotePanel source="x" refine={refine} onAccept={vi.fn()} onClose={onClose} />);
    const user = userEvent.setup();
    expect(await screen.findByTestId('refine-error')).toHaveTextContent('The model is busy');
    expect(screen.getByTestId('refine-accept')).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('The notes could not be refined.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByTestId('refined-note-input')).toHaveValue('Fine.');
    await user.click(screen.getByTestId('refine-keep-mine'));
    expect(onClose).toHaveBeenCalled();
  });
});
