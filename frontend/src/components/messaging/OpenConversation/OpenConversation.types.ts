import type { ReactNode } from 'react';
import type { ConversationDetail } from '../../../api/generated';
import type { Props as ThreadProps } from '../ConversationThread/ConversationThread.types';

export type Props = Omit<ThreadProps, 'detail' | 'subtitle' | 'actions'> & {
  conversationId: string;
  subtitleOf: (detail: ConversationDetail) => ReactNode;
  actionsOf?: ((detail: ConversationDetail) => ReactNode) | undefined;
};
