import { HOUR_MS } from '../../../common/time.js';
import type { DemoSandbox } from '../../schema/demo.js';
import type { ConversationSeed } from './conversations.js';
import type { SandboxData } from './generated.js';

export function sandboxPoolRows(data: SandboxData): DemoSandbox[] {
  return data.pool.map((entry) => ({
    clinicId: entry.clinicId,
    vetUserId: entry.vetUserId,
    ownerUserId: entry.ownerUserId,
    sessionId: null,
    leasedUntil: null,
    lastLeasedAt: null,
    dirty: false,
  }));
}

export function sandboxThreadId(clinicId: string): string {
  return `00000000-0000-4000-8000-0009${clinicId.slice(-8)}`;
}

export function sandboxConversationRows(data: SandboxData, now: Date): ConversationSeed {
  const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * HOUR_MS);
  const ownerIdByUser = new Map(data.owners.map((owner) => [owner.userId, owner.ownerId]));
  const seed: ConversationSeed = { conversations: [], messages: [], reads: [] };
  for (const entry of data.pool) {
    const id = sandboxThreadId(entry.clinicId);
    const ownerId = ownerIdByUser.get(entry.ownerUserId);
    if (ownerId === undefined) throw new Error(`seed: sandbox ${entry.slug} has no owner row`);
    seed.conversations.push({
      id,
      clinicId: entry.clinicId,
      ownerId,
      petId: entry.threadPetId,
      subject: "Miso's booster",
      status: 'open',
      assignedVetUserId: entry.vetUserId,
      lastMessageAt: at(2),
      createdAt: at(26),
    });
    seed.messages.push(
      {
        conversationId: id,
        clinicId: entry.clinicId,
        authorUserId: entry.vetUserId,
        body: 'Hi Susan, Miso is a month overdue for her FVRCP booster. Could you book an appointment this week?',
        createdAt: at(26),
      },
      {
        conversationId: id,
        clinicId: entry.clinicId,
        authorUserId: entry.ownerUserId,
        body: 'I asked for Thursday. She hid under the bed for a day after the last one. Is that normal, and should I do anything before we come in?',
        createdAt: at(2),
      },
    );
    seed.reads.push(
      { conversationId: id, userId: entry.ownerUserId, lastReadAt: at(2) },
      { conversationId: id, userId: entry.vetUserId, lastReadAt: at(26) },
    );
  }
  return seed;
}
