import type { Day, HoursValue } from './ClinicFormDialog.types';

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

export const DAY_LABEL: Record<Day, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

export const DEFAULT_HOURS: Record<Day, HoursValue> = {
  mon: { open: true, from: '09:00', to: '17:00' },
  tue: { open: true, from: '09:00', to: '17:00' },
  wed: { open: true, from: '09:00', to: '17:00' },
  thu: { open: true, from: '09:00', to: '17:00' },
  fri: { open: true, from: '09:00', to: '17:00' },
  sat: { open: false, from: '09:00', to: '13:00' },
  sun: { open: false, from: '09:00', to: '13:00' },
};
