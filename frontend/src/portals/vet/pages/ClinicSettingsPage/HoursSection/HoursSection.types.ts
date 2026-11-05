import type { Clinic, UpdateClinicBody } from '../../../../../api/generated';
import type { HoursValues } from '../../../../../lib/openingHours.types';

export type Values = HoursValues;

export type Props = { clinic: Clinic; canEdit: boolean; onSave: (patch: UpdateClinicBody) => Promise<void> };
