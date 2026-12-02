import './ConversationThread.css';
import Paper from '@mui/material/Paper';
import { ThreadComposer } from './ThreadComposer';
import { ThreadMessages } from './ThreadMessages';
import { ThreadHeader } from './ThreadHeader';
import type { ReactNode } from 'react';
import type { ConversationDetail } from '../../../api/generated';
import type { ConversationTriage } from '../../../api/generated';
import { formatInstant } from '../../../utils/format';
import { errorMessage, fieldErrorsOf } from '../../../api/problems';

export const TRIAGE_ACTION: Record<ConversationTriage['suggestedAction'], string> = {
  reply: 'A reply should do',
  book: 'Suggest a visit',
  call: 'Call the owner',
};

export const RECEIPT_LABEL = { sent: 'Sent', delivered: 'Delivered', seen: 'Seen' } as const;

export const PAGE = 30;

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
  return formatInstant(iso, 'weekdayDayMonth');
}

export type Props = {
  detail: ConversationDetail;
  viewerIsClinic: boolean;
  subtitle: ReactNode;
  back?: { to: string; label: string } | undefined;
  actions?: ReactNode | undefined;
  canSendPhotos: boolean;
  canDraft: boolean;
};

export type Receipt = { messageId: string; state: 'sent' | 'delivered' | 'seen' };

export function ConversationThread({
  detail,
  viewerIsClinic,
  subtitle,
  back,
  actions,
  canSendPhotos,
  canDraft,
}: Props) {
  const { conversation } = detail;
  const last = detail.messages.at(-1);
  const lastFromOther = last !== undefined && last.author.fromClinic !== viewerIsClinic;
  return (
    <Paper variant="outlined" className="conversation-thread" data-testid="conversation-thread">
      <ThreadHeader
        conversation={conversation}
        showTriage={viewerIsClinic}
        subtitle={subtitle}
        back={back}
        actions={actions}
      />
      <ThreadMessages detail={detail} viewerIsClinic={viewerIsClinic} />
      <ThreadComposer
        conversation={conversation}
        suggestReplies={lastFromOther}
        canSendPhotos={canSendPhotos}
        canDraft={canDraft}
      />
    </Paper>
  );
}
