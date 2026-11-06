import type { DemoAccountsConfig } from '../../common/config.js';
import type { DEMO_ACCOUNT_PORTALS } from './demo.schema.js';

export type DemoAccountPortal = (typeof DEMO_ACCOUNT_PORTALS)[number];

export type DemoAccount = {
  portal: DemoAccountPortal;
  clinicSlug: string | null;
  label: string;
  detail: string;
  email: string;
  password: string;
};

export const DEMO_PASSWORD = 'Passw0rd!';

type Seeded = Omit<DemoAccount, 'password'>;

const STAFF: Seeded[] = [
  {
    portal: 'staff',
    clinicSlug: null,
    label: 'Dr. Ann James',
    detail: 'Clinic manager and administrator',
    email: 'ann.james@test.com',
  },
  { portal: 'staff', clinicSlug: null, label: 'Dr. Ben Carter', detail: 'Vet', email: 'ben.carter@test.com' },
  {
    portal: 'staff',
    clinicSlug: null,
    label: 'Dr. William Clark',
    detail: 'Clinic manager, second clinic',
    email: 'william.clark@test.com',
  },
];

const ADMIN: Seeded[] = [
  {
    portal: 'admin',
    clinicSlug: null,
    label: 'Portal Admin',
    detail: 'Every clinic',
    email: 'admin@test.com',
  },
];

const OWNERS: Seeded[] = [
  {
    portal: 'owner',
    clinicSlug: 'north-paws',
    label: 'Mia Walker',
    detail: 'Max and Pepper',
    email: 'mia.walker@test.com',
  },
  {
    portal: 'owner',
    clinicSlug: 'north-paws',
    label: 'Sam Rivers',
    detail: 'Luna',
    email: 'sam.rivers@test.com',
  },
  {
    portal: 'owner',
    clinicSlug: 'south-tails',
    label: 'Noah Reed',
    detail: 'Rocky and Kiwi',
    email: 'noah.reed@test.com',
  },
  {
    portal: 'owner',
    clinicSlug: 'south-tails',
    label: 'Sam Rivers',
    detail: 'Biscuit',
    email: 'sam.rivers@test.com',
  },
];

export class DemoAccountsService {
  constructor(private readonly config: DemoAccountsConfig) {}

  list(): DemoAccount[] {
    if (!this.config.enabled) return [];
    const seeded = [...STAFF, ...(this.config.admin ? ADMIN : []), ...OWNERS];
    return seeded.map((account) => ({ ...account, password: DEMO_PASSWORD }));
  }
}
