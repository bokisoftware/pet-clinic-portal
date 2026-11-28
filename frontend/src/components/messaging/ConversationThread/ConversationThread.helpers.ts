import { errorMessage, fieldErrorsOf } from '../../../api/problems';
import type { ConversationDetail } from '../../../api/generated';
import type { Receipt } from './ConversationThread.types';

export function composerError(reply: unknown, photo: unknown, draft: unknown): string | null {
  if (reply) return errorMessage(reply, 'The message was not sent. Try again.');
  if (photo)
    return fieldErrorsOf(photo)[0]?.message ?? errorMessage(photo, 'The photo was not sent. Try again.');
  if (draft) return errorMessage(draft, 'No draft this time. Write the reply yourself.');
  return null;
}

export function receiptOf(detail: ConversationDetail, viewerIsClinic: boolean): Receipt | null {
  const lastOwn = detail.messages.findLast(
    (message) => message.author.fromClinic === viewerIsClinic && !message.deleted,
  );
  if (lastOwn === undefined) return null;
  const sent = Date.parse(lastOwn.createdAt);
  const reached = (at: string | null) => at !== null && Date.parse(at) >= sent;
  if (reached(detail.otherReadAt)) return { messageId: lastOwn.id, state: 'seen' };
  if (reached(detail.otherDeliveredAt)) return { messageId: lastOwn.id, state: 'delivered' };
  return { messageId: lastOwn.id, state: 'sent' };
}

export function dayLabel(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(
    new Date(iso),
  );
}
