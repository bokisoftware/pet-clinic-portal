import type { Message } from '../../../../../api/generated';
import type { Receipt } from '../../ConversationThread.types';

export type Props = {
  conversationId: string;
  message: Message;
  own: boolean;
  showAuthor: boolean;
  receipt: Receipt['state'] | null;
  now: number;
};
