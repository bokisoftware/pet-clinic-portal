import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { api, unwrap } from '../client'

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

export function useClinicTimeZone(): string | undefined {
  const { user } = useAuth()
  const { clinicSlug } = useParams()
  const clinic = useClinic(clinicSlug ?? user?.clinicSlug ?? undefined)
  return clinic.data?.timezone
}
