import type { Clinic } from '../api/generated/portal';

export type DayKey = keyof Clinic['openingHours'];
