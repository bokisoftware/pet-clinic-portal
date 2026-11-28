import type { ReactNode } from 'react';
import type { ConversationDetail } from '../../../api/generated';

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
