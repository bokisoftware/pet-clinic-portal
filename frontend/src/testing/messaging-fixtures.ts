import type { Conversation, ConversationDetail, Message } from '../api/generated';
import { vetUser } from './fixtures';
import { OWNER_ID, PET_ID } from './vet-fixtures';

export const CONVERSATION_ID = 'c0000000-0000-4000-8000-000000000001';
export const OTHER_CONVERSATION_ID = 'c0000000-0000-4000-8000-000000000002';

export function conversation(id: string, over: Partial<Conversation> = {}): Conversation {
  return {
    id,
    subject: 'Max still scratching',
    status: 'open',
    owner: { id: OWNER_ID, displayName: 'Mia Owner' },
    pet: { id: PET_ID, name: 'Rex' },
    assignedVet: null,
    lastMessageAt: '2026-06-15T09:00:00.000Z',
    lastMessagePreview: 'He shakes his head at night.',
    lastMessageFromClinic: false,
    unread: false,
    ...over,
  };
}

export function chatMessage(id: string, over: Partial<Message> = {}): Message {
  return {
    id,
    body: 'He shakes his head at night.',
    createdAt: '2026-06-15T09:00:00.000Z',
    author: { id: OWNER_ID, displayName: 'Mia Owner', fromClinic: false },
    attachment: null,
    editedAt: null,
    deleted: false,
    editableUntil: '2026-06-15T09:15:00.000Z',
    ...over,
  };
}

export function detail(
  base: Conversation,
  messages: Message[],
  otherReadAt: string | null = null,
): ConversationDetail {
  return { conversation: base, messages, otherReadAt, otherDeliveredAt: otherReadAt };
}

export const clinicReply = chatMessage('m0000000-0000-4000-8000-000000000002', {
  body: 'Keep the drops going for the full week.',
  createdAt: '2026-06-15T10:00:00.000Z',
  author: { id: vetUser.id, displayName: vetUser.displayName, fromClinic: true },
});
