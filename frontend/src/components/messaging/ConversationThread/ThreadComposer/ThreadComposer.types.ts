import type { Conversation } from '../../../../api/generated';

export type Props = {
  conversation: Conversation;
  suggestReplies: boolean;
  canSendPhotos: boolean;
  canDraft: boolean;
};
