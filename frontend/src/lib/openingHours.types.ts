import type { OpeningHours } from '../api/generated';

export type Day = keyof OpeningHours;

export type HoursValue = { open: boolean; from: string; to: string };

export type HoursValues = Record<Day, HoursValue>;
