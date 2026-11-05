import { zCreateAppointmentBody } from '../../../../api/generated/zod.gen';
import type { BookingField } from './VetBookingDialog.types';

export const REASON_MAX_LENGTH = zCreateAppointmentBody.shape.reason.maxLength ?? undefined;

export const BOOKING_FIELDS: Record<string, BookingField> = {
  petId: { field: 'patient', message: 'Choose a patient' },
  startsAt: { field: 'slot', message: 'Choose a free time' },
  reason: { field: 'reason' },
};
