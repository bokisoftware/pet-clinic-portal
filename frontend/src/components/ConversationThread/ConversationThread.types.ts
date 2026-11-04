import type { ReactNode } from 'react';
import type { ConversationDetail } from '../../api/generated/portal';

export type Props = {
  detail: ConversationDetail;
  viewerIsClinic: boolean;
  subtitle: ReactNode;
  back?: { to: string; label: string } | undefined;
  actions?: ReactNode | undefined;
  onSend: (body: string) => Promise<void>;
  onSendPhoto?: ((file: File) => Promise<void>) | undefined;
  onDraft?: (() => Promise<string>) | undefined;
};
