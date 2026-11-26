import type { Conversation, ConversationStatus } from '../../../../api/generated';
import { URGENCY_RANK } from './InboxPage.constants';

export function urgentFirst(conversations: Conversation[]): Conversation[] {
  const rank = (conversation: Conversation) =>
    conversation.triage ? URGENCY_RANK[conversation.triage.urgency] : URGENCY_RANK.routine;
  return [...conversations].sort((first, second) => rank(first) - rank(second));
}

export function counterpartOf(conversation: Conversation, viewerId?: string): string {
  const vet = conversation.assignedVet;
  return vet && vet.id !== viewerId
    ? `${conversation.owner.displayName} · ${vet.displayName}`
    : conversation.owner.displayName;
}

export function inboxEmptyMessage(unreadOnly: boolean, status: ConversationStatus): string {
  if (unreadOnly) return 'Nothing unread';
  return status === 'closed' ? 'No closed conversations' : 'Inbox zero';
}
