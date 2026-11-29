export const TONE = { good: 'success', watch: 'warning', bad: 'error' } as const;

export const PERIOD_FIGURES = [
  { id: 'appointments', label: 'Appointments' },
  { id: 'no_show_rate', label: 'No-shows' },
] as const;

export const FIGURES = [
  { id: 'outstanding', label: 'Unpaid' },
  { id: 'drafts', label: 'Drafts' },
] as const;
