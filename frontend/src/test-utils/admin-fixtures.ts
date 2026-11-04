import type { RevenueSummary } from '../api/generated/billing';
import type {
  AdminClinic,
  AnalyticsDashboard,
  AnalyticsInsights,
  Clinic,
  ClinicDataAnswer,
  KnowledgeArticle,
  StaffDetail,
} from '../api/generated/portal';
import type { ForecastResponse, NoShowStatsResponse } from '../api/generated/insights';
import type { paths } from '../api/client.generated';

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

export const adminClinics: AdminClinic[] = [
  { ...southTails, demoSandbox: false },
  { ...northPaws, demoSandbox: false },
];

export const demoClinic: AdminClinic = {
  ...northPaws,
  id: 'dddddddd-dddd-4ddd-8ddd-dddddddd0002',
  slug: 'demo-02',
  name: 'Willow Lane Vets',
  address: '12 River Lane',
  demoSandbox: true,
};

export const vetAnn: StaffDetail = {
  id: '33333333-3333-4333-8333-333333333333',
  displayName: 'Dr Ann Vet',
  specialties: ['surgery', 'dentistry'],
  email: 'ann@test.com',
  isActive: true,
  isManager: false,
  clinicId: northPaws.id,
};

export const vetMark: StaffDetail = {
  id: '44444444-4444-4444-8444-444444444444',
  displayName: 'Dr Mark Manager',
  specialties: [],
  email: 'marko@test.com',
  isActive: true,
  isManager: true,
  clinicId: northPaws.id,
};

export const vetFormer: StaffDetail = {
  id: '77777777-7777-4777-8777-777777777777',
  displayName: 'Dr George Former',
  specialties: ['exotics'],
  email: 'zoran@test.com',
  isActive: false,
  isManager: false,
  clinicId: northPaws.id,
};

export const team: StaffDetail[] = [vetMark, vetAnn, vetFormer];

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
  patientRow('88888888-8888-4888-8888-888888880002', 'Luna', 'cat', 'Kevin Price'),
  patientRow(
    '88888888-8888-4888-8888-888888880003',
    'Kiki',
    'bird',
    'Jennifer Jones',
    '2026-05-01T08:00:00.000Z',
  ),
];

export function appointmentRow(
  id: string,
  status: AppointmentRow['status'],
  vet: StaffDetail,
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
  appointmentRow('99999999-9999-4999-8999-999999990001', 'completed', vetAnn, '2026-10-20T09:00:00.000Z'),
  appointmentRow('99999999-9999-4999-8999-999999990002', 'completed', vetAnn, '2026-10-21T09:00:00.000Z'),
  appointmentRow('99999999-9999-4999-8999-999999990003', 'no_show', vetMark, '2026-10-22T09:00:00.000Z'),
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

export const forecast: ForecastResponse = {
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

export const noShowStats: NoShowStatsResponse = {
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

export const answer: ClinicDataAnswer = {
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

export const analyticsDashboard: AnalyticsDashboard = {
  clinicId: null,
  clinicName: null,
  period: '30d',
  from: '2026-10-03',
  to: '2026-11-01',
  previousFrom: '2026-09-03',
  previousTo: '2026-10-02',
  generatedAt: '2026-11-02T09:00:00.000Z',
  kpis: [
    {
      id: 'appointments',
      label: 'Appointments',
      unit: 'count',
      value: 412,
      previous: 380,
      change: 32 / 380,
      currency: null,
      platformWide: false,
    },
    {
      id: 'completion_rate',
      label: 'Completion rate',
      unit: 'rate',
      value: 0.812,
      previous: 0.79,
      change: 0.022,
      currency: null,
      platformWide: false,
    },
    {
      id: 'no_show_rate',
      label: 'No-show rate',
      unit: 'rate',
      value: 0.117,
      previous: 0.101,
      change: 0.016,
      currency: null,
      platformWide: false,
    },
    {
      id: 'new_patients',
      label: 'New patients',
      unit: 'count',
      value: 9,
      previous: 12,
      change: -0.25,
      currency: null,
      platformWide: false,
    },
    {
      id: 'active_owners',
      label: 'Active owners',
      unit: 'count',
      value: 210,
      previous: 0,
      change: null,
      currency: null,
      platformWide: false,
    },
    {
      id: 'revenue',
      label: 'Revenue invoiced',
      unit: 'money',
      value: 1_234_500,
      previous: 1_100_000,
      change: 0.1223,
      currency: 'EUR',
      platformWide: false,
    },
    {
      id: 'ai_requests',
      label: 'AI requests',
      unit: 'count',
      value: 40,
      previous: 32,
      change: 0.25,
      currency: null,
      platformWide: true,
    },
  ],
  appointmentsByWeek: [
    { start: '2026-10-05', end: '2026-10-11', completed: 80, cancelled: 6, noShow: 10, open: 0 },
    { start: '2026-10-12', end: '2026-10-18', completed: 74, cancelled: 9, noShow: 12, open: 0 },
    { start: '2026-10-19', end: '2026-10-25', completed: 0, cancelled: 0, noShow: 0, open: 0 },
    { start: '2026-10-26', end: '2026-11-01', completed: 77, cancelled: 4, noShow: 8, open: 1 },
  ],
  noShowTrend: [
    { start: '2026-10-05', end: '2026-10-11', noShows: 10, finished: 90, rate: 10 / 90 },
    { start: '2026-10-12', end: '2026-10-18', noShows: 12, finished: 86, rate: 12 / 86 },
    { start: '2026-10-19', end: '2026-10-25', noShows: 0, finished: 0, rate: null },
    { start: '2026-10-26', end: '2026-11-01', noShows: 8, finished: 85, rate: 8 / 85 },
  ],
  newPatients: {
    unit: 'week',
    buckets: [
      { start: '2026-10-05', end: '2026-10-11', count: 3 },
      { start: '2026-10-12', end: '2026-10-18', count: 2 },
      { start: '2026-10-19', end: '2026-10-25', count: 0 },
      { start: '2026-10-26', end: '2026-11-01', count: 4 },
    ],
  },
  visitReasons: {
    total: 340,
    other: 100,
    items: [
      { reason: 'Annual check-up', count: 140, share: 140 / 340 },
      { reason: 'Vaccination', count: 100, share: 100 / 340 },
    ],
  },
  speciesMix: {
    total: 340,
    items: [
      { species: 'dog', count: 200, share: 200 / 340 },
      { species: 'cat', count: 140, share: 140 / 340 },
    ],
  },
  busiestTimes: {
    cells: [
      { weekday: 1, hour: 9, count: 30 },
      { weekday: 1, hour: 10, count: 52 },
      { weekday: 3, hour: 14, count: 12 },
    ],
    byWeekday: [
      { weekday: 1, count: 82 },
      { weekday: 2, count: 0 },
      { weekday: 3, count: 12 },
      { weekday: 4, count: 0 },
      { weekday: 5, count: 0 },
      { weekday: 6, count: 0 },
      { weekday: 7, count: 0 },
    ],
    byHour: [
      { hour: 9, count: 30 },
      { hour: 10, count: 52 },
      { hour: 14, count: 12 },
    ],
  },
};

export const analyticsInsights: AnalyticsInsights = {
  clinicId: null,
  period: '30d',
  generatedAt: '2026-11-02T09:00:00.000Z',
  writtenBy: 'model',
  findings: [
    {
      headline: 'No-shows rose',
      text: 'The no-show rate rose to 11.7% from 10.1%.',
      figure: 'no_show_rate',
      tone: 'bad',
    },
    {
      headline: 'Mondays are busiest',
      text: 'Monday at 10:00 is the busiest slot.',
      figure: 'busiest_times',
      tone: 'watch',
    },
    {
      headline: 'More appointments',
      text: 'Appointments rose to 412 from 380.',
      figure: 'appointments',
      tone: 'good',
    },
  ],
  followUps: ['Which vet had the most no-shows in the last 30 days?'],
};
