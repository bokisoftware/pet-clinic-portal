import { describe, expect, it } from 'vitest';
import type { NewAppointment } from '../../schema/appointments.js';
import type { NewNotification } from '../../schema/notifications.js';
import type { NewRecord } from '../../schema/records.js';
import {
  assistantChatRows,
  generatedConversationRows,
  generatedNotificationRows,
  NOTIFICATIONS_PER_USER,
} from './extras.js';
import { passedStatus } from './generated.js';

const now = new Date('2026-11-03T12:00:00Z');
const HOUR = 3_600_000;
const at = (hours: number) => new Date(now.getTime() + hours * HOUR);

const clinic = 'c0000000-0000-4000-8000-000000000001';
const vet = 'v0000000-0000-4000-8000-000000000001';
const ownerUser = 'u0000000-0000-4000-8000-000000000001';
const fixedOwner = 'u0000000-0000-4000-8000-000000000002';
const ownerId = 'o0000000-0000-4000-8000-000000000001';
const fixedOwnerId = 'o0000000-0000-4000-8000-000000000002';
const pet = 'p0000000-0000-4000-8000-000000000001';
const fixedPet = 'p0000000-0000-4000-8000-000000000002';
const thread = 't0000000-0000-4000-8000-000000000001';

const threads = generatedConversationRows(
  [
    {
      id: thread,
      clinicId: clinic,
      ownerId,
      petId: pet,
      subject: 'Flea treatment',
      status: 'open',
      assignedVetUserId: vet,
      messages: [
        { authorUserId: ownerUser, minutesAgo: 600, body: 'Which flea treatment?' },
        { authorUserId: vet, minutesAgo: 300, body: 'A monthly tablet.' },
      ],
      reads: [{ userId: vet, minutesAgo: 300 }],
    },
  ],
  now,
);

function appointment(
  id: string,
  status: NewAppointment['status'],
  startsIn: number,
  petId = pet,
): NewAppointment {
  return {
    id,
    petId,
    clinicId: clinic,
    vetUserId: vet,
    startsAt: at(startsIn),
    endsAt: at(startsIn + 0.5),
    status,
    reason: 'Check-up',
    urgency: 'routine',
    cancelReason: status === 'cancelled' ? 'Travelling' : null,
    createdAt: at(-72),
  };
}

const vaccination: NewRecord = {
  id: 'r0000000-0000-4000-8000-000000000001',
  petId: pet,
  clinicId: clinic,
  authorUserId: vet,
  kind: 'vaccination',
  occurredAt: at(-24 * 350),
  data: { vaccine: 'Rabies', nextDueAt: '2026-11-20' },
};

function notifications(existing: NewNotification[] = []) {
  return generatedNotificationRows({
    users: [
      { id: vet, email: 'v@test.com', passwordHash: 'x', role: 'vet', displayName: 'Dr. Karen Moore' },
      { id: ownerUser, email: 'o@test.com', passwordHash: 'x', role: 'owner', displayName: 'John Smith' },
      { id: fixedOwner, email: 'f@test.com', passwordHash: 'x', role: 'owner', displayName: 'Mia Walker' },
    ],
    owners: [
      { id: ownerId, userId: ownerUser, clinicId: clinic, phone: '' },
      { id: fixedOwnerId, userId: fixedOwner, clinicId: clinic, phone: '' },
    ],
    pets: [
      { id: pet, ownerId, clinicId: clinic, name: 'Bella', species: 'dog', sex: 'female' },
      { id: fixedPet, ownerId: fixedOwnerId, clinicId: clinic, name: 'Max', species: 'dog', sex: 'male' },
    ],
    clinics: [
      {
        id: clinic,
        slug: 'north',
        name: 'North Paws',
        address: '',
        timezone: 'Europe/Berlin',
        openingHours: { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null },
      },
    ],
    appointments: [
      appointment('a1', 'completed', -30),
      appointment('a2', 'confirmed', 10),
      appointment('a3', 'requested', 50),
      appointment('a4', 'cancelled', 20),
      appointment('a5', 'completed', -24 * 40),
      appointment('a6', 'completed', -5, fixedPet),
    ],
    records: [vaccination],
    conversations: threads,
    existing,
    fixedUserIds: new Set([fixedOwner]),
    now,
  });
}

describe('generated conversations and chats', () => {
  it('places every message relative to now and keeps the reads', () => {
    expect(threads.conversations[0]).toMatchObject({ lastMessageAt: at(-5), createdAt: at(-10) });
    expect(threads.messages.map((m) => m.createdAt)).toEqual([at(-10), at(-5)]);
    expect(threads.reads).toEqual([{ conversationId: thread, userId: vet, lastReadAt: at(-5) }]);
    expect(generatedConversationRows([{ ...threadInput(), messages: [] }], now).conversations).toEqual([]);
  });

  it('labels citations from the articles and the shifted records and drops the ones that are gone', () => {
    const record: NewRecord = {
      ...vaccination,
      kind: 'weight',
      occurredAt: new Date('2026-10-01T09:00:00Z'),
    };
    const seed = assistantChatRows(
      [
        {
          id: 'chat',
          clinicId: clinic,
          ownerId,
          petId: pet,
          title: 'Can Bella eat grapes?',
          messages: [
            { role: 'user', content: 'Can Bella eat grapes?', minutesAgo: 120, citations: [] },
            {
              role: 'assistant',
              content: 'No.',
              minutesAgo: 119,
              citations: [
                { articleId: 'art' },
                { recordId: record.id! },
                { recordId: 'gone' },
                { articleId: 'other' },
              ],
            },
          ],
        },
        { id: 'empty', clinicId: clinic, ownerId, petId: pet, title: 'x', messages: [] },
      ],
      {
        now,
        articleTitles: new Map([['art', 'Foods and plants that are poisonous to pets']]),
        records: new Map([[record.id!, record]]),
        timezoneOf: () => 'Europe/Berlin',
      },
    );
    expect(seed.conversations).toHaveLength(1);
    expect(seed.conversations[0]).toMatchObject({
      createdAt: at(-2),
      updatedAt: new Date(now.getTime() - 119 * 60_000),
    });
    expect(seed.messages[1]?.citations).toEqual([
      { articleId: 'art', label: 'Foods and plants that are poisonous to pets' },
      { recordId: record.id, label: 'Weight, 1 Oct 2026' },
    ]);
  });
});

describe('generated notifications', () => {
  it('gives each user a recent handful of mixed kinds', () => {
    const rows = notifications();
    const owner = rows.filter((n) => n.recipientUserId === ownerUser);
    expect(owner).toHaveLength(NOTIFICATIONS_PER_USER);
    expect(new Set(owner.map((n) => n.kind))).toEqual(
      new Set(['appointment.completed', 'appointment.reminder', 'vaccination.due', 'message.received']),
    );
    expect(owner.find((n) => n.kind === 'vaccination.due')?.title).toBe('Bella: Rabies due on 20 Nov');
    const vetRows = rows.filter((n) => n.recipientUserId === vet);
    expect(vetRows.map((n) => n.kind).sort()).toEqual(['appointment.cancelled', 'appointment.requested']);
    expect(rows.find((n) => n.kind === 'appointment.requested')?.title).toMatch(
      /^New booking: Bella, \w{3} \d\d:\d\d$/,
    );
    expect(rows.find((n) => n.kind === 'appointment.reminder')).toMatchObject({
      title: expect.stringMatching(/^Reminder: Bella (today|tomorrow) at \d\d:\d\d$/),
      dedupeKey: 'appointment.reminder:a2',
    });
    expect(rows.every((n) => (n.createdAt as Date) < now)).toBe(true);
    expect(rows.some((n) => n.readAt === null)).toBe(true);
    expect(rows.find((n) => n.kind === 'message.received')?.title).toBe('New message from North Paws');
  });

  it('marks every notification of a fixed account as read', () => {
    const fixed = notifications().filter((n) => n.recipientUserId === fixedOwner);
    expect(fixed.map((n) => n.kind)).toEqual(['appointment.completed']);
    expect(fixed.every((n) => n.readAt instanceof Date)).toBe(true);
  });

  it('skips what the curated notifications already cover', () => {
    const existing: NewNotification[] = [
      {
        clinicId: clinic,
        recipientUserId: ownerUser,
        kind: 'appointment.completed',
        title: 'x',
        body: 'x',
        data: { petId: 'p1', appointmentId: 'a1' },
        dedupeKey: 'vaccination.due:r0000000-0000-4000-8000-000000000001',
      },
    ];
    const rows = notifications(existing);
    expect(rows.some((n) => n.kind === 'appointment.completed' && n.data.appointmentId === 'a1')).toBe(false);
    expect(rows.some((n) => n.kind === 'vaccination.due')).toBe(false);
  });

  it('turns a booking that has passed into a completed visit or, now and then, a no-show', () => {
    expect(passedStatus('00000000-0000-4000-8000-000610000001')).toBe('completed');
    expect(passedStatus('00000000-0000-4000-8000-00061000000a')).toBe('no_show');
  });
});

function threadInput() {
  return {
    id: 'other',
    clinicId: clinic,
    ownerId,
    petId: pet,
    subject: 'x',
    status: 'closed' as const,
    assignedVetUserId: vet,
    messages: [],
    reads: [],
  };
}
