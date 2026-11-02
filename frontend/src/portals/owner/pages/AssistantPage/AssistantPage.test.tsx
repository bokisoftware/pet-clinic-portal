import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AssistantReply } from '../../../../api/types';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { ownerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import {
  maxPet,
  ownerData,
  ownerHandlers,
  pepperPet,
  type OwnerData,
} from '../../../../test-utils/owner-fixtures';
import { LocationProbe, renderRoute } from '../../../../test-utils/router';
import { AssistantPage } from './AssistantPage';

function renderAssistant(search = '') {
  return renderRoute(null, {
    route: `/portal/north-paws/assistant${search}`,
    routes: [
      { path: '/portal/:clinicSlug/assistant', element: <AssistantPage /> },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

const reply: AssistantReply = {
  answer: 'Ear scratching is often an infection. Book a check.',
  citations: [
    { articleId: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', label: 'Ear infections in dogs' },
    { recordId: '99999999-9999-4999-8999-999999999994', label: 'Visit 2 May' },
  ],
  suggestedAppointment: { urgency: 'soon', durationMinutes: 60 },
};

describe('owner AssistantPage', { timeout: 20_000 }, () => {
  let data: OwnerData;
  let asked: { petId: string; body: unknown }[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', ownerUser);
    data = ownerData();
    asked = [];
    server.use(
      http.post('/api/v1/pets/:id/assistant', async ({ params, request }) => {
        asked.push({ petId: String(params['id']), body: await request.json() });
        return HttpResponse.json(reply);
      }),
      ...ownerHandlers(data),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('asks about the first pet, sends earlier turns as history and links record citations', async () => {
    const { user } = renderAssistant();
    await user.type(await screen.findByTestId('assistant-question-input'), 'Why does he scratch?');
    await user.click(screen.getByTestId('assistant-send-button'));
    expect(await screen.findByTestId('assistant-answer')).toHaveTextContent('Ear scratching');
    await user.type(screen.getByTestId('assistant-question-input'), 'Is it urgent?');
    await user.click(screen.getByTestId('assistant-send-button'));
    await waitFor(() => expect(screen.getAllByTestId('assistant-answer')).toHaveLength(2));
    expect(asked[0]).toEqual({ petId: maxPet.id, body: { question: 'Why does he scratch?', history: [] } });
    expect(asked[1]?.body).toEqual({
      question: 'Is it urgent?',
      history: [{ question: 'Why does he scratch?', answer: reply.answer }],
    });
    const recordLink = screen.getAllByRole('link', { name: /Visit 2 May/ })[0];
    expect(recordLink).toHaveAttribute('href', `/portal/north-paws/pets/${toShortId(maxPet.id)}?tab=records`);
  });

  it('books the suggested visit with its length for the chosen pet', async () => {
    const { user } = renderAssistant(`?petId=${toShortId(pepperPet.id)}`);
    const options = await screen.findAllByTestId('assistant-pet-option');
    expect(options[1]).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getAllByTestId('assistant-suggestion')[0]!);
    await user.click(await screen.findByTestId('book-suggested-button'));
    expect(screen.getByTestId('location')).toHaveTextContent(
      `/portal/north-paws/appointments/new?petId=${toShortId(pepperPet.id)}&duration=60`,
    );
    expect(asked[0]?.petId).toBe(pepperPet.id);
  });

  it('keeps a separate conversation per pet', async () => {
    const { user } = renderAssistant();
    await user.type(await screen.findByTestId('assistant-question-input'), 'Hello');
    await user.click(screen.getByTestId('assistant-send-button'));
    await screen.findByTestId('assistant-answer');
    const options = screen.getAllByTestId('assistant-pet-option');
    await user.click(options[1]!);
    expect(screen.queryByTestId('assistant-answer')).not.toBeInTheDocument();
    await user.click(options[0]!);
    expect(
      within(screen.getByTestId('assistant-messages')).getByTestId('assistant-answer'),
    ).toBeInTheDocument();
  });

  it('shows the error from a failed question', async () => {
    server.use(
      http.post('/api/v1/pets/:id/assistant', () =>
        HttpResponse.json(
          { error: { code: 'UNAVAILABLE', message: 'Assistant is resting' } },
          { status: 503 },
        ),
      ),
    );
    const { user } = renderAssistant();
    await user.type(await screen.findByTestId('assistant-question-input'), 'Hello');
    await user.click(screen.getByTestId('assistant-send-button'));
    expect(await screen.findByTestId('assistant-error')).toHaveTextContent('Assistant is resting');
  });

  it('asks to add a pet when there is none', async () => {
    data.pets = [];
    renderAssistant();
    expect(await screen.findByTestId('assistant-no-pets')).toHaveAttribute('href', '/portal/north-paws/pets');
  });

  it('offers a retry when pets fail to load', async () => {
    server.use(
      http.get('/api/v1/pets', () =>
        HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status: 500 }),
      ),
    );
    renderAssistant();
    expect(await screen.findByText('Your pets could not be loaded.')).toBeInTheDocument();
  });
});
