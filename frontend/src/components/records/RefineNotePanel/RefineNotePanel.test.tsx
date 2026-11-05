import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { handleRefineNotes } from '../../../api/generated/msw.gen';
import { useRefineNotes } from '../../../lib/useRefineNotes';
import { server } from '../../../test-utils/msw';
import { problem } from '../../../test-utils/problems';
import { renderWithProviders } from '../../../test-utils/render';
import { RefineNotePanel } from './RefineNotePanel';

const onAccept = vi.fn();
const onClose = vi.fn();

function Harness() {
  const refine = useRefineNotes('66666666-6666-4666-8666-666666666666');
  return (
    <>
      <button onClick={() => refine.start('bar eating')}>Start</button>
      <RefineNotePanel refine={refine} onAccept={onAccept} onClose={onClose} />
    </>
  );
}

describe('RefineNotePanel', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    vi.clearAllMocks();
  });

  it('shows the refined note, re-asks in SOAP, lets the vet edit and accept it', async () => {
    const asked: string[] = [];
    server.use(
      handleRefineNotes(async ({ request }) => {
        const body = await request.json();
        asked.push(body.format);
        return HttpResponse.json({ refined: `${body.format}: ${body.notes}` });
      }),
    );
    renderWithProviders(<Harness />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Start' }));
    expect(await screen.findByTestId('refined-note-input')).toHaveValue('prose: bar eating');
    await user.click(screen.getByTestId('refine-format-soap'));
    await waitFor(() => expect(screen.getByTestId('refined-note-input')).toHaveValue('soap: bar eating'));
    expect(asked).toEqual(['prose', 'soap']);
    await user.type(screen.getByTestId('refined-note-input'), ' ok');
    await user.click(screen.getByTestId('refine-accept'));
    expect(onAccept).toHaveBeenCalledWith('soap: bar eating ok');
  });

  it('shows the error with a retry, and keeps the original on Keep mine', async () => {
    server.use(
      handleRefineNotes(() => problem(502, 'The model is busy'), { once: true }),
      handleRefineNotes(() => new HttpResponse('boom', { status: 500 }), { once: true }),
      handleRefineNotes({ body: { refined: 'Fine.' } }),
    );
    renderWithProviders(<Harness />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Start' }));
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
