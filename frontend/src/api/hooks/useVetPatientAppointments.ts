import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import { APPOINTMENTS_KEY } from './useAppointments';

export function useVetPatientAppointments(petId: string | undefined) {
  return useQuery({
    queryKey: [...APPOINTMENTS_KEY, { petId }],
    enabled: petId !== undefined && petId !== '',
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/appointments', { params: { query: { petId: petId ?? '' } } })),
    select: (appointments) =>
      [...appointments].sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt)),
  });
}
