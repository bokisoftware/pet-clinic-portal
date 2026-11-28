import type { Conversation } from '../../../api/generated';
import { dateIsoIn, formatTime } from '../../../lib/format';
import { dateTimeFormat, displayZone } from '../../../lib/regional';

export function when(iso: string): string {
  const today = dateIsoIn(new Date().toISOString());
  return dateIsoIn(iso) === today
    ? formatTime(iso)
    : dateTimeFormat({ day: 'numeric', month: 'short', timeZone: displayZone(undefined) }).format(
        new Date(iso),
      );
}

export function matching(
  conversations: Conversation[],
  query: string,
  counterpartOf: (conversation: Conversation) => string,
): Conversation[] {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return conversations;
  return conversations.filter((conversation) =>
    [
      counterpartOf(conversation),
      conversation.subject,
      conversation.pet?.name ?? '',
      conversation.lastMessagePreview,
    ].some((text) => text.toLowerCase().includes(wanted)),
  );
}
