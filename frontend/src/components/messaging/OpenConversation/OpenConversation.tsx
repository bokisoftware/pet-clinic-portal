import './OpenConversation.css';
import { useOpenConversation } from '../../../lib/useOpenConversation';
import { QueryView } from '../../ui/QueryView';
import { ConversationThread } from '../ConversationThread';
import type { Props } from './OpenConversation.types';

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
