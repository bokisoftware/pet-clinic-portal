import { readFileSync } from 'node:fs';
import { Type, type Static } from '@sinclair/typebox';
import { addDaysIso, addMinutes, DAY_MS, zonedDateIso, zonedTimeToUtc } from '../../../common/time.js';
import { parseOrThrow } from '../../../common/http/validation.js';
import type { NewAppointment } from '../../schema/appointments.js';
import type { NewClinic } from '../../schema/clinics.js';
import type { NewOwner } from '../../schema/owners.js';
import type { NewPet } from '../../schema/pets.js';
import type { NewRecord, RecordData } from '../../schema/records.js';
import type { NewUser } from '../../schema/users.js';

const Id = Type.String({ format: 'uuid' });
const IsoDate = Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const Clock = Type.String({ pattern: '^\\d{2}:\\d{2}$' });
const Span = Type.Union([Type.Object({ open: Clock, close: Clock }), Type.Null()]);
const Medication = Type.Object({
  name: Type.String(),
  dosage: Type.String(),
  durationDays: Type.Optional(Type.Integer()),
});
const GeneratedRecordData = Type.Union([
  Type.Object({ kg: Type.Number() }),
  Type.Object({ vaccine: Type.String(), nextDueAt: Type.Optional(IsoDate) }),
  Type.Object({
    diagnosis: Type.String(),
    medications: Type.Array(Medication),
    followUpAt: Type.Optional(IsoDate),
  }),
  Type.Object({ text: Type.String() }),
  Type.Object({
    test: Type.String(),
    result: Type.String(),
    unit: Type.String(),
    referenceRange: Type.String(),
    flag: Type.Union([Type.Literal('low'), Type.Literal('normal'), Type.Literal('high')]),
  }),
  Type.Object({
    modality: Type.Union([Type.Literal('xray'), Type.Literal('ultrasound')]),
    region: Type.String(),
    findings: Type.String(),
  }),
  Type.Object({ procedure: Type.String() }),
  Type.Object({
    substance: Type.String(),
    reaction: Type.String(),
    severity: Type.Union([Type.Literal('mild'), Type.Literal('moderate'), Type.Literal('severe')]),
  }),
]);
type GeneratedRecordData = Static<typeof GeneratedRecordData>;

const rowFields = {
  clinics: Type.Array(
    Type.Object({
      id: Id,
      slug: Type.String(),
      name: Type.String(),
      address: Type.String(),
      timezone: Type.String(),
      openingHours: Type.Object({
        mon: Span,
        tue: Span,
        wed: Span,
        thu: Span,
        fri: Span,
        sat: Span,
        sun: Span,
      }),
    }),
  ),
  vets: Type.Array(
    Type.Object({
      id: Id,
      clinicId: Id,
      email: Type.String(),
      displayName: Type.String(),
      specialties: Type.Array(Type.String()),
      isManager: Type.Boolean(),
    }),
  ),
  owners: Type.Array(
    Type.Object({
      userId: Id,
      ownerId: Id,
      clinicId: Id,
      email: Type.String(),
      displayName: Type.String(),
      phone: Type.String(),
    }),
  ),
  pets: Type.Array(
    Type.Object({
      id: Id,
      ownerId: Id,
      clinicId: Id,
      name: Type.String(),
      species: Type.Union([
        Type.Literal('dog'),
        Type.Literal('cat'),
        Type.Literal('rabbit'),
        Type.Literal('bird'),
        Type.Literal('reptile'),
        Type.Literal('other'),
      ]),
      breed: Type.String(),
      sex: Type.Union([Type.Literal('male'), Type.Literal('female'), Type.Literal('unknown')]),
      birthDate: IsoDate,
      neutered: Type.Boolean(),
      microchip: Type.Union([Type.String(), Type.Null()]),
    }),
  ),
  appointments: Type.Array(
    Type.Object({
      id: Id,
      petId: Id,
      clinicId: Id,
      vetUserId: Id,
      date: IsoDate,
      time: Clock,
      minutes: Type.Integer({ minimum: 5 }),
      status: Type.Union([
        Type.Literal('requested'),
        Type.Literal('confirmed'),
        Type.Literal('completed'),
        Type.Literal('cancelled'),
        Type.Literal('no_show'),
      ]),
      reason: Type.String(),
      urgency: Type.Union([Type.Literal('routine'), Type.Literal('soon'), Type.Literal('urgent')]),
      bookedDate: IsoDate,
      bookedTime: Clock,
      cancelReason: Type.Union([Type.String(), Type.Null()]),
    }),
  ),
  records: Type.Array(
    Type.Object({
      id: Id,
      petId: Id,
      clinicId: Id,
      authorUserId: Id,
      kind: Type.Union([
        Type.Literal('weight'),
        Type.Literal('vaccination'),
        Type.Literal('medication'),
        Type.Literal('visit'),
        Type.Literal('note'),
        Type.Literal('lab'),
        Type.Literal('imaging'),
        Type.Literal('procedure'),
        Type.Literal('allergy'),
      ]),
      date: IsoDate,
      time: Clock,
      data: GeneratedRecordData,
    }),
  ),
};

const Conversation = Type.Object({
  id: Id,
  clinicId: Id,
  ownerId: Id,
  petId: Id,
  subject: Type.String(),
  status: Type.Union([Type.Literal('open'), Type.Literal('closed')]),
  assignedVetUserId: Id,
  messages: Type.Array(
    Type.Object({ authorUserId: Id, minutesAgo: Type.Integer({ minimum: 1 }), body: Type.String() }),
  ),
  reads: Type.Array(Type.Object({ userId: Id, minutesAgo: Type.Integer({ minimum: 1 }) })),
});

const AssistantChat = Type.Object({
  id: Id,
  clinicId: Id,
  ownerId: Id,
  petId: Id,
  title: Type.String(),
  messages: Type.Array(
    Type.Object({
      role: Type.Union([Type.Literal('user'), Type.Literal('assistant')]),
      content: Type.String(),
      minutesAgo: Type.Integer({ minimum: 1 }),
      citations: Type.Array(Type.Union([Type.Object({ articleId: Id }), Type.Object({ recordId: Id })])),
    }),
  ),
});

const extraFields = {
  conversations: Type.Array(Conversation),
  assistantChats: Type.Array(AssistantChat),
};

const SandboxEntry = Type.Object({
  clinicId: Id,
  slug: Type.String(),
  vetUserId: Id,
  secondVetUserId: Id,
  ownerUserId: Id,
  threadPetId: Id,
  anomalyPetId: Id,
});

const SandboxesSchema = Type.Object({
  anchor: IsoDate,
  pool: Type.Array(SandboxEntry),
  ...rowFields,
  ...extraFields,
});

const GeneratedSchema = Type.Object({
  anchor: IsoDate,
  managers: Type.Array(Id),
  ...rowFields,
  ...extraFields,
  sandboxes: SandboxesSchema,
});

export type GeneratedData = Static<typeof GeneratedSchema>;
export type SandboxData = Static<typeof SandboxesSchema>;
export type SandboxEntry = Static<typeof SandboxEntry>;
export type GeneratedConversation = Static<typeof Conversation>;
export type GeneratedAssistantChat = Static<typeof AssistantChat>;
type RowData = Omit<SandboxData, 'anchor' | 'pool' | 'conversations' | 'assistantChats'>;
type SeededStatus = GeneratedData['appointments'][number]['status'];

export type GeneratedRows = {
  clinics: NewClinic[];
  users: NewUser[];
  owners: NewOwner[];
  pets: NewPet[];
  appointments: NewAppointment[];
  records: NewRecord[];
  managerIds: string[];
};

export function loadGenerated(): GeneratedData {
  const raw: unknown = JSON.parse(readFileSync(new URL('../generated.json', import.meta.url), 'utf8'));
  return parseOrThrow(GeneratedSchema, raw, 'generated.json is invalid');
}

export function dayShiftDays(anchor: string, now: Date): number {
  return Math.floor((Date.parse(zonedDateIso(now, 'UTC')) - Date.parse(anchor)) / DAY_MS);
}

export function weekShiftDays(anchor: string, now: Date): number {
  return Math.floor(dayShiftDays(anchor, now) / 7) * 7;
}

function shiftRecordData(data: GeneratedRecordData, shift: number): RecordData {
  if ('vaccine' in data && data.nextDueAt !== undefined)
    return { ...data, nextDueAt: addDaysIso(data.nextDueAt, shift) };
  if ('diagnosis' in data && data.followUpAt !== undefined)
    return { ...data, followUpAt: addDaysIso(data.followUpAt, shift) };
  return data;
}

export function passedStatus(id: string): 'completed' | 'no_show' {
  return Number.parseInt(id.slice(-2), 16) % 10 === 0 ? 'no_show' : 'completed';
}

function overlaps(a: { startsAt: Date; endsAt: Date }, b: { startsAt: Date; endsAt: Date }): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

export function generatedRows(
  data: GeneratedData,
  now: Date,
  timezoneOf: (clinicId: string) => string,
  passwordHash: string,
  fixedAppointments: NewAppointment[],
): GeneratedRows {
  return {
    ...shiftedRows(data, weekShiftDays(data.anchor, now), now, timezoneOf, passwordHash, fixedAppointments),
    managerIds: data.managers,
  };
}

export function sandboxRows(
  data: SandboxData,
  now: Date,
  timezoneOf: (clinicId: string) => string,
  passwordHash: string,
): Omit<GeneratedRows, 'managerIds'> {
  return shiftedRows(data, dayShiftDays(data.anchor, now), now, timezoneOf, passwordHash, []);
}

function shiftedRows(
  data: RowData,
  shift: number,
  now: Date,
  timezoneOf: (clinicId: string) => string,
  passwordHash: string,
  fixedAppointments: NewAppointment[],
): Omit<GeneratedRows, 'managerIds'> {
  const at = (clinicId: string, date: string, time: string) =>
    zonedTimeToUtc(addDaysIso(date, shift), time, timezoneOf(clinicId));

  const fixedByVet = new Map<string, { startsAt: Date; endsAt: Date }[]>();
  for (const a of fixedAppointments) {
    if (!(a.startsAt instanceof Date) || !(a.endsAt instanceof Date)) continue;
    const list = fixedByVet.get(a.vetUserId) ?? [];
    list.push({ startsAt: a.startsAt, endsAt: a.endsAt });
    fixedByVet.set(a.vetUserId, list);
  }

  const appointments: NewAppointment[] = [];
  const keptVisits = new Set<string>();
  for (const a of data.appointments) {
    const startsAt = at(a.clinicId, a.date, a.time);
    const span = { startsAt, endsAt: addMinutes(startsAt, a.minutes) };
    const isFuture = a.status === 'requested' || a.status === 'confirmed';
    const inProgress = isFuture && span.startsAt <= now && span.endsAt > now;
    const status = seededStatus(a.status, isFuture && span.endsAt <= now, inProgress, () =>
      passedStatus(a.id),
    );
    if ((fixedByVet.get(a.vetUserId) ?? []).some((fixed) => overlaps(fixed, span))) continue;
    const bookedAt = at(a.clinicId, a.bookedDate, a.bookedTime);
    appointments.push({
      id: a.id,
      petId: a.petId,
      clinicId: a.clinicId,
      vetUserId: a.vetUserId,
      ...span,
      status,
      reason: a.reason,
      urgency: a.urgency,
      cancelReason: a.cancelReason,
      createdAt: new Date(
        Math.min(
          bookedAt < startsAt ? bookedAt.getTime() : addMinutes(startsAt, -60).getTime(),
          now.getTime(),
        ),
      ),
    });
    if (a.status === 'completed') keptVisits.add(`${a.petId}|${a.date}`);
  }

  return {
    clinics: data.clinics.map((c) => ({ ...c, isActive: true })),
    users: [
      ...data.vets.map((v) => ({
        id: v.id,
        clinicId: v.clinicId,
        email: v.email,
        passwordHash,
        role: 'vet' as const,
        displayName: v.displayName,
        specialties: v.specialties,
        isManager: v.isManager,
        isActive: true,
      })),
      ...data.owners.map((o) => ({
        id: o.userId,
        clinicId: o.clinicId,
        email: o.email,
        passwordHash,
        role: 'owner' as const,
        displayName: o.displayName,
        specialties: null,
        isActive: true,
      })),
    ],
    owners: data.owners.map((o) => ({
      id: o.ownerId,
      userId: o.userId,
      clinicId: o.clinicId,
      phone: o.phone,
    })),
    pets: data.pets.map((p) => ({ ...p, birthDate: addDaysIso(p.birthDate, shift) })),
    appointments,
    records: data.records
      .filter((r) => keptVisits.has(`${r.petId}|${r.date}`))
      .map((r) => ({
        id: r.id,
        petId: r.petId,
        clinicId: r.clinicId,
        authorUserId: r.authorUserId,
        kind: r.kind,
        occurredAt: at(r.clinicId, r.date, r.time),
        data: shiftRecordData(r.data, shift),
      })),
  };
}

function seededStatus(
  planned: SeededStatus,
  passed: boolean,
  inProgress: boolean,
  whenPassed: () => SeededStatus,
): SeededStatus {
  if (passed) return whenPassed();
  return inProgress ? 'confirmed' : planned;
}
