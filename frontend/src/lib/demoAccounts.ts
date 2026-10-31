export type DemoAccount = { label: string; detail: string; email: string }

export const DEMO_PASSWORD = 'Passw0rd!'

export const demoAccountsEnabled = import.meta.env['VITE_DEMO_ACCOUNTS'] !== 'false'
export const adminDemoEnabled = import.meta.env['VITE_DEMO_ADMIN'] === 'true'

export const STAFF_DEMO_ACCOUNTS: DemoAccount[] = [
  { label: 'Dr. Ana Novak', detail: 'Clinic manager', email: 'ana.novak@northpaws.test' },
  { label: 'Dr. Ben Carter', detail: 'Vet', email: 'ben.carter@northpaws.test' },
  { label: 'Dr. Wei Chen', detail: 'Clinic manager, second clinic', email: 'wei.chen@southtails.test' },
]

export const ADMIN_DEMO_ACCOUNTS: DemoAccount[] = adminDemoEnabled
  ? [{ label: 'Portal Admin', detail: 'Every clinic', email: 'admin@petportal.test' }]
  : []

const OWNER_DEMO_ACCOUNTS: Record<string, DemoAccount[]> = {
  'north-paws': [
    { label: 'Mia Walker', detail: 'Max and Pepper', email: 'mia.walker@petportal.test' },
    { label: 'Sam Rivers', detail: 'Luna', email: 'sam.rivers@petportal.test' },
  ],
  'south-tails': [
    { label: 'Noah Reed', detail: 'Rocky and Kiwi', email: 'noah.reed@petportal.test' },
    { label: 'Sam Rivers', detail: 'Biscuit', email: 'sam.rivers@petportal.test' },
  ],
}

export function ownerDemoAccounts(clinicSlug: string): DemoAccount[] {
  return OWNER_DEMO_ACCOUNTS[clinicSlug] ?? []
}
