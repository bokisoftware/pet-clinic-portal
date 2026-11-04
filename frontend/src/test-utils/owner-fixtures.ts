import { HttpResponse, type HttpHandler } from 'msw';
import type { InvoiceDetailResponse, InvoiceSummaryResponse } from '../api/generated/billing';
import type { WeightTrendResponse } from '../api/generated/insights';
import type { Appointment, Availability, Pet, PetRecord, StaffMember } from '../api/generated/portal';
import { clinic, ownerUser } from './fixtures';
import {
  handleGetAvailability,
  handleGetClinic,
  handleGetPet,
  handleListAppointments,
  handleListClinicStaff,
  handleListPetRecords,
  handleListPets,
} from '../api/generated/portal/msw.gen';
import { handleGetPetWeightTrend } from '../api/generated/insights/msw.gen';
import { handleGetInvoice, handleListInvoices } from '../api/generated/billing/msw.gen';

export const NOW = new Date('2026-06-15T09:00:00.000Z');

export const maxPet: Pet = {
  id: '66666666-6666-4666-8666-666666666661',
  ownerId: ownerUser.id,
  clinicId: clinic.id,
  name: 'Max',
  species: 'dog',
  breed: 'Labrador',
  sex: 'male',
  birthDate: '2020-03-01',
  neutered: true,
  microchip: '941000024681357',
  archivedAt: null,
  photoUpdatedAt: null,
  createdAt: '2024-01-10T10:00:00.000Z',
};

export const pepperPet: Pet = {
  ...maxPet,
  id: '66666666-6666-4666-8666-666666666662',
  name: 'Pepper',
  species: 'cat',
  breed: null,
  sex: 'female',
  birthDate: null,
  neutered: false,
  microchip: null,
};

export const vetAnn: StaffMember = {
  id: '77777777-7777-4777-8777-777777777771',
  displayName: 'Dr. Ann James',
  specialties: ['surgery', 'dentistry'],
};

export const vetBen: StaffMember = {
  id: '77777777-7777-4777-8777-777777777772',
  displayName: 'Dr Ben Carter',
  specialties: [],
};

function appointment(
  over: Partial<Appointment> & Pick<Appointment, 'id' | 'startsAt' | 'endsAt'>,
): Appointment {
  return {
    petId: maxPet.id,
    clinicId: clinic.id,
    vetUserId: vetAnn.id,
    status: 'confirmed',
    reason: 'Annual check-up',
    urgency: null,
    triageNote: null,
    cancelledByUserId: null,
    cancelReason: null,
    createdAt: '2026-06-01T08:00:00.000Z',
    petName: 'Max',
    petSpecies: 'dog',
    ownerId: ownerUser.id,
    ownerDisplayName: ownerUser.displayName,
    vetDisplayName: vetAnn.displayName,
    ...over,
  };
}

export const upcomingCheckup = appointment({
  id: '88888888-8888-4888-8888-888888888881',
  startsAt: '2026-06-17T08:00:00.000Z',
  endsAt: '2026-06-17T08:30:00.000Z',
});

export const soonLimp = appointment({
  id: '88888888-8888-4888-8888-888888888882',
  petId: pepperPet.id,
  petName: 'Pepper',
  petSpecies: 'cat',
  status: 'requested',
  reason: 'Limping on the left paw',
  startsAt: '2026-06-15T10:00:00.000Z',
  endsAt: '2026-06-15T10:30:00.000Z',
  vetUserId: vetBen.id,
  vetDisplayName: vetBen.displayName,
});

export const pastDental = appointment({
  id: '88888888-8888-4888-8888-888888888883',
  status: 'completed',
  reason: 'Dental cleaning',
  startsAt: '2026-05-02T08:00:00.000Z',
  endsAt: '2026-05-02T09:00:00.000Z',
});

export const pastCancelled = appointment({
  id: '88888888-8888-4888-8888-888888888884',
  petId: pepperPet.id,
  petName: 'Pepper',
  petSpecies: 'cat',
  status: 'cancelled',
  reason: 'Ear infection',
  startsAt: '2026-04-10T12:00:00.000Z',
  endsAt: '2026-04-10T12:30:00.000Z',
});

export const ownerAppointments = [upcomingCheckup, soonLimp, pastDental, pastCancelled];

function record(
  over: Partial<PetRecord> & Pick<PetRecord, 'id' | 'kind' | 'occurredAt' | 'data'>,
): PetRecord {
  return {
    petId: maxPet.id,
    clinicId: clinic.id,
    authorUserId: vetAnn.id,
    summary: null,
    explainable: over.kind === 'lab' || over.kind === 'imaging' || over.kind === 'visit',
    createdAt: over.occurredAt,
    ...over,
  };
}

export const maxRecords: PetRecord[] = [
  record({
    id: '99999999-9999-4999-8999-999999999991',
    kind: 'weight',
    occurredAt: '2026-06-01T09:00:00.000Z',
    data: { kg: 31.2 },
  }),
  record({
    id: '99999999-9999-4999-8999-999999999992',
    kind: 'weight',
    occurredAt: '2026-03-01T09:00:00.000Z',
    data: { kg: 30 },
  }),
  record({
    id: '99999999-9999-4999-8999-999999999993',
    kind: 'vaccination',
    occurredAt: '2025-06-20T09:00:00.000Z',
    data: { vaccine: 'Rabies', nextDueAt: '2026-06-20' },
  }),
  record({
    id: '99999999-9999-4999-8999-999999999994',
    kind: 'visit',
    occurredAt: '2026-05-02T08:00:00.000Z',
    data: {
      diagnosis: 'Tartar build-up',
      medications: [{ name: 'Chlorhexidine gel', dosage: 'twice daily', durationDays: 7 }],
    },
    summary: 'Teeth cleaned under sedation.',
  }),
  record({
    id: '99999999-9999-4999-8999-999999999995',
    kind: 'note',
    occurredAt: '2026-01-05T09:00:00.000Z',
    data: { text: 'Loves carrots' },
  }),
];

export const pepperRecords: PetRecord[] = [
  record({
    id: '99999999-9999-4999-8999-999999999996',
    petId: pepperPet.id,
    kind: 'vaccination',
    occurredAt: '2025-05-01T09:00:00.000Z',
    data: { vaccine: 'Feline flu', nextDueAt: '2026-05-01' },
  }),
];

export const issuedInvoice: InvoiceDetailResponse = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  number: 'NP-2026-0042',
  status: 'issued',
  clinicId: clinic.id,
  clinicName: clinic.name,
  petId: maxPet.id,
  petName: 'Max',
  ownerUserId: ownerUser.id,
  appointmentId: pastDental.id,
  followUpOfInvoiceId: null,
  serviceDate: '2026-05-02',
  totalCents: 8500,
  currency: 'EUR',
  createdAt: '2026-05-02T10:00:00.000Z',
  issuedAt: '2026-05-02T10:00:00.000Z',
  paidAt: null,
  voidedAt: null,
  lines: [
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1',
      code: 'DENT',
      description: 'Dental cleaning',
      quantity: 1,
      unitPriceCents: 7000,
      totalCents: 7000,
    },
    {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
      code: null,
      description: 'Chlorhexidine gel',
      quantity: 3,
      unitPriceCents: 500,
      totalCents: 1500,
    },
  ],
  payment: null,
};

export const paidInvoice: InvoiceDetailResponse = {
  ...issuedInvoice,
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
  number: 'NP-2026-0017',
  status: 'paid',
  petId: pepperPet.id,
  petName: 'Pepper',
  totalCents: '3000',
  issuedAt: '2026-04-10T13:00:00.000Z',
  paidAt: '2026-04-11T08:00:00.000Z',
  payment: {
    id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
    method: 'card',
    reference: 'pay_123',
    amountCents: 3000,
    currency: 'EUR',
    paidAt: '2026-04-11T08:00:00.000Z',
  },
};

export function summaryOf(invoice: InvoiceDetailResponse): InvoiceSummaryResponse {
  return {
    id: invoice.id,
    number: invoice.number,
    status: invoice.status,
    clinicId: invoice.clinicId,
    clinicName: invoice.clinicName,
    petId: invoice.petId,
    petName: invoice.petName,
    appointmentId: invoice.appointmentId,
    followUpOfInvoiceId: null,
    totalCents: invoice.totalCents,
    currency: invoice.currency,
    issuedAt: invoice.issuedAt,
    paidAt: invoice.paidAt,
    createdAt: invoice.createdAt,
  };
}

export const maxWeightTrend: WeightTrendResponse = {
  petId: maxPet.id,
  points: 2,
  history: [
    { measuredAt: '2026-03-01T09:00:00.000Z', kg: 30 },
    { measuredAt: '2026-06-01T09:00:00.000Z', kg: 31.2 },
  ],
  slopeKgPerMonth: 0.4,
  slopePctPerMonth: 1.3,
  lastKg: 31.2,
  lastMeasuredAt: '2026-06-01T09:00:00.000Z',
  expectedKg: 30.5,
  deltaPct: 2.3,
  anomaly: false,
  projection: [],
  verdict: 'gaining',
};

export function availabilityFor(date: string, vetUserId: string, durationMinutes: number): Availability {
  const at = (time: string) => `${date}T${time}:00.000Z`;
  return {
    date,
    timezone: 'UTC',
    vetUserId,
    durationMinutes,
    slots: [
      { startsAt: at('08:00'), endsAt: at('08:30') },
      { startsAt: at('13:30'), endsAt: at('14:00') },
      { startsAt: at('17:30'), endsAt: at('18:00') },
    ],
  };
}

export type OwnerData = {
  pets: Pet[];
  appointments: Appointment[];
  records: Record<string, PetRecord[]>;
  staff: StaffMember[];
  invoices: InvoiceDetailResponse[];
};

export function ownerData(): OwnerData {
  return {
    pets: [maxPet, pepperPet],
    appointments: [...ownerAppointments],
    records: { [maxPet.id]: maxRecords, [pepperPet.id]: pepperRecords },
    staff: [vetAnn, vetBen],
    invoices: [issuedInvoice, paidInvoice],
  };
}

export function ownerHandlers(data: OwnerData): HttpHandler[] {
  return [
    handleGetClinic(() => HttpResponse.json({ ...clinic, timezone: 'UTC' })),
    handleListClinicStaff(() => HttpResponse.json(data.staff)),
    handleGetAvailability(({ request }) => {
      const url = new URL(request.url);
      return HttpResponse.json(
        availabilityFor(
          url.searchParams.get('date') ?? '',
          url.searchParams.get('vetUserId') ?? '',
          Number(url.searchParams.get('durationMinutes')),
        ),
      );
    }),
    handleListPets(() => HttpResponse.json(data.pets)),
    handleGetPet(({ params }) => {
      const pet = data.pets.find((p) => p.id === params['id']);
      return pet
        ? HttpResponse.json(pet)
        : HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Pet not found' } }, { status: 404 });
    }),
    handleListPetRecords(({ params }) => HttpResponse.json(data.records[String(params['id'])] ?? [])),
    handleListAppointments(() => HttpResponse.json(data.appointments)),
    handleGetPetWeightTrend(() => HttpResponse.json(maxWeightTrend)),
    handleListInvoices(({ request }) => {
      const petId = new URL(request.url).searchParams.get('petId');
      const items = data.invoices.filter((i) => !petId || i.petId === petId).map(summaryOf);
      return HttpResponse.json({ items, total: items.length, page: 1, pageSize: 100 });
    }),
    handleGetInvoice(({ params }) => {
      const invoice = data.invoices.find((i) => i.id === params['id']);
      return invoice
        ? HttpResponse.json(invoice)
        : HttpResponse.json(
            { title: 'Not Found', detail: 'Invoice not found', status: 404 },
            { status: 404 },
          );
    }),
  ];
}
