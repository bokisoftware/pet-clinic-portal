import type { Clinic, UpdateClinicBody } from '../../../../../api/generated';
import type { WEEK } from './HoursSection.constants';

export type Day = (typeof WEEK)[number][0];

export type DayValues = { open: boolean; from: string; to: string };

export type Values = Record<Day, DayValues>;

export type Props = { clinic: Clinic; canEdit: boolean; onSave: (patch: UpdateClinicBody) => Promise<void> };
