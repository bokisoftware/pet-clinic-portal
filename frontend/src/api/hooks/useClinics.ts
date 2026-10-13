import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from '../client'

export function useClinics() {
  return useQuery({
    queryKey: ['clinics'],
    queryFn: async () => unwrap(await api.GET('/api/v1/clinics')),
  })
}

export function useClinic(slug: string | undefined) {
  return useQuery({
    queryKey: ['clinics', slug],
    enabled: slug !== undefined,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/clinics/{slug}', { params: { path: { slug: slug ?? '' } } })),
  })
}

export function useClinicStaff(slug: string | undefined) {
  return useQuery({
    queryKey: ['clinics', slug, 'staff'],
    enabled: slug !== undefined,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/clinics/{slug}/staff', { params: { path: { slug: slug ?? '' } } })),
  })
}
