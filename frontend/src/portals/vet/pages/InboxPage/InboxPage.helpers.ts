import type { Conversation } from '../../../../api/generated';
import { URGENCY_RANK } from './InboxPage.constants';

export function urgentFirst(conversations: Conversation[]): Conversation[] {
  const rank = (conversation: Conversation) =>
    conversation.triage ? URGENCY_RANK[conversation.triage.urgency] : URGENCY_RANK.routine;
  return [...conversations].sort((a, b) => rank(a) - rank(b));
}

export function counterpartOf(conversation: Conversation): string {
  return conversation.assignedVet
    ? `${conversation.owner.displayName} → ${conversation.assignedVet.displayName}`
    : conversation.owner.displayName;
}
