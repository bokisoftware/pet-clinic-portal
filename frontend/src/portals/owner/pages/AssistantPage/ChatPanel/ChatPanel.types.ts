import type { ReactNode } from 'react';
import type { ChatMessage, ChatReply } from '../AssistantPage.types';

export type Props = {
  petName?: string | undefined;
  picker?: ReactNode | undefined;
  recordsHref?: string | undefined;
  messages: ChatMessage[];
  busy: boolean;
  loading?: boolean | undefined;
  error: string | null;
  notice?: ReactNode | undefined;
  onAsk: (question: string) => void;
  onBook: (reply: ChatReply) => void;
};
