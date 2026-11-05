import type { AssistantConversation } from '../../../../../api/generated';

export type Props = {
  conversations: AssistantConversation[] | undefined;
  failed: boolean;
  activeId: string | undefined;
  disabled: boolean;
  onRetry: () => void;
  onNew: () => void;
  onOpen: (conversation: AssistantConversation) => void;
  onDelete: (conversation: AssistantConversation) => void;
};

export type MenuTarget = { anchor: HTMLElement; conversation: AssistantConversation };
