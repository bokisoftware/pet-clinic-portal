import type { Message } from '../../../../../api/generated';
import { when } from '../../../ConversationList/ConversationList.helpers';

export function metaLine(message: Message, showAuthor: boolean): string {
  const parts = [showAuthor ? message.author.displayName : null, when(message.createdAt)];
  if (message.editedAt && !message.deleted) parts.push('edited');
  return parts.filter(Boolean).join(' · ');
}
