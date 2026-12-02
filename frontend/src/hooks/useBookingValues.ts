import { useWatch, type Control } from 'react-hook-form';
import type { BookingValues } from '../utils/booking';

export function useBookingValues(control: Control<BookingValues>): BookingValues {
  const [petId, vetUserId, date, durationMinutes, startsAt, reason] = useWatch({
    control,
    name: ['petId', 'vetUserId', 'date', 'durationMinutes', 'startsAt', 'reason'],
  });
  return { petId, vetUserId, date, durationMinutes, startsAt, reason };
}
