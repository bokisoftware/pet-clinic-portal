import { DURATIONS } from '../../../lib/booking';

export const BOOKING_STEPS = ['Pet', 'Vet', 'Time', 'Reason', 'Review'] as const;

export function durationFrom(value: string | null): number {
  const minutes = Number(value);
  return (DURATIONS as readonly number[]).includes(minutes) ? minutes : 30;
}
