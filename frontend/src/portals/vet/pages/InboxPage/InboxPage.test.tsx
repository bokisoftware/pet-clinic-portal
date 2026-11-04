import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Conversation, ConversationDetail } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { managerUser, vetUser } from '../../../../test-utils/fixtures';
import { setPhone } from '../../../../test-utils/media';
import {
  chatMessage,
  clinicReply,
  conversation,
  CONVERSATION_ID,
  detail,
  OTHER_CONVERSATION_ID,
} from '../../../../test-utils/messaging-fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { team } from '../../../../test-utils/vet-fixtures';
import { InboxPage } from './InboxPage';
import {
  handleDraftConversationReply,
  handleGetConversation,
  handleListClinicStaff,
  handleListConversations,
  handleMarkConversationRead,
  handleSendMessage,
  handleSuggestQuickReplies,
  handleUpdateConversation,
} from '../../../../api/generated/portal/msw.gen';

vi.mock('../../../../realtime/socket', () => ({
  socket: { on: () => undefined, off: () => undefined, connected: false },
  connectSocket: () => undefined,
  disconnectSocket: () => undefined,
}));

const ROUTES = [
  { path: '/clinic/inbox', element: <InboxPage /> },
  { path: '/clinic/inbox/:conversationId', element: <InboxPage /> },
];

describe('vet InboxPage', { timeout: 20_000 }, () => {
  let current: ConversationDetail;
  let queries: URLSearchParams[];
  let sent: string[];
  let patches: unknown[];
  let reads: number;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', vetUser);
    current = detail(conversation(CONVERSATION_ID, { unread: true }), [chatMessage('m1')]);
    queries = [];
    sent = [];
    patches = [];
    reads = 0;
    server.use(
      handleListClinicStaff(() => HttpResponse.json(team.filter((m) => m.isActive))),
      handleListConversations(({ request }) => {
        const query = new URL(request.url).searchParams;
        queries.push(query);
        const rows: Conversation[] = [
          current.conversation,
          conversation(OTHER_CONVERSATION_ID, {
            subject: 'Vaccines',
            pet: null,
            owner: { id: 'o2', displayName: 'Peter' },
          }),
        ];
        return HttpResponse.json(query.get('status') === 'closed' ? [] : rows);
      }),
      handleGetConversation(() => HttpResponse.json(current)),
      handleMarkConversationRead(() => {
        reads++;
        current = { ...current, conversation: { ...current.conversation, unread: false } };
        return HttpResponse.json({ count: 0 });
      }),
      handleSendMessage(async ({ request }) => {
        const body = ((await request.json()) as { body: string }).body;
        sent.push(body);
        current = { ...current, messages: [...current.messages, { ...clinicReply, body }] };
        return HttpResponse.json(current.messages, { status: 201 });
      }),
      handleDraftConversationReply(() =>
        HttpResponse.json({ draft: 'Head shaking can mean the ear is still sore. Book a recheck. Ann' }),
      ),
      handleSuggestQuickReplies(() =>
        HttpResponse.json({ suggestions: ['Could you send a photo of the ear?'] }),
      ),
      handleUpdateConversation(async ({ request }) => {
        const body = (await request.json()) as {
          status?: 'open' | 'closed';
          assignedVetUserId?: string | null;
        };
        patches.push(body);
        current = {
          ...current,
          conversation: {
            ...current.conversation,
            ...(body.status ? { status: body.status } : {}),
            ...(body.assignedVetUserId
              ? { assignedVet: { id: body.assignedVetUserId, displayName: managerUser.displayName } }
              : {}),
          },
        };
        return HttpResponse.json(current.conversation);
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.unstubAllGlobals();
  });

  it('lists the inbox with filters in the URL and asks for nothing when nothing is selected', async () => {
    const { user, router } = renderRoute(null, { route: '/clinic/inbox', routes: ROUTES });
    expect(await screen.findAllByTestId('conversation-item')).toHaveLength(2);
    expect(screen.getByTestId('no-conversation-selected')).toBeInTheDocument();
    expect(screen.getAllByTestId('conversation-item')[0]).toHaveAttribute('data-unread', 'true');
    await user.click(screen.getByTestId('inbox-mine'));
    await user.click(screen.getByTestId('inbox-unread'));
    await waitFor(() => expect(router.state.location.search).toBe('?mine=1&unread=1'));
    expect(queries.at(-1)?.get('mine')).toBe('true');
    expect(queries.at(-1)?.get('unread')).toBe('true');
    await user.click(screen.getByTestId('inbox-closed'));
    expect(await screen.findByText('Nothing unread')).toBeInTheDocument();
    await user.click(screen.getByTestId('inbox-unread'));
    expect(await screen.findByText('No closed conversations')).toBeInTheDocument();
    await user.click(screen.getByTestId('inbox-open'));
    await user.click(screen.getByTestId('inbox-mine'));
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('opens a thread, marks it read, drafts a reply with AI, sends it, assigns and closes', async () => {
    const { user } = renderRoute(null, {
      route: `/clinic/inbox/${toShortId(CONVERSATION_ID)}`,
      routes: ROUTES,
    });
    const thread = await screen.findByTestId('conversation-thread');
    expect(within(thread).getByTestId('conversation-subject')).toHaveTextContent('Max still scratching');
    expect(within(thread).getByTestId('conversation-pet-link')).toHaveAttribute(
      'href',
      expect.stringContaining('/clinic/patients/'),
    );
    await waitFor(() => expect(reads).toBe(1));
    await user.click(screen.getByTestId('draft-reply-button'));
    await waitFor(() =>
      expect(screen.getByTestId('reply-input')).toHaveValue(
        'Head shaking can mean the ear is still sore. Book a recheck. Ann',
      ),
    );
    await user.clear(screen.getByTestId('reply-input'));
    await user.type(screen.getByTestId('reply-input'), 'Please book a recheck.');
    await user.keyboard('{Control>}{Enter}{/Control}');
    await waitFor(() => expect(sent).toEqual(['Please book a recheck.']));
    expect(await screen.findAllByTestId('chat-message')).toHaveLength(2);
    expect(screen.getAllByTestId('chat-message')[1]).toHaveAttribute('data-own', 'true');
    expect(screen.getByTestId('reply-input')).toHaveValue('');
    await user.click(within(screen.getByTestId('assign-select')).getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: managerUser.displayName }));
    await user.click(screen.getByTestId('toggle-status-button'));
    await waitFor(() =>
      expect(patches).toEqual([{ assignedVetUserId: managerUser.id }, { status: 'closed' }]),
    );
    expect(await screen.findByTestId('conversation-closed')).toBeInTheDocument();
    expect(screen.getByTestId('toggle-status-button')).toHaveTextContent('Reopen');
  });

  it('shows the urgency in the list, the AI read in the thread, quick replies, and sorts urgent first', async () => {
    current = detail(
      conversation(CONVERSATION_ID, {
        triage: { urgency: 'soon', reason: 'Head shaking for a week.', suggestedAction: 'book' },
      }),
      [chatMessage('m1')],
    );
    server.use(
      handleListConversations(() =>
        HttpResponse.json([
          current.conversation,
          conversation(OTHER_CONVERSATION_ID, {
            subject: 'Vaccines',
            triage: null,
          }),
          conversation('c0000000-0000-4000-8000-000000000003', {
            subject: 'Collapsed',
            triage: { urgency: 'urgent', reason: 'Collapse reported.', suggestedAction: 'call' },
          }),
        ]),
      ),
    );
    const { user } = renderRoute(null, {
      route: `/clinic/inbox/${toShortId(CONVERSATION_ID)}`,
      routes: ROUTES,
    });
    const items = await screen.findAllByTestId('conversation-item');
    expect(
      items.map((item) => within(item).queryByTestId('conversation-urgency')?.textContent ?? ''),
    ).toEqual(['soon', '', 'urgent']);
    const triage = await screen.findByTestId('conversation-triage');
    expect(triage).toHaveTextContent('Head shaking for a week.');
    expect(within(triage).getByTestId('triage-action')).toHaveTextContent('Suggest a visit');
    await user.click(await screen.findByTestId('quick-reply'));
    expect(screen.getByTestId('reply-input')).toHaveValue('Could you send a photo of the ear?');
    await user.click(screen.getByTestId('inbox-urgent-first'));
    await waitFor(() =>
      expect(
        screen
          .getAllByTestId('conversation-item')
          .map((item) => within(item).queryByTestId('conversation-urgency')?.textContent ?? ''),
      ).toEqual(['urgent', 'soon', '']),
    );
  });

  it('shows the send and draft errors in the composer', async () => {
    server.use(
      handleSendMessage(() =>
        HttpResponse.json({ error: { code: 'X', message: 'Too long' } }, { status: 400 }),
      ),
      handleDraftConversationReply(() => HttpResponse.error()),
    );
    const { user } = renderRoute(null, {
      route: `/clinic/inbox/${toShortId(CONVERSATION_ID)}`,
      routes: ROUTES,
    });
    await user.type(await screen.findByTestId('reply-input'), 'x');
    await user.click(screen.getByTestId('send-reply-button'));
    expect(await screen.findByTestId('composer-error')).toHaveTextContent('Too long');
    await user.click(screen.getByTestId('draft-reply-button'));
    await waitFor(() => expect(screen.getByTestId('composer-error')).toHaveTextContent('No draft this time'));
  });

  it('shows only the thread on a phone, with a way back to the list', async () => {
    setPhone(true);
    const { user } = renderRoute(null, {
      route: `/clinic/inbox/${toShortId(CONVERSATION_ID)}?unread=1`,
      routes: ROUTES,
    });
    await screen.findByTestId('conversation-thread');
    expect(screen.queryByTestId('conversation-list')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('back-to-conversations'));
    expect(await screen.findByTestId('conversation-list')).toBeInTheDocument();
  });

  it('offers a retry when a thread fails to load', async () => {
    server.use(
      handleGetConversation(() => HttpResponse.json({ error: { code: 'X', message: 'x' } }, { status: 500 })),
    );
    renderRoute(null, { route: `/clinic/inbox/${toShortId(CONVERSATION_ID)}`, routes: ROUTES });
    expect(await screen.findByText('This conversation could not be loaded.')).toBeInTheDocument();
  });
});
