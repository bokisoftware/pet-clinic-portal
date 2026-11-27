export const TONE = { good: 'success', watch: 'warning', bad: 'error' } as const;

export const FIGURES = [
  { id: 'revenue_30d', label: 'Invoiced' },
  { id: 'outstanding', label: 'Unpaid' },
  { id: 'drafts', label: 'Drafts' },
  { id: 'no_show_rate', label: 'No-shows' },
] as const;
