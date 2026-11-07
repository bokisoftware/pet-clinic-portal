import { errorMessage, fieldErrorsOf } from '../../../api/problems';
import type { ConversationDetail } from '../../../api/generated';

export function composerError(reply: unknown, photo: unknown, draft: unknown): string | null {
  if (reply) return errorMessage(reply, 'The message was not sent. Try again.');
  if (photo)
    return fieldErrorsOf(photo)[0]?.message ?? errorMessage(photo, 'The photo was not sent. Try again.');
  if (draft) return errorMessage(draft, 'No draft this time. Write the reply yourself.');
  return null;
}

export function seenMessageId(detail: ConversationDetail, viewerIsClinic: boolean): string | null {
  const lastOwn = detail.messages.findLast((message) => message.author.fromClinic === viewerIsClinic);
  if (lastOwn === undefined || detail.otherReadAt === null) return null;
  return Date.parse(detail.otherReadAt) >= Date.parse(lastOwn.createdAt) ? lastOwn.id : null;
}
