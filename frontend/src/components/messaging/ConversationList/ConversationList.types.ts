import type { Conversation } from '../../../api/generated';

export type Props = {
  conversations: Conversation[];
  selectedId: string | undefined;
  hrefFor: (conversation: Conversation) => string;
  counterpartOf: (conversation: Conversation) => string;
  emptyMessage: string;
};
