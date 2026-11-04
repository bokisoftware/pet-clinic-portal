import type { AssistantConversation, AssistantMessage } from '../../../../api/generated/portal';

export type Store = { conversations: AssistantConversation[]; messages: Record<string, AssistantMessage[]> };

export type AskedQuestion = { petId: string; body: unknown };
