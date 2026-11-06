import { formatDay, formatWhen, recordCitationLabel } from '../../../common/notify-text.js';
import { addHours, addMinutes, DAY_MS, HOUR_MS, zonedDateIso, zonedTimeHm } from '../../../common/time.js';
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
const PREVIEW_CHARS = 140;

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

export function assistantChatRows(
  chats: GeneratedAssistantChat[],
  now: Date,
  articleTitles: ReadonlyMap<string, string>,
  records: ReadonlyMap<string, NewRecord>,
  timezoneOf: (clinicId: string) => string,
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

function relativeDay(startsAt: Date, at: Date, timeZone: string): string {
  const day = zonedDateIso(startsAt, timeZone);
  if (day === zonedDateIso(at, timeZone)) return 'today';
  if (day === zonedDateIso(addHours(at, 24), timeZone)) return 'tomorrow';
  return `on ${day}`;
}

export function generatedNotificationRows(input: NotificationInput): NewNotification[] {
  const { now } = input;
  const users = new Map(input.users.map((u) => [u.id ?? '', u]));
  const ownerUser = new Map(input.owners.map((o) => [o.id ?? '', o.userId]));
  const pets = new Map(input.pets.map((p) => [p.id ?? '', p]));
  const clinics = new Map(input.clinics.map((c) => [c.id ?? '', c]));
  const nameOf = (userId: string) => users.get(userId)?.displayName ?? 'Your vet';
  const candidates: Candidate[] = [];

  for (const a of input.appointments) {
    const pet = pets.get(a.petId);
    const clinic = clinics.get(a.clinicId);
    const owner = pet ? ownerUser.get(pet.ownerId) : undefined;
    if (!pet || !clinic || !owner || !(a.startsAt instanceof Date) || !(a.endsAt instanceof Date)) continue;
    const created = a.createdAt instanceof Date ? a.createdAt : a.startsAt;
    const when = formatWhen(a.startsAt, clinic.timezone);
    const data = { petId: a.petId, appointmentId: a.id ?? '' };
    const vetName = nameOf(a.vetUserId);
    const upcoming = a.startsAt > now;
    if (a.status === 'completed' && now.getTime() - a.endsAt.getTime() < COMPLETED_WITHIN_MS)
      candidates.push({
        recipient: owner,
        clinicId: a.clinicId,
        kind: 'appointment.completed',
        title: `Visit summary for ${pet.name} is ready`,
        body: `${vetName} completed the visit for ${pet.name}.`,
        data,
        at: addMinutes(a.endsAt, 20),
      });
    if (a.status === 'confirmed' && upcoming) {
      candidates.push({
        recipient: owner,
        clinicId: a.clinicId,
        kind: 'appointment.confirmed',
        title: `Confirmed: ${pet.name}, ${when} with ${vetName}`,
        body: `Your appointment for ${pet.name} has been confirmed by ${vetName}.`,
        data,
        at: new Date(Math.min(addHours(created, 3).getTime(), now.getTime() - 2 * HOUR_MS)),
      });
      const remindAt = new Date(a.startsAt.getTime() - REMINDER_LEAD_MS);
      candidates.push({
        recipient: owner,
        clinicId: a.clinicId,
        kind: 'appointment.reminder',
        title: `Reminder: ${pet.name} ${relativeDay(a.startsAt, remindAt, clinic.timezone)} at ${zonedTimeHm(a.startsAt, clinic.timezone)}`,
        body: `Your appointment for ${pet.name} is coming up. See you soon.`,
        data,
        at: remindAt,
        dedupeKey: `appointment.reminder:${a.id}`,
      });
    }
    if (a.status === 'requested' && upcoming) {
      const ownerName = nameOf(owner);
      candidates.push({
        recipient: a.vetUserId,
        clinicId: a.clinicId,
        kind: 'appointment.requested',
        title: `New booking: ${pet.name}, ${when}`,
        body: `${ownerName} requested an appointment for ${pet.name}: ${a.reason}`,
        data,
        at: addMinutes(created, 2),
      });
    }
    if (a.status === 'cancelled')
      candidates.push({
        recipient: a.vetUserId,
        clinicId: a.clinicId,
        kind: 'appointment.cancelled',
        title: `Cancelled: ${pet.name}, ${when}`,
        body: a.cancelReason ? `Reason: ${a.cancelReason}` : `The appointment for ${pet.name} was cancelled.`,
        data,
        at: addHours(a.startsAt, -26),
      });
  }

  for (const r of input.records) {
    if (r.kind !== 'vaccination' || !('nextDueAt' in r.data) || !r.data.nextDueAt) continue;
    const due = Date.parse(r.data.nextDueAt);
    const pet = pets.get(r.petId);
    const owner = pet ? ownerUser.get(pet.ownerId) : undefined;
    if (!pet || !owner || Math.abs(due - now.getTime()) > DUE_WINDOW_MS) continue;
    candidates.push({
      recipient: owner,
      clinicId: r.clinicId,
      kind: 'vaccination.due',
      title: `${pet.name}: ${r.data.vaccine} due on ${formatDay(r.data.nextDueAt)}`,
      body: `${pet.name}'s ${r.data.vaccine} vaccination is due soon. Book a visit to keep it up to date.`,
      data: { petId: r.petId, recordId: r.id ?? '' },
      at: new Date(Math.min(due - 14 * DAY_MS, now.getTime() - 3 * HOUR_MS)),
      dedupeKey: `vaccination.due:${r.id}`,
    });
  }

  const reads = new Map(
    input.conversations.reads.map((r) => [`${r.conversationId}|${r.userId}`, r.lastReadAt] as const),
  );
  for (const c of input.conversations.conversations) {
    const last = input.conversations.messages.filter((m) => m.conversationId === c.id).at(-1);
    const owner = ownerUser.get(c.ownerId);
    if (!last || !owner || !(last.createdAt instanceof Date)) continue;
    const byOwner = last.authorUserId === owner;
    const recipient = byOwner ? c.assignedVetUserId : owner;
    if (!recipient) continue;
    const readUpTo = reads.get(`${c.id}|${recipient}`);
    const preview =
      last.body.length > PREVIEW_CHARS ? `${last.body.slice(0, PREVIEW_CHARS - 1)}…` : last.body;
    candidates.push({
      recipient,
      clinicId: c.clinicId,
      kind: 'message.received',
      title: byOwner
        ? `${nameOf(owner)}: ${c.subject}`
        : `New message from ${clinics.get(c.clinicId)?.name ?? 'your clinic'}`,
      body: preview,
      data: { conversationId: c.id ?? '', ...(c.petId ? { petId: c.petId } : {}) },
      at: last.createdAt,
      readAt: readUpTo && readUpTo >= last.createdAt ? readUpTo : null,
    });
  }

  const taken = new Set(input.existing.flatMap((n) => [n.dedupeKey ?? '', `${n.kind}|${subjectOf(n.data)}`]));
  const perUser = new Map<string, Candidate[]>();
  for (const candidate of candidates) {
    const age = now.getTime() - candidate.at.getTime();
    if (age <= 0 || age > NOTIFY_LOOKBACK_MS) continue;
    if (candidate.dedupeKey && taken.has(candidate.dedupeKey)) continue;
    if (taken.has(`${candidate.kind}|${subjectOf(candidate.data)}`)) continue;
    const list = perUser.get(candidate.recipient) ?? [];
    list.push(candidate);
    perUser.set(candidate.recipient, list);
  }

  const rows: NewNotification[] = [];
  for (const [recipient, list] of perUser) {
    const fixed = input.fixedUserIds.has(recipient);
    const perKind = new Map<NotificationKind, number>();
    const newest = list
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .filter((n) => {
        const seen = perKind.get(n.kind) ?? 0;
        perKind.set(n.kind, seen + 1);
        return seen < PER_KIND;
      })
      .slice(0, NOTIFICATIONS_PER_USER);
    newest.forEach((n) => {
      const fresh = now.getTime() - n.at.getTime() < UNREAD_WITHIN_MS;
      const unread = !fixed && (n.readAt === undefined ? fresh : n.readAt === null);
      const readAt = unread
        ? null
        : (n.readAt ?? new Date(Math.min(n.at.getTime() + 2 * HOUR_MS, now.getTime() - MINUTE_MS)));
      const { recipient: _recipient, at, readAt: _readAt, dedupeKey, ...notice } = n;
      rows.push({
        ...notice,
        recipientUserId: recipient,
        ...(dedupeKey ? { dedupeKey } : {}),
        readAt,
        createdAt: at,
        updatedAt: at,
      });
    });
  }
  return rows;
}
