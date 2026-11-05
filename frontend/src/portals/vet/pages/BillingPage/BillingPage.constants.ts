import type { StatusOption } from './BillingPage.types';

export const STATUSES: StatusOption[] = [
  { value: 'draft', label: 'Draft', tone: 'neutral' },
  { value: 'issued', label: 'Issued', tone: 'warning' },
  { value: 'paid', label: 'Paid', tone: 'success' },
  { value: 'void', label: 'Void', tone: 'neutral' },
];
