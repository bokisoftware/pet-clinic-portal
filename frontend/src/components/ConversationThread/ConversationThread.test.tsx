import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  CONVERSATION_ID,
  chatMessage,
  clinicReply,
  conversation,
  detail,
} from '../../test-utils/messaging-fixtures';
import { server } from '../../test-utils/msw';
import { problem } from '../../test-utils/problems';
import { renderWithProviders } from '../../test-utils/render';
import { ConversationThread } from './ConversationThread';
import {
  handleGetMessageAttachment,
  handleSendImage,
  handleSendMessage,
  handleSuggestQuickReplies,
} from '../../api/generated/msw.gen';

const ownerMessage = chatMessage('m0000000-0000-4000-8000-000000000003', {
  createdAt: '2026-06-15T11:00:00.000Z',
});
const photoMessage = chatMessage('m0000000-0000-4000-8000-000000000004', {
  body: '',
  createdAt: '2026-06-15T11:05:00.000Z',
  attachment: { id: 'a0000000-0000-4000-8000-000000000001', width: 1600, height: 800 },
});

describe('ConversationThread', () => {
  beforeAll(() => {
    server.listen({ onUnhandledRequest: 'error' });
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:photo' }));
  });
  afterAll(() => {
    server.close();
    vi.unstubAllGlobals();
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
  });

  const base = conversation(CONVERSATION_ID);

  it('shows Seen under my last message once the other side has read it', () => {
    renderWithProviders(
      <ConversationThread
        detail={detail(base, [clinicReply, ownerMessage], '2026-06-15T11:30:00.000Z')}
        viewerIsClinic={false}
        subtitle="North Paws"
        canSendPhotos={false}
        canDraft={false}
      />,
    );
    expect(screen.getByTestId('read-receipt')).toHaveTextContent('Seen');
  });

  it('shows no receipt when my last message is newer than their last read', () => {
    renderWithProviders(
      <ConversationThread
        detail={detail(base, [clinicReply, ownerMessage], '2026-06-15T10:30:00.000Z')}
        viewerIsClinic={false}
        subtitle="North Paws"
        canSendPhotos={false}
        canDraft={false}
      />,
    );
    expect(screen.queryByTestId('read-receipt')).not.toBeInTheDocument();
  });

  it('loads photos with the session and sends a picked photo', async () => {
    server.use(
      handleGetMessageAttachment(() =>
        HttpResponse.arrayBuffer(new Uint8Array([1, 2, 3]).buffer, {
          headers: { 'content-type': 'image/webp' },
        }),
      ),
    );
    const sent: string[] = [];
    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'ear.jpg', { type: 'image/jpeg' });
    server.use(
      handleSendImage(() => {
        sent.push(file.name);
        return HttpResponse.json(photoMessage, { status: 201 });
      }),
    );
    renderWithProviders(
      <ConversationThread
        detail={detail(base, [photoMessage], null)}
        viewerIsClinic={false}
        subtitle="North Paws"
        canSendPhotos
        canDraft={false}
      />,
    );
    expect(await screen.findByTestId('message-image')).toHaveAttribute('src', 'blob:photo');
    await userEvent.upload(screen.getByTestId('photo-input'), file);
    await waitFor(() => expect(sent).toHaveLength(1));
  });

  it('offers quick replies after the other side wrote and puts the tapped one in the composer', async () => {
    let asked = 0;
    server.use(
      handleSuggestQuickReplies(() => {
        asked++;
        return HttpResponse.json({ suggestions: ['Thank you, that helps.', 'Should I book a visit?'] });
      }),
    );
    renderWithProviders(
      <ConversationThread
        detail={detail(base, [ownerMessage, clinicReply], null)}
        viewerIsClinic={false}
        subtitle="North Paws"
        canSendPhotos={false}
        canDraft={false}
      />,
    );
    const chips = await screen.findAllByTestId('quick-reply');
    expect(chips.map((chip) => chip.textContent)).toEqual([
      'Thank you, that helps.',
      'Should I book a visit?',
    ]);
    await userEvent.click(chips[1]!);
    expect(screen.getByTestId('reply-input')).toHaveValue('Should I book a visit?');
    expect(asked).toBe(1);
  });

  it('asks for no suggestions when the last message is mine and hides the triage from owners', async () => {
    let asked = 0;
    server.use(
      handleSuggestQuickReplies(() => {
        asked++;
        return HttpResponse.json({ suggestions: ['x'] });
      }),
    );
    const triaged = conversation(CONVERSATION_ID, {
      triage: { urgency: 'soon', reason: 'Head shaking for a week.', suggestedAction: 'book' },
    });
    renderWithProviders(
      <ConversationThread
        detail={detail(triaged, [clinicReply, ownerMessage], null)}
        viewerIsClinic={false}
        subtitle="North Paws"
        canSendPhotos={false}
        canDraft={false}
      />,
    );
    expect(screen.getByTestId('reply-input')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByTestId('quick-replies')).not.toBeInTheDocument();
    expect(screen.queryByTestId('conversation-triage')).not.toBeInTheDocument();
    expect(asked).toBe(0);
  });

  it('shows the AI urgency read with the suggested action to the clinic', () => {
    const triaged = conversation(CONVERSATION_ID, {
      triage: { urgency: 'urgent', reason: 'Laboured breathing reported.', suggestedAction: 'call' },
    });
    renderWithProviders(
      <ConversationThread
        detail={detail(triaged, [clinicReply], null)}
        viewerIsClinic
        subtitle="Mia Owner"
        canSendPhotos={false}
        canDraft={false}
      />,
    );
    const triage = screen.getByTestId('conversation-triage');
    expect(triage).toHaveTextContent('Laboured breathing reported.');
    expect(screen.getByTestId('triage-urgency')).toHaveTextContent('urgent');
    expect(screen.getByTestId('triage-action')).toHaveTextContent('Call the owner');
  });

  it('refuses photos over 5 MB before sending', async () => {
    let sent = 0;
    server.use(
      handleSendImage(() => {
        sent++;
        return HttpResponse.json(photoMessage, { status: 201 });
      }),
    );
    renderWithProviders(
      <ConversationThread
        detail={detail(base, [ownerMessage], null)}
        viewerIsClinic={false}
        subtitle="North Paws"
        canSendPhotos
        canDraft={false}
      />,
    );
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.jpg', { type: 'image/jpeg' });
    await userEvent.upload(screen.getByTestId('photo-input'), big);
    expect(await screen.findByTestId('composer-error')).toHaveTextContent('larger than 5 MB');
    expect(sent).toBe(0);
  });

  it('sends a reply, clears the composer and shows why a send failed', async () => {
    const bodies: unknown[] = [];
    const answers = [problem(502, 'Mail is down'), HttpResponse.json(clinicReply, { status: 201 })];
    server.use(
      handleSendMessage(async ({ request }) => {
        bodies.push(await request.json());
        return answers.shift();
      }),
    );
    renderWithProviders(
      <ConversationThread
        detail={detail(base, [ownerMessage], null)}
        viewerIsClinic={false}
        subtitle="North Paws"
        canSendPhotos={false}
        canDraft={false}
      />,
    );
    await userEvent.type(screen.getByTestId('reply-input'), 'Thanks');
    await userEvent.click(screen.getByTestId('send-reply-button'));
    expect(await screen.findByTestId('composer-error')).toHaveTextContent('Mail is down');
    expect(screen.getByTestId('reply-input')).toHaveValue('Thanks');
    await userEvent.click(screen.getByTestId('send-reply-button'));
    await waitFor(() => expect(screen.getByTestId('reply-input')).toHaveValue(''));
    expect(screen.queryByTestId('composer-error')).not.toBeInTheDocument();
    expect(bodies).toEqual([{ body: 'Thanks' }, { body: 'Thanks' }]);
  });
});
