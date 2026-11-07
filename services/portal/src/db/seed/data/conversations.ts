import { HOUR_MS } from '../../../common/time.js';
import type { conversationReads, NewConversation, NewMessage } from '../../schema/messaging.js';
import { must, type Manifest } from '../manifest.js';
import type { ConversationStatus } from '../../../common/vocabulary.js';

type ReadRow = typeof conversationReads.$inferInsert;

export type ConversationSeed = {
  conversations: NewConversation[];
  messages: NewMessage[];
  reads: ReadRow[];
};

type Line = { by: string; hoursAgo: number; body: string };
type Thread = {
  id: string;
  clinic: string;
  owner: string;
  pet: string | null;
  subject: string;
  assigned: string | null;
  status: ConversationStatus;
  lines: Line[];
  readUpTo: Record<string, number>;
};

const THREADS: Thread[] = [
  {
    id: '00000000-0000-4000-8000-000900000001',
    clinic: 'northPaws',
    owner: 'miaWalker',
    pet: 'max',
    subject: 'Max still scratching his ear',
    assigned: 'benCarter',
    status: 'open',
    lines: [
      {
        by: 'miaWalker',
        hoursAgo: 51,
        body: 'Max is still scratching his left ear after three days of drops. Should we come back in?',
      },
      {
        by: 'benCarter',
        hoursAgo: 49,
        body: 'Thanks Mia. Some scratching while the drops work is normal. Keep going for the full week, and if the ear smells or he is no better by Friday, book a recheck.',
      },
      {
        by: 'miaWalker',
        hoursAgo: 3,
        body: 'It is much better, but he shakes his head at night. Is that okay?',
      },
    ],
    readUpTo: { miaWalker: 3, benCarter: 49 },
  },
  {
    id: '00000000-0000-4000-8000-000900000002',
    clinic: 'northPaws',
    owner: 'samRiversNorth',
    pet: 'luna',
    subject: "Luna's teeth",
    assigned: 'annJames',
    status: 'open',
    lines: [
      {
        by: 'annJames',
        hoursAgo: 20,
        body: "Hi Sam, Luna's teeth looked good at her check-up. We would like to see her again in six months for a dental look.",
      },
    ],
    readUpTo: { annJames: 20 },
  },
  {
    id: '00000000-0000-4000-8000-000900000003',
    clinic: 'southTails',
    owner: 'noahReed',
    pet: 'rocky',
    subject: 'Booster before our trip',
    assigned: 'williamClark',
    status: 'closed',
    lines: [
      {
        by: 'noahReed',
        hoursAgo: 140,
        body: 'Can Rocky have his booster early? We leave for three weeks next month.',
      },
      {
        by: 'williamClark',
        hoursAgo: 137,
        body: 'Yes, up to four weeks early is fine. Book any slot before you go and bring his passport.',
      },
      { by: 'noahReed', hoursAgo: 136, body: 'Great, thank you!' },
    ],
    readUpTo: { noahReed: 136, williamClark: 136 },
  },
];

export function conversationRows(manifest: Manifest, now: Date): ConversationSeed {
  const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * HOUR_MS);
  const seed: ConversationSeed = { conversations: [], messages: [], reads: [] };
  for (const thread of THREADS) {
    const clinicId = must(manifest.clinics, thread.clinic, 'clinics').id;
    const last = thread.lines.at(-1);
    seed.conversations.push({
      id: thread.id,
      clinicId,
      ownerId: must(manifest.owners, thread.owner, 'owners').id,
      petId: thread.pet ? must(manifest.pets, thread.pet, 'pets').id : null,
      subject: thread.subject,
      status: thread.status,
      assignedVetUserId: thread.assigned ? must(manifest.users, thread.assigned, 'users').id : null,
      lastMessageAt: at(last?.hoursAgo ?? 0),
      createdAt: at(thread.lines[0]?.hoursAgo ?? 0),
    });
    for (const line of thread.lines)
      seed.messages.push({
        conversationId: thread.id,
        clinicId,
        authorUserId: must(manifest.users, line.by, 'users').id,
        body: line.body,
        createdAt: at(line.hoursAgo),
      });
    for (const [user, hoursAgo] of Object.entries(thread.readUpTo))
      seed.reads.push({
        conversationId: thread.id,
        userId: must(manifest.users, user, 'users').id,
        lastReadAt: at(hoursAgo),
      });
  }
  return seed;
}
