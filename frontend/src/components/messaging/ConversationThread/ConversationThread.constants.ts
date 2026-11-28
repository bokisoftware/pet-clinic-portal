import type { ConversationTriage } from '../../../api/generated';

export const TRIAGE_ACTION: Record<ConversationTriage['suggestedAction'], string> = {
  reply: 'A reply should do',
  book: 'Suggest a visit',
  call: 'Call the owner',
};

export const RECEIPT_LABEL = { sent: 'Sent', delivered: 'Delivered', seen: 'Seen' } as const;

export const PAGE = 30;
