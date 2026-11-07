import type { Pet, StaffMember } from '../../../../api/generated';
import type { BookingValues } from '../../../../lib/booking.types';
import { clinicTimeNote, formatTime } from '../../../../lib/format';
import { toUuid } from '../../../../lib/ids';
import { formatWeekdayDate } from '../../lib/dates';
import type { ReviewRow } from './ReviewStep/ReviewStep.types';
import { PET, REASON, TIME, VET } from './BookAppointmentPage.constants';

export function initialPetId(pets: Pet[], requested: string | null): string {
  const wanted = toUuid(requested ?? '');
  return pets.find((pet) => pet.id === wanted)?.id ?? pets[0]?.id ?? '';
}

export function stepsReady(values: BookingValues): boolean[] {
  return [
    Boolean(values.petId),
    Boolean(values.vetUserId),
    Boolean(values.startsAt),
    Boolean(values.reason.trim()),
    true,
  ];
}

export function whenText(values: BookingValues, timeZone: string | undefined): string {
  const { startsAt, durationMinutes } = values;
  if (!startsAt) return '—';
  return `${formatWeekdayDate(startsAt, timeZone)}, ${formatTime(startsAt, timeZone)}${clinicTimeNote(startsAt, timeZone)} · ${durationMinutes} min`;
}

export function reviewRows(
  values: BookingValues,
  pets: Pet[],
  staff: StaffMember[],
  timeZone: string | undefined,
): ReviewRow[] {
  return [
    { label: 'Pet', value: pets.find((pet) => pet.id === values.petId)?.name, step: PET },
    { label: 'Vet', value: staff.find((vet) => vet.id === values.vetUserId)?.displayName, step: VET },
    { label: 'When', value: whenText(values, timeZone), step: TIME },
    { label: 'Reason', value: values.reason.trim(), step: REASON },
  ];
}
