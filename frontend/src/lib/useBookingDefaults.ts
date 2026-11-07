import { useQuery } from '@tanstack/react-query';
import { getMetaOptions } from '../api/generated/@tanstack/react-query.gen';
import { durationFrom } from './booking';
import { todayIso } from './format';

export function useBookingDefaults(timeZone: string | undefined, requestedDuration: string | null = null) {
  const meta = useQuery({ ...getMetaOptions(), staleTime: Infinity });
  return {
    today: todayIso(timeZone),
    duration: meta.data ? durationFrom(requestedDuration, meta.data) : null,
  };
}
