import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConversationDetail, StartConversationBody } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { clinic, ownerUser, vetUser } from '../../../../test-utils/fixtures';
import {
  chatMessage,
  clinicReply,
  conversation,
  CONVERSATION_ID,
  detail,
} from '../../../../test-utils/messaging-fixtures';
import { server } from '../../../../test-utils/msw';
import { maxPet, pepperPet } from '../../../../test-utils/owner-fixtures';
import { LocationProbe, renderRoute } from '../../../../test-utils/router';
import { MessagesPage } from './MessagesPage';
import {
  handleGetClinic,
  handleGetConversation,
  handleListConversations,
  handleListPets,
  handleMarkConversationRead,
  handleStartConversation,
  handleSuggestQuickReplies,
} from '../../../../api/generated/portal/msw.gen';

vi.mock('../../../../realtime/socket', () => ({
  socket: { on: () => undefined, off: () => undefined, connected: false },
  connectSocket: () => undefined,
  disconnectSocket: () => undefined,
}));

const ROUTES = [
  { path: '/portal/:clinicSlug/messages', element: <MessagesPage /> },
  {
    path: '/portal/:clinicSlug/messages/:conversationId',
    element: (
      <>
        <MessagesPage />
        <LocationProbe />
      </>
    ),
  },
];

describe('owner MessagesPage', { timeout: 20_000 }, () => {
  let current: ConversationDetail;
  let started: StartConversationBody[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', ownerUser);
    started = [];
    current = detail(
      conversation(CONVERSATION_ID, {
        assignedVet: { id: vetUser.id, displayName: vetUser.displayName },
        lastMessageFromClinic: true,
        unread: true,
      }),
      [chatMessage('m1'), clinicReply],
    );
    server.use(
      handleGetClinic(() => HttpResponse.json(clinic)),
      handleListPets(() => HttpResponse.json([maxPet, pepperPet])),
      handleListConversations(() => HttpResponse.json([current.conversation])),
      handleGetConversation(() => HttpResponse.json(current)),
      handleMarkConversationRead(() => HttpResponse.json({ count: 0 })),
      handleSuggestQuickReplies(() =>
        HttpResponse.json({ suggestions: ['Thank you, that helps.', 'Should I book a visit?'] }),
      ),
      handleStartConversation(async ({ request }) => {
        const body = (await request.json()) as StartConversationBody;
        started.push(body);
        return HttpResponse.json(detail(conversation(CONVERSATION_ID, { subject: body.subject }), []), {
          status: 201,
        });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('shows the thread with my messages on the right and the vet as the counterpart', async () => {
    renderRoute(null, { route: `/portal/north-paws/messages/${toShortId(CONVERSATION_ID)}`, routes: ROUTES });
    const thread = await screen.findByTestId('conversation-thread');
    expect(within(thread).getByText(`${vetUser.displayName} · ${clinic.name}`)).toBeInTheDocument();
    const messages = within(thread).getAllByTestId('chat-message');
    expect(messages.map((m) => m.dataset['own'])).toEqual(['true', 'false']);
    expect(within(thread).queryByTestId('draft-reply-button')).not.toBeInTheDocument();
    const chips = await within(thread).findAllByTestId('quick-reply');
    expect(chips.map((chip) => chip.textContent)).toEqual([
      'Thank you, that helps.',
      'Should I book a visit?',
    ]);
    expect(within(thread).queryByTestId('conversation-triage')).not.toBeInTheDocument();
  });

  it('starts a new conversation about a pet and opens it', async () => {
    const { user } = renderRoute(null, { route: '/portal/north-paws/messages', routes: ROUTES });
    await screen.findAllByTestId('conversation-item');
    await user.click(screen.getByTestId('new-message-button'));
    const sheet = await screen.findByTestId('new-conversation-sheet');
    expect(within(sheet).getByRole('heading', { name: `Message ${clinic.name}` })).toBeInTheDocument();
    await user.click(within(sheet).getByTestId('send-new-message-button'));
    expect(await within(sheet).findByText('Subject is required')).toBeInTheDocument();
    await user.type(within(sheet).getByTestId('message-subject-input'), 'Pepper not eating');
    await user.click(within(within(sheet).getByTestId('message-pet-select')).getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: pepperPet.name }));
    await user.type(within(sheet).getByTestId('message-body-input'), 'She skipped dinner.');
    await user.click(within(sheet).getByTestId('send-new-message-button'));
    await waitFor(() =>
      expect(started).toEqual([
        { subject: 'Pepper not eating', body: 'She skipped dinner.', petId: pepperPet.id },
      ]),
    );
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(`/messages/${toShortId(CONVERSATION_ID)}`),
    );
  });

  it('shows an empty inbox and a failed load', async () => {
    server.use(handleListConversations(() => HttpResponse.json([])));
    renderRoute(null, { route: '/portal/north-paws/messages', routes: ROUTES });
    expect(await screen.findByTestId('conversation-list-empty')).toHaveTextContent('No messages yet');
    cleanup();
    server.use(
      handleListConversations(() =>
        HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status: 500 }),
      ),
    );
    renderRoute(null, { route: '/portal/north-paws/messages', routes: ROUTES });
    expect(await screen.findByText('Messages could not be loaded.')).toBeInTheDocument();
  });
});
