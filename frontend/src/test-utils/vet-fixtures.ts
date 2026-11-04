import type {
  InvoiceDetailResponse,
  InvoicePageResponse,
  InvoiceSummaryResponse,
  PriceListResponse,
} from '../api/generated/billing';
import type { Appointment, Patient, StaffDetail } from '../api/generated/portal';
import { clinic, managerUser, vetUser } from './fixtures';

export const PET_ID = '66666666-6666-4666-8666-666666666666';
export const OWNER_ID = '11111111-1111-4111-8111-111111111111';

export function appointment(id: string, over: Partial<Appointment> = {}): Appointment {
  return {
    id,
    petId: PET_ID,
    clinicId: clinic.id,
    vetUserId: vetUser.id,
    startsAt: '2026-06-17T09:00:00.000Z',
    endsAt: '2026-06-17T09:30:00.000Z',
    status: 'confirmed',
    reason: 'Annual check-up',
    urgency: null,
    triageNote: null,
    cancelledByUserId: null,
    cancelReason: null,
    createdAt: '2026-06-01T10:00:00.000Z',
    petName: 'Rex',
    petSpecies: 'dog',
    ownerId: OWNER_ID,
    ownerDisplayName: 'Mia Owner',
    vetDisplayName: vetUser.displayName,
    ...over,
  };
}

export function patient(
  id: string,
  over: Partial<Patient['pet']> = {},
  owner: Partial<Patient['owner']> = {},
): Patient {
  return {
    pet: {
      id,
      ownerId: OWNER_ID,
      clinicId: clinic.id,
      name: 'Rex',
      species: 'dog',
      breed: 'Labrador',
      sex: 'male',
      birthDate: '2020-03-01',
      neutered: true,
      microchip: '941000012345678',
      archivedAt: null,
      photoUpdatedAt: null,
      createdAt: '2025-01-01T10:00:00.000Z',
      ...over,
    },
    owner: {
      id: OWNER_ID,
      displayName: 'Mia Owner',
      email: 'mia@example.com',
      phone: '+381 60 123 4567',
      portalActive: true,
      ...owner,
    },
  };
}

export const team: StaffDetail[] = [
  {
    id: vetUser.id,
    displayName: vetUser.displayName,
    specialties: ['general'],
    email: vetUser.email,
    isActive: true,
    isManager: false,
    clinicId: clinic.id,
  },
  {
    id: managerUser.id,
    displayName: managerUser.displayName,
    specialties: ['surgery', 'dentistry'],
    email: managerUser.email,
    isActive: true,
    isManager: true,
    clinicId: clinic.id,
  },
  {
    id: '77777777-7777-4777-8777-777777777777',
    displayName: 'Dr Old Timer',
    specialties: [],
    email: 'old@test.com',
    isActive: false,
    isManager: false,
    clinicId: clinic.id,
  },
];

export const priceList: PriceListResponse = {
  clinicId: clinic.id,
  clinicName: clinic.name,
  clinicTimezone: 'Europe/Berlin',
  currency: 'EUR',
  updatedAt: '2026-05-01T10:00:00Z',
  items: [
    { code: 'EXAM', name: 'General examination', unitPriceCents: 3500 },
    { code: 'VAC', name: 'Vaccination', unitPriceCents: 2000 },
  ],
};

export function invoiceSummary(
  id: string,
  over: Partial<InvoiceSummaryResponse> = {},
): InvoiceSummaryResponse {
  return {
    id,
    number: `INV-2026-${id.slice(0, 4)}`,
    status: 'draft',
    clinicId: clinic.id,
    clinicName: clinic.name,
    petId: PET_ID,
    petName: 'Rex',
    appointmentId: '88888888-8888-4888-8888-888888888888',
    followUpOfInvoiceId: null,
    totalCents: 5500,
    currency: 'EUR',
    issuedAt: null,
    paidAt: null,
    createdAt: '2026-06-17T10:00:00Z',
    ...over,
  };
}

export function invoicePage(items: InvoiceSummaryResponse[]): InvoicePageResponse {
  return { items, total: items.length, page: 1, pageSize: 50 };
}

export function invoiceDetail(id: string, over: Partial<InvoiceDetailResponse> = {}): InvoiceDetailResponse {
  return {
    id,
    number: 'INV-2026-0001',
    status: 'draft',
    clinicId: clinic.id,
    clinicName: clinic.name,
    petId: PET_ID,
    petName: 'Rex',
    ownerUserId: OWNER_ID,
    appointmentId: '88888888-8888-4888-8888-888888888888',
    followUpOfInvoiceId: null,
    serviceDate: '2026-06-17',
    totalCents: 5500,
    currency: 'EUR',
    createdAt: '2026-06-17T10:00:00Z',
    issuedAt: null,
    paidAt: null,
    voidedAt: null,
    lines: [
      {
        id: '99999999-9999-4999-8999-999999999991',
        code: 'EXAM',
        description: 'General examination',
        quantity: 1,
        unitPriceCents: 3500,
        totalCents: 3500,
      },
      {
        id: '99999999-9999-4999-8999-999999999992',
        code: 'VAC',
        description: 'Vaccination',
        quantity: 1,
        unitPriceCents: 2000,
        totalCents: 2000,
      },
    ],
    payment: null,
    ...over,
  };
}
