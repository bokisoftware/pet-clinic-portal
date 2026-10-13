import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from '../client'

export function useAppointmentBrief(appointmentId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['appointments', appointmentId, 'brief'],
    enabled: enabled && appointmentId !== undefined,
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/appointments/{id}/brief', { params: { path: { id: appointmentId ?? '' } } }),
      ),
  })
}
