import { Type, type Static } from '@sinclair/typebox';
import { Nullable } from '../common/schema.js';

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const TimeOfDay = Type.String({ pattern: '^\\d{2}:\\d{2}$' });

const DayHours = Nullable(Type.Object({ open: TimeOfDay, close: TimeOfDay }, { title: 'DayHours' }));

const days: Record<Weekday, typeof DayHours> = {
  mon: DayHours,
  tue: DayHours,
  wed: DayHours,
  thu: DayHours,
  fri: DayHours,
  sat: DayHours,
  sun: DayHours,
};

export const OpeningHoursSchema = Type.Object(days, { title: 'OpeningHours' });
export type OpeningHours = Static<typeof OpeningHoursSchema>;
