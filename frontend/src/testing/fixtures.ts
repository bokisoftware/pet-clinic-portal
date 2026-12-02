import type { Clinic, Me } from '../api/generated';

export const ownerUser: Me = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'mia@example.com',
  role: 'owner',
  roles: ['owner'],
  displayName: 'Mia Owner',
  clinicId: '22222222-2222-4222-8222-222222222222',
  clinicSlug: 'north-paws',
  isManager: false,
  phone: '+381 60 123 4567',
  preferences: { timeZone: null, dateOrder: null, hourCycle: null },
  demo: false,
  emailVerified: true,
};

export const vetUser: Me = {
  id: '33333333-3333-4333-8333-333333333333',
  email: 'vet@test.com',
  role: 'vet',
  roles: ['vet'],
  displayName: 'Dr Ann Vet',
  clinicId: '22222222-2222-4222-8222-222222222222',
  clinicSlug: 'north-paws',
  isManager: false,
  phone: null,
  preferences: { timeZone: null, dateOrder: null, hourCycle: null },
  demo: false,
  emailVerified: true,
};

export const managerUser: Me = {
  ...vetUser,
  id: '44444444-4444-4444-8444-444444444444',
  email: 'boss@test.com',
  displayName: 'Dr Mark Manager',
  isManager: true,
};

export const adminUser: Me = {
  id: '55555555-5555-4555-8555-555555555555',
  email: 'admin@test.com',
  role: 'admin',
  roles: ['admin'],
  displayName: 'Platform Admin',
  clinicId: null,
  clinicSlug: null,
  isManager: false,
  phone: null,
  preferences: { timeZone: null, dateOrder: null, hourCycle: null },
  demo: false,
  emailVerified: true,
};

export const clinic: Clinic = {
  id: '22222222-2222-4222-8222-222222222222',
  slug: 'north-paws',
  name: 'North Paws',
  address: 'Bulevar 1, Novi Sad',
  timezone: 'Europe/Belgrade',
  openingHours: {
    mon: { open: '08:00', close: '17:00' },
    tue: { open: '08:00', close: '17:00' },
    wed: { open: '08:00', close: '17:00' },
    thu: { open: '08:00', close: '17:00' },
    fri: { open: '08:00', close: '17:00' },
    sat: { open: '09:00', close: '13:00' },
    sun: null,
  },
  isActive: true,
};

export const demoAdminUser: Me = {
  ...adminUser,
  id: '66666666-6666-4666-8666-666666666666',
  email: 'claire.dawson@demo-01.test',
  displayName: 'Dr. Claire Dawson',
  clinicId: 'dddddddd-dddd-4ddd-8ddd-dddddddd0001',
  clinicSlug: 'demo-01',
  demo: true,
  emailVerified: true,
};
