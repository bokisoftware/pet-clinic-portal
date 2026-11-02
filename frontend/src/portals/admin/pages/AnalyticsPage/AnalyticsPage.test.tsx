import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { adminClinics, answer, northPaws } from '../../../../test-utils/admin-fixtures';
import { adminUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { AnalyticsPage } from './AnalyticsPage';

type AskBody = { question: string; clinicId?: string };

function renderPage(route = '/admin/analytics') {
  return renderRoute(<AnalyticsPage />, { path: '/admin/analytics', route });
}

describe('AnalyticsPage', () => {
  let asked: AskBody[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    asked = [];
    setSession('tok', adminUser);
    server.use(
      http.get('/api/v1/admin/clinics', () => HttpResponse.json(adminClinics)),
      http.post('/api/v1/admin/ask', async ({ request }) => {
        asked.push((await request.json()) as AskBody);
        return HttpResponse.json(answer);
      }),
    );
  });
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('asks a typed question across all clinics and shows the answer with its lookups', async () => {
    const { user } = renderPage();
    const input = screen.getByTestId('analytics-question-input');
    expect(screen.getByTestId('analytics-ask-button')).toBeDisabled();
    await user.type(input, '  How many completed?  ');
    await user.click(screen.getByTestId('analytics-ask-button'));
    const entry = await screen.findByTestId('analytics-entry');
    expect(await within(entry).findByTestId('analytics-answer')).toHaveTextContent(answer.answer);
    expect(within(entry).getByTestId('analytics-question')).toHaveTextContent('How many completed?');
    expect(entry).toHaveTextContent('All clinics');
    expect(asked).toEqual([{ question: 'How many completed?' }]);
    expect(input).toHaveValue('');

    const toggle = within(entry).getByTestId('analytics-trace-toggle');
    expect(toggle).toHaveTextContent('2 lookups');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const calls = within(entry).getAllByTestId('analytics-tool-call');
    expect(calls[0]).toHaveTextContent('Count appointments');
    expect(calls[0]).toHaveTextContent('clinic id: North Paws');
    expect(calls[0]).toHaveTextContent('status: completed');
    expect(calls[0]).toHaveTextContent('count: 42');
    expect(calls[1]).toHaveTextContent('no filters');
    expect(calls[1]).toHaveTextContent('rate: 12.5%');
  });

  it('scopes questions to the clinic chosen in the filter', async () => {
    const { user } = renderPage(`/admin/analytics?clinic=${toShortId(northPaws.id)}`);
    await waitFor(() =>
      expect(screen.getByTestId('analytics-clinic-filter')).toHaveTextContent('Clinic: North Paws'),
    );
    await user.click(screen.getAllByTestId('analytics-suggestion')[0]!);
    const entry = await screen.findByTestId('analytics-entry');
    expect(entry).toHaveTextContent('North Paws');
    await within(entry).findByTestId('analytics-answer');
    expect(asked).toEqual([
      { question: 'How many appointments were completed this month?', clinicId: northPaws.id },
    ]);
  });

  it('sends with Enter but not with Shift+Enter', async () => {
    const { user } = renderPage();
    const input = screen.getByTestId('analytics-question-input');
    await user.type(input, 'First line{Shift>}{Enter}{/Shift}');
    expect(asked).toEqual([]);
    await user.type(input, 'second{Enter}');
    await screen.findByTestId('analytics-answer');
    expect(asked).toEqual([{ question: 'First line\nsecond' }]);
  });

  it('puts newer answers on top and shows a single lookup in the singular', async () => {
    server.use(
      http.post('/api/v1/admin/ask', async ({ request }) => {
        const body = (await request.json()) as AskBody;
        return HttpResponse.json({
          answer: `Answer to ${body.question}`,
          toolCalls: body.question === 'B' ? [answer.toolCalls[0]!] : [],
        });
      }),
    );
    const { user } = renderPage();
    const input = screen.getByTestId('analytics-question-input');
    await user.type(input, 'A{Enter}');
    await screen.findByText('Answer to A');
    await user.type(input, 'B{Enter}');
    await screen.findByText('Answer to B');
    const entries = screen.getAllByTestId('analytics-entry');
    expect(entries[0]).toHaveTextContent('Answer to B');
    expect(within(entries[0]!).getByTestId('analytics-trace-toggle')).toHaveTextContent('1 lookup');
    expect(within(entries[1]!).queryByTestId('analytics-trace-toggle')).not.toBeInTheDocument();
  });

  it('drops the pending entry and shows the error when the question fails', async () => {
    server.use(
      http.post('/api/v1/admin/ask', () =>
        HttpResponse.json(
          { error: { code: 'ASSISTANT_UNAVAILABLE', message: 'The analytics model is offline' } },
          { status: 503 },
        ),
      ),
    );
    const { user } = renderPage();
    const input = screen.getByTestId('analytics-question-input');
    await user.type(input, 'Anything?{Enter}');
    expect(await screen.findByTestId('analytics-error')).toHaveTextContent('The analytics model is offline');
    expect(screen.queryByTestId('analytics-entry')).not.toBeInTheDocument();
    expect(input).toHaveValue('Anything?');
    await user.click(within(screen.getByTestId('analytics-error')).getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('analytics-error')).not.toBeInTheDocument();
  });
});
