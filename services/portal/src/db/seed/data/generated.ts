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
import {
  ALLERGY_SEVERITIES,
  APPOINTMENT_STATUSES,
  ASSISTANT_MESSAGE_ROLES,
  CONVERSATION_STATUSES,
  LAB_FLAGS,
  PET_SEXES,
  PET_SPECIES,
  RECORD_KINDS,
  URGENCIES,
} from '../../../common/vocabulary.js';
import { EnumOf, Id } from '../../../common/schema.js';
import type { ImagingModality } from '../../../common/vocabulary.js';
import { VisitMedication } from '../../../common/record-data.js';
import { OpeningHoursSchema, TimeOfDay } from '../../../common/opening-hours.js';

const IsoDate = Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' });
const GeneratedRecordData = Type.Union([
  Type.Object({ kg: Type.Number() }),
  Type.Object({ vaccine: Type.String(), nextDueAt: Type.Optional(IsoDate) }),
  Type.Object({
    diagnosis: Type.String(),
    medications: Type.Array(VisitMedication),
    followUpAt: Type.Optional(IsoDate),
  }),
  Type.Object({ text: Type.String() }),
  Type.Object({
    test: Type.String(),
    result: Type.String(),
    unit: Type.String(),
    referenceRange: Type.String(),
    flag: EnumOf(LAB_FLAGS),
  }),
  Type.Object({
    modality: EnumOf(['xray', 'ultrasound'] as const satisfies readonly ImagingModality[]),
    region: Type.String(),
    findings: Type.String(),
  }),
  Type.Object({ procedure: Type.String() }),
  Type.Object({
    substance: Type.String(),
    reaction: Type.String(),
    severity: EnumOf(ALLERGY_SEVERITIES),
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
      openingHours: OpeningHoursSchema,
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
      species: EnumOf(PET_SPECIES),
      breed: Type.String(),
      sex: EnumOf(PET_SEXES),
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
      time: TimeOfDay,
      minutes: Type.Integer({ minimum: 5 }),
      status: EnumOf(APPOINTMENT_STATUSES),
      reason: Type.String(),
      urgency: EnumOf(URGENCIES),
      bookedDate: IsoDate,
      bookedTime: TimeOfDay,
      cancelReason: Type.Union([Type.String(), Type.Null()]),
    }),
  ),
  records: Type.Array(
    Type.Object({
      id: Id,
      petId: Id,
      clinicId: Id,
      authorUserId: Id,
      kind: EnumOf(RECORD_KINDS),
      date: IsoDate,
      time: TimeOfDay,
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
  status: EnumOf(CONVERSATION_STATUSES),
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
      role: EnumOf(ASSISTANT_MESSAGE_ROLES),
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

function overlaps(
  first: { startsAt: Date; endsAt: Date },
  second: { startsAt: Date; endsAt: Date },
): boolean {
  return first.startsAt < second.endsAt && second.startsAt < first.endsAt;
}

export type SeedContext = { now: Date; timezoneOf: (clinicId: string) => string; passwordHash: string };

export function generatedRows(
  data: GeneratedData,
  context: SeedContext,
  fixedAppointments: NewAppointment[],
): GeneratedRows {
  return {
    ...shiftedRows(data, weekShiftDays(data.anchor, context.now), context, fixedAppointments),
    managerIds: data.managers,
  };
}

type ShortDay = { times: string[] };

const SANDBOX_SUNDAY: ShortDay = {
  times: [
    '10:00',
    '10:30',
    '11:00',
    '11:30',
    '12:00',
    '12:30',
    '13:00',
    '13:30',
    '14:00',
    '14:30',
    '15:00',
    '15:30',
  ],
};

export function sandboxRows(data: SandboxData, context: SeedContext): Omit<GeneratedRows, 'managerIds'> {
  return shiftedRows(
    data,
    dayShiftDays(data.anchor, context.now),
    { ...context, sunday: SANDBOX_SUNDAY },
    [],
  );
}

function shiftedRows(
  data: RowData,
  shift: number,
  { now, timezoneOf, passwordHash, sunday }: SeedContext & { sunday?: ShortDay },
  fixedAppointments: NewAppointment[],
): Omit<GeneratedRows, 'managerIds'> {
  const at = (clinicId: string, date: string, time: string) =>
    zonedTimeToUtc(addDaysIso(date, shift), time, timezoneOf(clinicId));
  const sundayTaken = new Set<string>();
  const visitTime = (appointment: { vetUserId: string; date: string; time: string }): string => {
    const day = addDaysIso(appointment.date, shift);
    if (!sunday || new Date(`${day}T00:00:00Z`).getUTCDay() !== 0) return appointment.time;
    const free = sunday.times.find((time) => !sundayTaken.has(`${appointment.vetUserId}|${day}|${time}`));
    const time = free ?? sunday.times[0] ?? appointment.time;
    sundayTaken.add(`${appointment.vetUserId}|${day}|${time}`);
    return time;
  };

  const fixedByVet = new Map<string, { startsAt: Date; endsAt: Date }[]>();
  for (const fixed of fixedAppointments) {
    if (!(fixed.startsAt instanceof Date) || !(fixed.endsAt instanceof Date)) continue;
    const list = fixedByVet.get(fixed.vetUserId) ?? [];
    list.push({ startsAt: fixed.startsAt, endsAt: fixed.endsAt });
    fixedByVet.set(fixed.vetUserId, list);
  }

  const appointments: NewAppointment[] = [];
  const keptVisits = new Set<string>();
  for (const appointment of data.appointments) {
    const startsAt = at(appointment.clinicId, appointment.date, visitTime(appointment));
    const span = { startsAt, endsAt: addMinutes(startsAt, appointment.minutes) };
    const isFuture = appointment.status === 'requested' || appointment.status === 'confirmed';
    const inProgress = isFuture && span.startsAt <= now && span.endsAt > now;
    const status = seededStatus(appointment.status, isFuture && span.endsAt <= now, inProgress, () =>
      passedStatus(appointment.id),
    );
    if ((fixedByVet.get(appointment.vetUserId) ?? []).some((fixed) => overlaps(fixed, span))) continue;
    const bookedAt = at(appointment.clinicId, appointment.bookedDate, appointment.bookedTime);
    appointments.push({
      id: appointment.id,
      petId: appointment.petId,
      clinicId: appointment.clinicId,
      vetUserId: appointment.vetUserId,
      ...span,
      status,
      reason: appointment.reason,
      urgency: appointment.urgency,
      cancelReason: appointment.cancelReason,
      createdAt: new Date(
        Math.min(
          bookedAt < startsAt ? bookedAt.getTime() : addMinutes(startsAt, -60).getTime(),
          now.getTime(),
        ),
      ),
    });
    if (appointment.status === 'completed') keptVisits.add(`${appointment.petId}|${appointment.date}`);
  }

  return {
    clinics: data.clinics.map((clinic) => ({ ...clinic, isActive: true })),
    users: [
      ...data.vets.map((vet) => ({
        id: vet.id,
        clinicId: vet.clinicId,
        email: vet.email,
        passwordHash,
        role: 'vet' as const,
        displayName: vet.displayName,
        specialties: vet.specialties,
        isManager: vet.isManager,
        isActive: true,
      })),
      ...data.owners.map((owner) => ({
        id: owner.userId,
        clinicId: owner.clinicId,
        email: owner.email,
        passwordHash,
        role: 'owner' as const,
        displayName: owner.displayName,
        specialties: null,
        isActive: true,
      })),
    ],
    owners: data.owners.map((owner) => ({
      id: owner.ownerId,
      userId: owner.userId,
      clinicId: owner.clinicId,
      phone: owner.phone,
    })),
    pets: data.pets.map((pet) => ({ ...pet, birthDate: addDaysIso(pet.birthDate, shift) })),
    appointments,
    records: data.records
      .filter((visit) => keptVisits.has(`${visit.petId}|${visit.date}`))
      .map((visit) => ({
        id: visit.id,
        petId: visit.petId,
        clinicId: visit.clinicId,
        authorUserId: visit.authorUserId,
        kind: visit.kind,
        occurredAt: at(visit.clinicId, visit.date, visit.time),
        data: shiftRecordData(visit.data, shift),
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
