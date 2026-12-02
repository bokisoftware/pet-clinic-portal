import './OpenConversation.css';
import { useOpenConversation } from '../../../hooks/useOpenConversation';
import { QueryView } from '../../ui/QueryView';
import { ConversationThread } from '../ConversationThread';
import type { ReactNode } from 'react';
import type { ConversationDetail } from '../../../api/generated';
import type { Props as ThreadProps } from '../ConversationThread/ConversationThread';

export type Props = Omit<ThreadProps, 'detail' | 'subtitle' | 'actions'> & {
  conversationId: string;
  subtitleOf: (detail: ConversationDetail) => ReactNode;
  actionsOf?: ((detail: ConversationDetail) => ReactNode) | undefined;
};

export function OpenConversation({ conversationId, subtitleOf, actionsOf, ...thread }: Props) {
  const detail = useOpenConversation(conversationId);
  return (
    <div className="open-conversation">
      <QueryView query={detail} loading="Loading conversation" error="This conversation could not be loaded.">
        {(opened) => (
          <ConversationThread
            key={opened.conversation.id}
            detail={opened}
            subtitle={subtitleOf(opened)}
            actions={actionsOf?.(opened)}
            {...thread}
          />
        )}
      </QueryView>
    </div>
  );
}
