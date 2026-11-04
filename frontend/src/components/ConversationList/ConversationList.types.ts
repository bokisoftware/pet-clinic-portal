import type { Conversation } from '../../api/generated/portal';

export type Props = {
  conversations: Conversation[];
  selectedId: string | undefined;
  hrefFor: (conversation: Conversation) => string;
  counterpartOf: (conversation: Conversation) => string;
  emptyMessage: string;
};
