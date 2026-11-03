export type DemoAccount = { label: string; detail: string; email: string };

export const DEMO_PASSWORD = 'Passw0rd!';

export const demoAccountsEnabled = import.meta.env['VITE_DEMO_ACCOUNTS'] !== 'false';
export const adminDemoEnabled = import.meta.env['VITE_DEMO_ADMIN'] === 'true';

export const STAFF_DEMO_ACCOUNTS: DemoAccount[] = [
  { label: 'Dr. Ann James', detail: 'Clinic manager and administrator', email: 'ann.james@test.com' },
  { label: 'Dr. Ben Carter', detail: 'Vet', email: 'ben.carter@test.com' },
  { label: 'Dr. William Clark', detail: 'Clinic manager, second clinic', email: 'william.clark@test.com' },
];

export const ADMIN_DEMO_ACCOUNTS: DemoAccount[] = adminDemoEnabled
  ? [{ label: 'Portal Admin', detail: 'Every clinic', email: 'admin@test.com' }]
  : [];

const OWNER_DEMO_ACCOUNTS: Record<string, DemoAccount[]> = {
  'north-paws': [
    { label: 'Mia Walker', detail: 'Max and Pepper', email: 'mia.walker@test.com' },
    { label: 'Sam Rivers', detail: 'Luna', email: 'sam.rivers@test.com' },
  ],
  'south-tails': [
    { label: 'Noah Reed', detail: 'Rocky and Kiwi', email: 'noah.reed@test.com' },
    { label: 'Sam Rivers', detail: 'Biscuit', email: 'sam.rivers@test.com' },
  ],
};

export function ownerDemoAccounts(clinicSlug: string): DemoAccount[] {
  return OWNER_DEMO_ACCOUNTS[clinicSlug] ?? [];
}
