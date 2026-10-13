import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from '../client'
import type { AppointmentStatus } from '../types'

export const APPOINTMENTS_KEY = ['appointments'] as const

export type AppointmentFilters = { mine?: boolean; status?: AppointmentStatus; from?: string; to?: string }

export function useAppointments(filters: AppointmentFilters = {}) {
  return useQuery({
    queryKey: [...APPOINTMENTS_KEY, filters],
    queryFn: async () => unwrap(await api.GET('/api/v1/appointments', { params: { query: filters } })),
  })
}

export function useAppointment(id: string | undefined) {
  return useQuery({
    queryKey: [...APPOINTMENTS_KEY, id],
    enabled: id !== undefined,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/appointments/{id}', { params: { path: { id: id ?? '' } } })),
  })
}
