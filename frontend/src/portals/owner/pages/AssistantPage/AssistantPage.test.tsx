import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type AssistantAnswer,
  type AssistantMessage,
  type AssistantMessageRole,
} from '../../../../api/generated';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../utils/ids';
import { ownerUser } from '../../../../testing/fixtures';
import { setPhone } from '../../../../testing/media';
import { server } from '../../../../testing/msw';
import { maxPet, ownerData, ownerHandlers, pepperPet } from '../../../../testing/owner-fixtures';
import type { OwnerData } from '../../../../testing/owner-fixtures';
import { LocationProbe, renderRoute } from '../../../../testing/router';
import { AssistantPage } from './AssistantPage';
import {
  handleAskAssistant,
  handleAskAssistantGenerally,
  handleDeleteAssistantConversation,
  handleGetAssistantConversation,
  handleListAssistantConversations,
  handleListPets,
} from '../../../../api/generated/msw.gen';
import { problem } from '../../../../testing/problems';
import type { AssistantConversation } from '../../../../api/generated';

export type Store = { conversations: AssistantConversation[]; messages: Record<string, AssistantMessage[]> };

export type AskedQuestion = { petId: string; body: unknown };

const BASE = '/portal/north-paws/assistant';
const OLD_ID = '77777777-7777-4777-8777-777777777771';
const PEPPER_ID = '77777777-7777-4777-8777-777777777772';
const NEW_ID = '77777777-7777-4777-8777-777777777773';

function renderAssistant(path = BASE) {
  return renderRoute(null, {
    route: path,
    routes: [
      { path: '/portal/:clinicSlug/assistant', element: <AssistantPage /> },
      { path: '/portal/:clinicSlug/assistant/:conversationId', element: <AssistantPage /> },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

const reply: Omit<AssistantAnswer, 'conversationId' | 'title'> = {
  answer: 'Ear scratching is often an infection. Book a check.',
  citations: [
    { articleId: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', label: 'Ear infections in dogs' },
    { recordId: '99999999-9999-4999-8999-999999999994', label: 'Visit 2 May' },
  ],
  suggestedAppointment: { urgency: 'soon', durationMinutes: 60 },
};

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

function message(
  id: string,
  role: AssistantMessageRole,
  content: string,
  over: Partial<AssistantMessage> = {},
): AssistantMessage {
  return { id, role, content, citations: [], createdAt: daysAgo(40), ...over };
}

function seededStore(): Store {
  return {
    conversations: [
      {
        id: PEPPER_ID,
        petId: pepperPet.id,
        title: 'Why is Pepper sneezing?',
        messageCount: 2,
        createdAt: daysAgo(1),
        updatedAt: daysAgo(0),
      },
      {
        id: OLD_ID,
        petId: maxPet.id,
        title: 'How often should Max be wormed?',
        messageCount: 2,
        createdAt: daysAgo(40),
        updatedAt: daysAgo(40),
      },
    ],
    messages: {
      [PEPPER_ID]: [
        message('m1', 'user', 'Why is Pepper sneezing?'),
        message('m2', 'assistant', 'Cats sneeze from dust. Book a check if it lasts.', {
          suggestedAppointment: { urgency: 'routine', durationMinutes: 30 },
        }),
      ],
      [OLD_ID]: [
        message('m3', 'user', 'How often should Max be wormed?'),
        message('m4', 'assistant', 'Every three months.', {
          citations: [{ recordId: '99999999-9999-4999-8999-999999999994', label: 'Visit 2 May' }],
        }),
      ],
    },
  };
}

describe('owner AssistantPage', { timeout: 20_000 }, () => {
  let data: OwnerData;
  let store: Store;
  let asked: AskedQuestion[];
  let deleted: string[];
  let opened: string[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  beforeEach(() => {
    setSession('tok', ownerUser);
    data = ownerData();
    store = { conversations: [], messages: {} };
    asked = [];
    deleted = [];
    opened = [];
    server.use(
      handleAskAssistant(async ({ params, request }) => {
        const body = await request.json();
        const petId = String(params['id']);
        asked.push({ petId, body });
        const id = body.conversationId ?? NEW_ID;
        let conversation = store.conversations.find((c) => c.id === id);
        if (!conversation) {
          conversation = {
            id,
            petId,
            title: body.question,
            messageCount: 0,
            createdAt: daysAgo(0),
            updatedAt: daysAgo(0),
          };
          store.conversations.unshift(conversation);
        }
        const thread = (store.messages[id] ??= []);
        thread.push(message(`${id}-${thread.length}`, 'user', body.question, { createdAt: daysAgo(0) }));
        thread.push(
          message(`${id}-${thread.length}`, 'assistant', reply.answer, {
            citations: reply.citations,
            ...(reply.suggestedAppointment ? { suggestedAppointment: reply.suggestedAppointment } : {}),
            createdAt: daysAgo(0),
          }),
        );
        conversation.messageCount = thread.length;
        return HttpResponse.json({ ...reply, conversationId: id, title: conversation.title });
      }),
      handleListAssistantConversations(({ request }) => {
        const petId = new URL(request.url).searchParams.get('petId');
        return HttpResponse.json(store.conversations.filter((c) => !petId || c.petId === petId));
      }),
      handleGetAssistantConversation(({ params }) => {
        opened.push(String(params['id']));
        const conversation = store.conversations.find((c) => c.id === params['id']);
        if (!conversation) return problem(404, 'Conversation not found');
        return HttpResponse.json({ conversation, messages: store.messages[conversation.id] ?? [] });
      }),
      handleDeleteAssistantConversation(({ params }) => {
        deleted.push(String(params['id']));
        store.conversations = store.conversations.filter((c) => c.id !== params['id']);
        return new HttpResponse(null, { status: 204 });
      }),
      ...ownerHandlers(data),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.unstubAllGlobals();
  });
  afterAll(() => server.close());

  it('the first question starts a chat in the URL; the follow-up sends only the question and the chat id', async () => {
    const { user, router } = renderAssistant(`${BASE}?petId=${toShortId(maxPet.id)}`);
    expect(await screen.findByTestId('assistant-history-empty')).toHaveTextContent('No chats yet');
    await user.type(await screen.findByTestId('assistant-question-input'), 'Why does he scratch?');
    await user.click(screen.getByTestId('assistant-send-button'));
    expect(await screen.findByTestId('assistant-answer')).toHaveTextContent('Ear scratching');
    await waitFor(() => expect(router.state.location.pathname).toBe(`${BASE}/${toShortId(NEW_ID)}`));
    const item = await screen.findByTestId('assistant-history-item');
    expect(item).toHaveTextContent('Why does he scratch?');
    expect(item).toHaveClass('Mui-selected');
    expect(screen.getByTestId('assistant-history-group')).toHaveTextContent('Today');

    await user.type(screen.getByTestId('assistant-question-input'), 'Is it urgent?');
    await user.click(screen.getByTestId('assistant-send-button'));
    await waitFor(() => expect(screen.getAllByTestId('assistant-answer')).toHaveLength(2));
    expect(asked).toEqual([
      { petId: maxPet.id, body: { question: 'Why does he scratch?' } },
      { petId: maxPet.id, body: { question: 'Is it urgent?', conversationId: NEW_ID } },
    ]);
    const recordLink = screen.getAllByRole('link', { name: /Visit 2 May/ })[0];
    expect(recordLink).toHaveAttribute('href', `/portal/north-paws/pets/${toShortId(maxPet.id)}?tab=records`);
  });

  it('a reload of a chat address restores the chat, its pet and the booking suggestion', async () => {
    store = seededStore();
    renderAssistant(`${BASE}/${toShortId(PEPPER_ID)}`);
    expect(await screen.findByTestId('assistant-answer')).toHaveTextContent('Cats sneeze from dust');
    expect(screen.getByTestId('assistant-question')).toHaveTextContent('Why is Pepper sneezing?');
    expect(screen.getByTestId('book-suggested-button')).toBeInTheDocument();
    const options = screen.getAllByTestId('assistant-pet-option');
    expect(options[1]).toHaveAttribute('aria-pressed', 'true');
    const items = await screen.findAllByTestId('assistant-history-item');
    expect(items.filter((item) => item.classList.contains('Mui-selected'))).toHaveLength(1);
    expect(items.find((item) => item.classList.contains('Mui-selected'))).toHaveTextContent(
      'Why is Pepper sneezing?',
    );
  });

  it('lists the chats of every pet grouped by age, names the pet and opens one', async () => {
    store = seededStore();
    store.conversations.push({
      ...store.conversations[1]!,
      id: '77777777-7777-4777-8777-777777777774',
      title: 'Is Max a healthy weight?',
      updatedAt: daysAgo(0),
    });
    store.conversations.reverse();
    const { user, router } = renderAssistant();
    await waitFor(() => expect(screen.getAllByTestId('assistant-history-item')).toHaveLength(3));
    const groups = screen.getAllByTestId('assistant-history-group');
    expect(groups[0]).toHaveTextContent('Today');
    expect(groups[0]).toHaveTextContent('Is Max a healthy weight?');
    expect(groups[1]).not.toHaveTextContent('Today');
    expect(groups[1]).toHaveTextContent('How often should Max be wormed?');
    const pepperChat = screen.getByText('Why is Pepper sneezing?').closest('[data-testid]');
    expect(pepperChat).toHaveTextContent(pepperPet.name);
    await user.click(screen.getByText('How often should Max be wormed?'));
    expect(await screen.findByTestId('assistant-answer')).toHaveTextContent('Every three months.');
    expect(router.state.location.pathname).toBe(`${BASE}/${toShortId(OLD_ID)}`);
  });

  it('New chat leaves the open chat for an empty one for the same pet', async () => {
    store = seededStore();
    const { user, router } = renderAssistant(`${BASE}/${toShortId(OLD_ID)}`);
    await screen.findByTestId('assistant-answer');
    await user.click(screen.getByTestId('assistant-new-chat'));
    await waitFor(() => expect(screen.queryByTestId('assistant-answer')).not.toBeInTheDocument());
    expect(screen.getAllByTestId('assistant-suggestion')).toHaveLength(3);
    expect(`${router.state.location.pathname}${router.state.location.search}`).toBe(
      `${BASE}?petId=${toShortId(maxPet.id)}`,
    );
    await user.type(screen.getByTestId('assistant-question-input'), 'Hello');
    await user.click(screen.getByTestId('assistant-send-button'));
    await screen.findByTestId('assistant-answer');
    expect(asked[0]).toEqual({ petId: maxPet.id, body: { question: 'Hello' } });
  });

  it('deletes a chat from its row menu after a confirm dialog that names it', async () => {
    store = seededStore();
    const { user, router } = renderAssistant(`${BASE}/${toShortId(OLD_ID)}`);
    await screen.findByTestId('assistant-answer');
    await user.click(
      await screen.findByRole('button', { name: 'Actions for How often should Max be wormed?' }),
    );
    await user.click(await screen.findByTestId('assistant-delete-chat'));
    const dialog = await screen.findByTestId('confirm-dialog');
    expect(dialog).toHaveTextContent('"How often should Max be wormed?" and its answers will be removed.');
    await user.click(within(dialog).getByTestId('cancel-button'));
    await waitFor(() => expect(screen.queryByTestId('confirm-dialog')).not.toBeInTheDocument());
    expect(deleted).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Actions for How often should Max be wormed?' }));
    await user.click(await screen.findByTestId('assistant-delete-chat'));
    const openedBefore = opened.length;
    await user.click(within(await screen.findByTestId('confirm-dialog')).getByTestId('confirm-button'));
    await waitFor(() => expect(deleted).toEqual([OLD_ID]));
    await waitFor(() => expect(screen.getAllByTestId('assistant-history-item')).toHaveLength(1));
    expect(opened.slice(openedBefore)).not.toContain(OLD_ID);
    expect(`${router.state.location.pathname}${router.state.location.search}`).toBe(
      `${BASE}?petId=${toShortId(maxPet.id)}`,
    );
    await waitFor(() => expect(screen.queryByTestId('assistant-answer')).not.toBeInTheDocument());
  });

  it('switching pet starts a new chat for that pet and keeps every chat in the list', async () => {
    store = seededStore();
    const { user, router } = renderAssistant(`${BASE}/${toShortId(OLD_ID)}`);
    await screen.findByTestId('assistant-answer');
    await user.click(screen.getAllByTestId('assistant-pet-option')[1]!);
    await waitFor(() => expect(screen.queryByTestId('assistant-answer')).not.toBeInTheDocument());
    expect(screen.getByTestId('assistant-welcome')).toHaveTextContent(pepperPet.name);
    expect(screen.getAllByTestId('assistant-history-item')).toHaveLength(2);
    expect(router.state.location.search).toBe(`?petId=${toShortId(pepperPet.id)}`);
  });

  it('books the suggested visit with its length for the chosen pet', async () => {
    const { user } = renderAssistant(`${BASE}?petId=${toShortId(pepperPet.id)}`);
    const options = await screen.findAllByTestId('assistant-pet-option');
    expect(options[1]).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getAllByTestId('assistant-suggestion')[0]!);
    await user.click(await screen.findByTestId('book-suggested-button'));
    expect(await screen.findByTestId('location')).toHaveTextContent(
      `/portal/north-paws/appointments/new?petId=${toShortId(pepperPet.id)}&duration=60`,
    );
    expect(asked[0]?.petId).toBe(pepperPet.id);
  });

  it('on a phone the past chats open in a drawer from the Chats button', async () => {
    setPhone(true);
    store = seededStore();
    const { user, router } = renderAssistant();
    await screen.findByTestId('assistant-pet-select');
    expect(screen.queryByTestId('assistant-history')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('assistant-history-button'));
    await user.click(await screen.findByText('How often should Max be wormed?'));
    expect(await screen.findByTestId('assistant-answer')).toHaveTextContent('Every three months.');
    expect(router.state.location.pathname).toBe(`${BASE}/${toShortId(OLD_ID)}`);
    await waitFor(() => expect(screen.queryByTestId('assistant-history')).not.toBeInTheDocument());
  });

  it('a chat that cannot be loaded says so', async () => {
    renderAssistant(`${BASE}/${toShortId(OLD_ID)}`);
    expect(await screen.findByText('This chat could not be loaded.')).toBeInTheDocument();
  });

  it('shows the error from a failed question', async () => {
    server.use(handleAskAssistant(() => problem(503, 'Assistant is resting')));
    const { user } = renderAssistant(`${BASE}?petId=${toShortId(maxPet.id)}`);
    await user.type(await screen.findByTestId('assistant-question-input'), 'Hello');
    await user.click(screen.getByTestId('assistant-send-button'));
    expect(await screen.findByTestId('assistant-error')).toHaveTextContent('Assistant is resting');
    expect(screen.getByTestId('assistant-question')).toHaveTextContent('Hello');
  });

  it('starts on a general chat that needs no pet, and saves it without one', async () => {
    const general: unknown[] = [];
    server.use(
      handleAskAssistantGenerally(async ({ request }) => {
        general.push(await request.json());
        return HttpResponse.json({ ...reply, conversationId: NEW_ID, title: 'Ticks' });
      }),
    );
    data.pets = [];
    const { user } = renderAssistant();
    expect(await screen.findByTestId('assistant-welcome')).toBeInTheDocument();
    expect(screen.queryByTestId('assistant-pet-select')).not.toBeInTheDocument();
    await user.type(screen.getByTestId('assistant-question-input'), 'How do I keep ticks away?');
    await user.click(screen.getByTestId('assistant-send-button'));
    expect(await screen.findByTestId('assistant-answer')).toBeInTheDocument();
    expect(general).toEqual([{ question: 'How do I keep ticks away?' }]);
    expect(asked).toEqual([]);
  });

  it('offers a retry when pets fail to load', async () => {
    server.use(handleListPets(() => problem(500, 'x')));
    renderAssistant();
    expect(await screen.findByText('Your pets could not be loaded.')).toBeInTheDocument();
  });
});
