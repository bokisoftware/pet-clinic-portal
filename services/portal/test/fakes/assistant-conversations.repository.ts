import { randomUUID } from 'node:crypto';
import type {
  AssistantConversationsRepo,
  AssistantConversationSummary,
  AssistantTurn,
  NewAssistantThread,
} from '../../src/domain/repositories/assistant-conversations.repository.js';
import type { AssistantConversation, AssistantMessage } from '../../src/domain/schema/assistant.js';

export class FakeAssistantConversationsRepository implements AssistantConversationsRepo {
  rows: AssistantConversation[] = [];
  messageRows: AssistantMessage[] = [];

  async list(clinicId: string, ownerId: string, petId?: string): Promise<AssistantConversationSummary[]> {
    return this.rows
      .filter((c) => c.clinicId === clinicId && c.ownerId === ownerId && (!petId || c.petId === petId))
      .sort(
        (a, b) =>
          b.updatedAt.getTime() - a.updatedAt.getTime() || b.createdAt.getTime() - a.createdAt.getTime(),
      )
      .map((c) => ({
        ...c,
        messageCount: this.messageRows.filter((m) => m.conversationId === c.id).length,
      }));
  }

  async find(clinicId: string, ownerId: string, id: string): Promise<AssistantConversation | undefined> {
    return this.rows.find((c) => c.id === id && c.clinicId === clinicId && c.ownerId === ownerId);
  }

  async messages(conversationId: string): Promise<AssistantMessage[]> {
    return this.messageRows
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async addTurn(
    conversation: string | NewAssistantThread,
    turn: AssistantTurn,
  ): Promise<{ conversation: AssistantConversation; messages: AssistantMessage[] } | null> {
    let saved: AssistantConversation | undefined;
    if (typeof conversation === 'string') {
      saved = this.rows.find((c) => c.id === conversation);
      if (!saved) return null;
      saved.updatedAt = turn.answer.createdAt;
    } else {
      saved = {
        ...conversation,
        id: randomUUID(),
        createdAt: turn.question.createdAt,
        updatedAt: turn.answer.createdAt,
      };
      this.rows.push(saved);
    }
    const conversationId = saved.id;
    const messages: AssistantMessage[] = [
      {
        id: randomUUID(),
        conversationId,
        role: 'user',
        content: turn.question.content,
        citations: turn.question.citations ?? [],
        suggestedAppointment: turn.question.suggestedAppointment ?? null,
        createdAt: turn.question.createdAt,
      },
      {
        id: randomUUID(),
        conversationId,
        role: 'assistant',
        content: turn.answer.content,
        citations: turn.answer.citations ?? [],
        suggestedAppointment: turn.answer.suggestedAppointment ?? null,
        createdAt: turn.answer.createdAt,
      },
    ];
    this.messageRows.push(...messages);
    return { conversation: { ...saved }, messages };
  }

  async delete(clinicId: string, ownerId: string, id: string): Promise<boolean> {
    const before = this.rows.length;
    this.rows = this.rows.filter((c) => !(c.id === id && c.clinicId === clinicId && c.ownerId === ownerId));
    if (this.rows.length === before) return false;
    this.messageRows = this.messageRows.filter((m) => m.conversationId !== id);
    return true;
  }
}
