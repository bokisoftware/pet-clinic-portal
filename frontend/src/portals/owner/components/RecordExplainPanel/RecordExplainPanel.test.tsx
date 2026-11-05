import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { ownerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { maxRecords } from '../../../../test-utils/owner-fixtures';
import { renderWithProviders } from '../../../../test-utils/render';
import { RecordExplainPanel } from './RecordExplainPanel';
import { handleGetRecordExplanation } from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';

const visit = maxRecords.find((r) => r.kind === 'visit')!;

describe('RecordExplainPanel', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => setSession('tok', ownerUser));
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('loads the explanation for the record, keeps the vet line, and closes', async () => {
    const seen: string[] = [];
    server.use(
      handleGetRecordExplanation(({ params }) => {
        seen.push(`${String(params['id'])}/${String(params['recordId'])}`);
        return HttpResponse.json({ text: 'Tartar is a hard deposit on the teeth.\nAsk your vet.' });
      }),
    );
    const onClose = vi.fn();
    renderWithProviders(<RecordExplainPanel record={visit} onClose={onClose} />);
    expect(screen.getByTestId('explain-loading')).toBeInTheDocument();
    expect(await screen.findByTestId('explain-text')).toHaveTextContent(
      'Tartar is a hard deposit on the teeth.',
    );
    expect(seen).toEqual([`${visit.petId}/${visit.id}`]);
    expect(screen.getByTestId('explain-note')).toHaveTextContent('Your vet is the one to ask');
    expect(screen.getByRole('region', { name: 'Visit explained' })).toBeInTheDocument();
    expect(screen.queryByTestId('demo-warning')).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByTestId('explain-close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows the api error with a retry and no extra demo line in a demo session', async () => {
    setSession('tok', { ...ownerUser, demo: true });
    let calls = 0;
    server.use(
      handleGetRecordExplanation(() => {
        calls += 1;
        return calls === 1 ? problem(502, 'The model is busy') : HttpResponse.json({ text: 'Fine now.' });
      }),
    );
    renderWithProviders(<RecordExplainPanel record={visit} onClose={vi.fn()} />);
    expect(await screen.findByTestId('explain-error')).toHaveTextContent('The model is busy');
    expect(screen.queryByTestId('demo-warning')).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByTestId('explain-text')).toHaveTextContent('Fine now.');
  });
});
