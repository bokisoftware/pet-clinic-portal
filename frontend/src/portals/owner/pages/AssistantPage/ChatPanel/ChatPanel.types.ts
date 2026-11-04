import type { ChatMessage, ChatReply } from '../AssistantPage.types';

export type Props = {
  petName: string;
  recordsHref?: string | undefined;
  messages: ChatMessage[];
  busy: boolean;
  loading?: boolean | undefined;
  error: string | null;
  onAsk: (question: string) => void;
  onBook: (reply: ChatReply) => void;
};
