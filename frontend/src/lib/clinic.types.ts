import type { Clinic } from '../api/generated';

export type DayKey = keyof Clinic['openingHours'];
