import type { RevenueSummary } from '../api/billing';
import type { TeamMember } from '../api/hooks/useAdminClinicTeam';
import type { DemandForecast, NoShowStats } from '../api/insights';
import type { paths } from '../api/client.generated';
import type { AdminAnswer, Clinic, KnowledgeArticle } from '../api/types';
import { clinic } from './fixtures';

type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never;

export type PatientRow = Json<paths['/api/v1/patients']['get']['responses']['200']>[number];
export type AppointmentRow = Json<paths['/api/v1/appointments']['get']['responses']['200']>[number];

export const northPaws: Clinic = clinic;

export const southTails: Clinic = {
  id: '66666666-6666-4666-8666-666666666666',
  slug: 'south-tails',
  name: 'South Tails',
  address: 'Knez Mihailova 5, Beograd',
  timezone: 'Europe/Belgrade',
  openingHours: {
    mon: { open: '09:00', close: '18:00' },
    tue: { open: '09:00', close: '18:00' },
    wed: null,
    thu: { open: '09:00', close: '18:00' },
    fri: { open: '09:00', close: '18:00' },
    sat: null,
    sun: null,
  },
  isActive: false,
};

export const adminClinics: Clinic[] = [southTails, northPaws];

export const vetAna: TeamMember = {
  id: '33333333-3333-4333-8333-333333333333',
  displayName: 'Dr Ana Vet',
  specialties: ['surgery', 'dentistry'],
  email: 'ana@test.com',
  isActive: true,
  isManager: false,
  clinicId: northPaws.id,
};

export const vetMarko: TeamMember = {
  id: '44444444-4444-4444-8444-444444444444',
  displayName: 'Dr Marko Manager',
  specialties: [],
  email: 'marko@test.com',
  isActive: true,
  isManager: true,
  clinicId: northPaws.id,
};

export const vetFormer: TeamMember = {
  id: '77777777-7777-4777-8777-777777777777',
  displayName: 'Dr Zoran Former',
  specialties: ['exotics'],
  email: 'zoran@test.com',
  isActive: false,
  isManager: false,
  clinicId: northPaws.id,
};

export const team: TeamMember[] = [vetMarko, vetAna, vetFormer];

export function patientRow(
  id: string,
  name: string,
  species: PatientRow['pet']['species'],
  owner: string,
  archivedAt: string | null = null,
): PatientRow {
  return {
    pet: {
      id,
      ownerId: `${id.slice(0, -4)}0000`,
      clinicId: northPaws.id,
      name,
      species,
      breed: species === 'dog' ? 'Labrador' : null,
      sex: 'female',
      birthDate: '2020-04-01',
      neutered: true,
      microchip: `9410000${id.slice(-4)}`,
      archivedAt,
      photoUpdatedAt: null,
      createdAt: '2025-01-10T10:00:00.000Z',
    },
    owner: {
      id: `${id.slice(0, -4)}0000`,
      displayName: owner,
      email: `${owner.split(' ')[0]?.toLowerCase() ?? 'owner'}@example.com`,
      phone: '+381 60 111 2222',
      portalActive: true,
    },
  };
}

export const patients: PatientRow[] = [
  patientRow('88888888-8888-4888-8888-888888880001', 'Rex', 'dog', 'Mia Owner'),
  patientRow('88888888-8888-4888-8888-888888880002', 'Luna', 'cat', 'Ivan Petrovic'),
  patientRow(
    '88888888-8888-4888-8888-888888880003',
    'Kiki',
    'bird',
    'Jelena Jovic',
    '2026-05-01T08:00:00.000Z',
  ),
];

export function appointmentRow(
  id: string,
  status: AppointmentRow['status'],
  vet: TeamMember,
  startsAt: string,
): AppointmentRow {
  return {
    id,
    petId: '88888888-8888-4888-8888-888888880001',
    clinicId: northPaws.id,
    vetUserId: vet.id,
    startsAt,
    endsAt: startsAt.replace(':00:00', ':30:00'),
    status,
    reason: 'Annual check-up',
    urgency: 'routine',
    triageNote: null,
    cancelledByUserId: null,
    cancelReason: null,
    createdAt: '2026-09-01T08:00:00.000Z',
    petName: 'Rex',
    petSpecies: 'dog',
    ownerId: '11111111-1111-4111-8111-111111111111',
    ownerDisplayName: 'Mia Owner',
    vetDisplayName: vet.displayName,
  };
}

export const recentAppointments: AppointmentRow[] = [
  appointmentRow('99999999-9999-4999-8999-999999990001', 'completed', vetAna, '2026-10-20T09:00:00.000Z'),
  appointmentRow('99999999-9999-4999-8999-999999990002', 'completed', vetAna, '2026-10-21T09:00:00.000Z'),
  appointmentRow('99999999-9999-4999-8999-999999990003', 'no_show', vetMarko, '2026-10-22T09:00:00.000Z'),
];

export const revenue: RevenueSummary = {
  from: '2025-11-01',
  to: '2026-10-31',
  totals: [{ currency: 'EUR', issuedCents: 420000, paidCents: 380000, outstandingCents: 40000 }],
  countsByStatus: { draft: 1, issued: 3, paid: 20, void: 0 },
  months: [
    { month: '2026-08', currency: 'EUR', issuedCents: 120000, paidCents: 110000, issuedCount: 8 },
    { month: '2026-09', currency: 'EUR', issuedCents: 150000, paidCents: 140000, issuedCount: 9 },
    { month: '2026-10', currency: 'EUR', issuedCents: '150000', paidCents: '130000', issuedCount: 7 },
    { month: '2026-10', currency: 'RSD', issuedCents: 999999, paidCents: 0, issuedCount: 1 },
  ],
};

export const forecast: DemandForecast = {
  clinicId: northPaws.id,
  clinicName: northPaws.name,
  timezone: 'Europe/Belgrade',
  today: '2026-10-31',
  method: 'weekday-average',
  interval: 0.8,
  days: [
    { date: '2026-11-01', weekday: 'Sun', expected: 0.4, lower: 0, upper: 1.2, booked: 0 },
    { date: '2026-11-02', weekday: 'Mon', expected: 6.5, lower: 4.1, upper: 8.9, booked: 3 },
  ],
  weekdayAverages: [{ weekday: 'Mon', average: 6.5 }],
  actuals: [
    { date: '2026-10-29', count: 5 },
    { date: '2026-10-30', count: 7 },
    { date: '2026-10-31', count: 2 },
  ],
};

export const noShowStats: NoShowStats = {
  clinicId: northPaws.id,
  clinicName: northPaws.name,
  timezone: 'Europe/Belgrade',
  overall: { label: 'All', finished: 40, noShows: 5, rate: 0.125 },
  byWeekday: [
    { label: 'Mon', finished: 20, noShows: 3, rate: 0.15 },
    { label: 'Tue', finished: 20, noShows: 2, rate: 0.1 },
    { label: 'Wed', finished: 0, noShows: 0, rate: null },
  ],
  byLeadTime: [],
  byMonth: [],
};

export const articles: KnowledgeArticle[] = [
  {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0001',
    clinicId: null,
    title: 'Vaccination schedule for puppies',
    body: 'Puppies need a series of shots.\n\n- 6 weeks: DHPP\n- 10 weeks: DHPP',
    species: ['dog'],
    published: true,
    createdAt: '2026-01-05T09:00:00.000Z',
    updatedAt: '2026-03-10T09:00:00.000Z',
    chunkCount: 3,
  },
  {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0002',
    clinicId: northPaws.id,
    title: 'North Paws parking',
    body: 'Park behind the building.',
    species: null,
    published: false,
    createdAt: '2026-02-01T09:00:00.000Z',
    updatedAt: '2026-02-02T09:00:00.000Z',
    chunkCount: 0,
  },
];

export const answer: AdminAnswer = {
  answer: 'North Paws completed 42 appointments this month.',
  toolCalls: [
    {
      name: 'countAppointments',
      arguments: { clinicId: northPaws.id, from: '2026-10-01', status: 'completed' },
      result: { count: 42 },
    },
    {
      name: 'noShowRate',
      arguments: {},
      result: { completed: 40, noShow: 5, rate: 0.125 },
    },
  ],
};
