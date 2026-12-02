import {
  cancelledText,
  completedText,
  confirmedText,
  formatWhen,
  messagePreview,
  messageReceivedText,
  recordCitationLabel,
  reminderText,
  requestedText,
  vaccinationDueText,
} from '../../../domain/notify-text.js';
import { addHours, addMinutes, DAY_MS, HOUR_MS } from '../../../common/time.js';
import type { NewAppointment } from '../../schema/appointments.js';
import type {
  NewAssistantConversation,
  NewAssistantMessage,
  StoredCitation,
} from '../../schema/assistant.js';
import type { NewClinic } from '../../schema/clinics.js';
import type {
  NewNotification,
  NotificationContent,
  NotificationData,
  NotificationKind,
} from '../../schema/notifications.js';
import type { NewOwner } from '../../schema/owners.js';
import type { NewPet } from '../../schema/pets.js';
import type { NewRecord } from '../../schema/records.js';
import type { NewUser } from '../../schema/users.js';
import type { ConversationSeed } from './conversations.js';
import type { GeneratedAssistantChat, GeneratedConversation } from './generated.js';

const MINUTE_MS = 60_000;

export const NOTIFICATIONS_PER_USER = 4;
const PER_KIND = 2;
const NOTIFY_LOOKBACK_MS = 30 * DAY_MS;
const UNREAD_WITHIN_MS = 2 * DAY_MS;
const COMPLETED_WITHIN_MS = 21 * DAY_MS;
const DUE_WINDOW_MS = 30 * DAY_MS;
const REMINDER_LEAD_MS = 24 * HOUR_MS;

export type AssistantSeed = { conversations: NewAssistantConversation[]; messages: NewAssistantMessage[] };

const ago = (now: Date, minutes: number) => new Date(now.getTime() - minutes * MINUTE_MS);

export function generatedConversationRows(threads: GeneratedConversation[], now: Date): ConversationSeed {
  const seed: ConversationSeed = { conversations: [], messages: [], reads: [] };
  for (const thread of threads) {
    const first = thread.messages[0];
    const last = thread.messages.at(-1);
    if (!first || !last) continue;
    seed.conversations.push({
      id: thread.id,
      clinicId: thread.clinicId,
      ownerId: thread.ownerId,
      petId: thread.petId,
      subject: thread.subject,
      status: thread.status,
      assignedVetUserId: thread.assignedVetUserId,
      lastMessageAt: ago(now, last.minutesAgo),
      createdAt: ago(now, first.minutesAgo),
      updatedAt: ago(now, last.minutesAgo),
    });
    for (const message of thread.messages)
      seed.messages.push({
        conversationId: thread.id,
        clinicId: thread.clinicId,
        authorUserId: message.authorUserId,
        body: message.body,
        createdAt: ago(now, message.minutesAgo),
        updatedAt: ago(now, message.minutesAgo),
      });
    for (const read of thread.reads)
      seed.reads.push({
        conversationId: thread.id,
        userId: read.userId,
        lastReadAt: ago(now, read.minutesAgo),
      });
  }
  return seed;
}

export type ChatContext = {
  now: Date;
  timezoneOf: (clinicId: string) => string;
  articleTitles: ReadonlyMap<string, string>;
  records: ReadonlyMap<string, NewRecord>;
};

export function assistantChatRows(
  chats: GeneratedAssistantChat[],
  { now, timezoneOf, articleTitles, records }: ChatContext,
): AssistantSeed {
  const seed: AssistantSeed = { conversations: [], messages: [] };
  for (const chat of chats) {
    const first = chat.messages[0];
    const last = chat.messages.at(-1);
    if (!first || !last) continue;
    seed.conversations.push({
      id: chat.id,
      clinicId: chat.clinicId,
      ownerId: chat.ownerId,
      petId: chat.petId,
      title: chat.title,
      createdAt: ago(now, first.minutesAgo),
      updatedAt: ago(now, last.minutesAgo),
    });
    for (const message of chat.messages) {
      const citations: StoredCitation[] = [];
      for (const citation of message.citations) {
        if ('articleId' in citation) {
          const title = articleTitles.get(citation.articleId);
          if (title !== undefined) citations.push({ articleId: citation.articleId, label: title });
          continue;
        }
        const record = records.get(citation.recordId);
        if (record?.occurredAt instanceof Date)
          citations.push({
            recordId: citation.recordId,
            label: recordCitationLabel(record.kind, record.occurredAt, timezoneOf(chat.clinicId)),
          });
      }
      seed.messages.push({
        conversationId: chat.id,
        role: message.role,
        content: message.content,
        citations,
        createdAt: ago(now, message.minutesAgo),
      });
    }
  }
  return seed;
}

export type NotificationInput = {
  users: NewUser[];
  owners: NewOwner[];
  pets: NewPet[];
  clinics: NewClinic[];
  appointments: NewAppointment[];
  records: NewRecord[];
  conversations: ConversationSeed;
  existing: NewNotification[];
  fixedUserIds: ReadonlySet<string>;
  now: Date;
};

type Candidate = NotificationContent & {
  recipient: string;
  clinicId: string;
  title: string;
  body: string;
  at: Date;
  readAt?: Date | null;
  dedupeKey?: string;
};

function subjectOf(data: NotificationData): string {
  if ('appointmentId' in data) return data.appointmentId;
  if ('recordId' in data) return data.recordId;
  if ('conversationId' in data) return data.conversationId;
  return '';
}

type Lookups = {
  pets: Map<string, NewPet>;
  clinics: Map<string, NewClinic>;
  ownerUser: Map<string, string>;
  nameOf: (userId: string) => string;
  now: Date;
};

function lookupsOf(input: NotificationInput): Lookups {
  const users = new Map(input.users.map((user) => [user.id ?? '', user]));
  return {
    pets: new Map(input.pets.map((pet) => [pet.id ?? '', pet])),
    clinics: new Map(input.clinics.map((clinic) => [clinic.id ?? '', clinic])),
    ownerUser: new Map(input.owners.map((owner) => [owner.id ?? '', owner.userId])),
    nameOf: (userId) => users.get(userId)?.displayName ?? 'Your vet',
    now: input.now,
  };
}

function partiesOf(appointment: NewAppointment, lookups: Lookups) {
  const pet = lookups.pets.get(appointment.petId);
  const clinic = lookups.clinics.get(appointment.clinicId);
  const owner = pet ? lookups.ownerUser.get(pet.ownerId) : undefined;
  const { startsAt, endsAt } = appointment;
  if (!pet || !clinic || !owner || !(startsAt instanceof Date) || !(endsAt instanceof Date)) return null;
  return { pet, clinic, owner, startsAt, endsAt };
}

function appointmentCandidates(appointment: NewAppointment, lookups: Lookups): Candidate[] {
  const { now, nameOf } = lookups;
  const parties = partiesOf(appointment, lookups);
  if (!parties) return [];
  const { pet, clinic, owner, startsAt, endsAt } = parties;
  const created = appointment.createdAt instanceof Date ? appointment.createdAt : startsAt;
  const visit = {
    petName: pet.name,
    when: formatWhen(startsAt, clinic.timezone),
    reason: appointment.reason,
  };
  const base = {
    clinicId: appointment.clinicId,
    data: { petId: appointment.petId, appointmentId: appointment.id ?? '' },
  };
  const vetName = nameOf(appointment.vetUserId);
  const upcoming = startsAt > now;
  const candidates: Candidate[] = [];
  if (appointment.status === 'completed' && now.getTime() - endsAt.getTime() < COMPLETED_WITHIN_MS)
    candidates.push({
      ...base,
      recipient: owner,
      kind: 'appointment.completed',
      ...completedText(pet.name, vetName),
      at: addMinutes(endsAt, 20),
    });
  if (appointment.status === 'confirmed' && upcoming) {
    const remindAt = new Date(startsAt.getTime() - REMINDER_LEAD_MS);
    candidates.push(
      {
        ...base,
        recipient: owner,
        kind: 'appointment.confirmed',
        ...confirmedText(pet.name, visit.when, vetName),
        at: new Date(Math.min(addHours(created, 3).getTime(), now.getTime() - 2 * HOUR_MS)),
      },
      {
        ...base,
        recipient: owner,
        kind: 'appointment.reminder',
        ...reminderText(pet.name, startsAt, remindAt, clinic.timezone),
        at: remindAt,
        dedupeKey: `appointment.reminder:${appointment.id}`,
      },
    );
  }
  if (appointment.status === 'requested' && upcoming)
    candidates.push({
      ...base,
      recipient: appointment.vetUserId,
      kind: 'appointment.requested',
      ...requestedText(visit, nameOf(owner)),
      at: addMinutes(created, 2),
    });
  if (appointment.status === 'cancelled')
    candidates.push({
      ...base,
      recipient: appointment.vetUserId,
      kind: 'appointment.cancelled',
      ...cancelledText(pet.name, visit.when, appointment.cancelReason ?? null),
      at: addHours(startsAt, -26),
    });
  return candidates;
}

function vaccinationCandidate(record: NewRecord, lookups: Lookups): Candidate[] {
  if (record.kind !== 'vaccination' || !('nextDueAt' in record.data) || !record.data.nextDueAt) return [];
  const due = Date.parse(record.data.nextDueAt);
  const pet = lookups.pets.get(record.petId);
  const owner = pet ? lookups.ownerUser.get(pet.ownerId) : undefined;
  if (!pet || !owner || Math.abs(due - lookups.now.getTime()) > DUE_WINDOW_MS) return [];
  return [
    {
      recipient: owner,
      clinicId: record.clinicId,
      kind: 'vaccination.due',
      ...vaccinationDueText(pet.name, record.data.vaccine, record.data.nextDueAt),
      data: { petId: record.petId, recordId: record.id ?? '' },
      at: new Date(Math.min(due - 14 * DAY_MS, lookups.now.getTime() - 3 * HOUR_MS)),
      dedupeKey: `vaccination.due:${record.id}`,
    },
  ];
}

function messageCandidates(threads: ConversationSeed, lookups: Lookups): Candidate[] {
  const reads = new Map(
    threads.reads.map((read) => [`${read.conversationId}|${read.userId}`, read.lastReadAt] as const),
  );
  return threads.conversations.flatMap((conversation): Candidate[] => {
    const last = threads.messages.filter((message) => message.conversationId === conversation.id).at(-1);
    const owner = lookups.ownerUser.get(conversation.ownerId);
    if (!last || !owner || !(last.createdAt instanceof Date)) return [];
    const fromOwner = last.authorUserId === owner;
    const recipient = fromOwner ? conversation.assignedVetUserId : owner;
    if (!recipient) return [];
    const readUpTo = reads.get(`${conversation.id}|${recipient}`);
    return [
      {
        recipient,
        clinicId: conversation.clinicId,
        kind: 'message.received',
        ...messageReceivedText({
          fromOwner,
          ownerName: lookups.nameOf(owner),
          subject: conversation.subject,
          clinicName: lookups.clinics.get(conversation.clinicId)?.name,
          preview: messagePreview(last.body),
        }),
        data: {
          conversationId: conversation.id ?? '',
          ...(conversation.petId ? { petId: conversation.petId } : {}),
        },
        at: last.createdAt,
        readAt: readUpTo && readUpTo >= last.createdAt ? readUpTo : null,
      },
    ];
  });
}

function unseenByRecipient(candidates: Candidate[], input: NotificationInput): Map<string, Candidate[]> {
  const taken = new Set(
    input.existing.flatMap((notification) => [
      notification.dedupeKey ?? '',
      `${notification.kind}|${subjectOf(notification.data)}`,
    ]),
  );
  const perUser = new Map<string, Candidate[]>();
  for (const candidate of candidates) {
    const age = input.now.getTime() - candidate.at.getTime();
    if (age <= 0 || age > NOTIFY_LOOKBACK_MS) continue;
    if (candidate.dedupeKey && taken.has(candidate.dedupeKey)) continue;
    if (taken.has(`${candidate.kind}|${subjectOf(candidate.data)}`)) continue;
    perUser.set(candidate.recipient, [...(perUser.get(candidate.recipient) ?? []), candidate]);
  }
  return perUser;
}

function newestPerKind(list: Candidate[]): Candidate[] {
  const perKind = new Map<NotificationKind, number>();
  return [...list]
    .sort((first, second) => second.at.getTime() - first.at.getTime())
    .filter((candidate) => {
      const seen = perKind.get(candidate.kind) ?? 0;
      perKind.set(candidate.kind, seen + 1);
      return seen < PER_KIND;
    })
    .slice(0, NOTIFICATIONS_PER_USER);
}

function toRow(candidate: Candidate, fixed: boolean, now: Date): NewNotification {
  const fresh = now.getTime() - candidate.at.getTime() < UNREAD_WITHIN_MS;
  const unread = !fixed && (candidate.readAt === undefined ? fresh : candidate.readAt === null);
  const readAt = unread
    ? null
    : (candidate.readAt ??
      new Date(Math.min(candidate.at.getTime() + 2 * HOUR_MS, now.getTime() - MINUTE_MS)));
  const { recipient, at, readAt: _readAt, dedupeKey, ...notice } = candidate;
  return {
    ...notice,
    recipientUserId: recipient,
    ...(dedupeKey ? { dedupeKey } : {}),
    readAt,
    createdAt: at,
    updatedAt: at,
  };
}

export function generatedNotificationRows(input: NotificationInput): NewNotification[] {
  const lookups = lookupsOf(input);
  const candidates = [
    ...input.appointments.flatMap((appointment) => appointmentCandidates(appointment, lookups)),
    ...input.records.flatMap((record) => vaccinationCandidate(record, lookups)),
    ...messageCandidates(input.conversations, lookups),
  ];
  return [...unseenByRecipient(candidates, input)].flatMap(([recipient, list]) =>
    newestPerKind(list).map((candidate) => toRow(candidate, input.fixedUserIds.has(recipient), input.now)),
  );
}
