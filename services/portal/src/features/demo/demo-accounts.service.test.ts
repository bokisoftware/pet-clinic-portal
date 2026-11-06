import { describe, expect, it } from 'vitest';
import { DEMO_PASSWORD, DemoAccountsService } from './demo-accounts.service.js';

describe('DemoAccountsService', () => {
  it('offers the staff and owner accounts with the seeded password, the admin only when switched on', () => {
    const withoutAdmin = new DemoAccountsService({ enabled: true, admin: false }).list();
    expect(withoutAdmin.map((a) => a.email)).toEqual([
      'ann.james@test.com',
      'ben.carter@test.com',
      'william.clark@test.com',
      'mia.walker@test.com',
      'sam.rivers@test.com',
      'noah.reed@test.com',
      'sam.rivers@test.com',
    ]);
    expect(withoutAdmin.every((a) => a.password === DEMO_PASSWORD)).toBe(true);
    expect(withoutAdmin.filter((a) => a.portal === 'owner').map((a) => a.clinicSlug)).toEqual([
      'north-paws',
      'north-paws',
      'south-tails',
      'south-tails',
    ]);

    const withAdmin = new DemoAccountsService({ enabled: true, admin: true }).list();
    expect(withAdmin.filter((a) => a.portal === 'admin').map((a) => a.email)).toEqual(['admin@test.com']);
  });

  it('offers nothing when demo accounts are off', () => {
    expect(new DemoAccountsService({ enabled: false, admin: true }).list()).toEqual([]);
  });
});
