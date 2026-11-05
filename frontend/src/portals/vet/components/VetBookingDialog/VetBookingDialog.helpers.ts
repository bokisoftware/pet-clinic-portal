import type { Patient } from '../../../../api/generated';
import { zCreateAppointmentBody } from '../../../../api/generated/zod.gen';
import '../../../../lib/zodMessages';
import { BOOKING_FIELDS } from './VetBookingDialog.constants';
import type { Errors } from './VetBookingDialog.types';

export function patientLabel(row: Patient): string {
  return `${row.pet.name} · ${row.owner.displayName}`;
}

export function bookingErrors(body: unknown): Errors {
  const errors: Errors = {};
  for (const issue of zCreateAppointmentBody.safeParse(body).error?.issues ?? []) {
    const known = BOOKING_FIELDS[String(issue.path[0])];
    if (known && errors[known.field] === undefined) errors[known.field] = known.message ?? issue.message;
  }
  return errors;
}
