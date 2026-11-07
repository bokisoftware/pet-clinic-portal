import type { ReactNode } from 'react';
import type { Conversation } from '../../../../api/generated';

export type Props = {
  conversation: Conversation;
  showTriage: boolean;
  subtitle: ReactNode;
  back?: { to: string; label: string } | undefined;
  actions?: ReactNode | undefined;
};
