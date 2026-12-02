import type { CreateAppointmentBody, Meta } from '../api/generated';

export type BookingValues = {
  petId: string;
  vetUserId: string;
  date: string;
  durationMinutes: number;
  startsAt: string;
  reason: string;
};

export function durationFrom(value: string | null, meta: Meta): number {
  const minutes = Number(value);
  return meta.appointmentDurations.includes(minutes) ? minutes : meta.defaultAppointmentDuration;
}

export function toAppointmentBody(values: BookingValues): CreateAppointmentBody {
  return {
    petId: values.petId,
    vetUserId: values.vetUserId,
    startsAt: values.startsAt,
    durationMinutes: values.durationMinutes,
    reason: values.reason.trim(),
  };
}
