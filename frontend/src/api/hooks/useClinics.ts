import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { api, unwrap } from '../client';

export const CLINICS_KEY = ['clinics'] as const;

export function useClinic(slug: string | undefined) {
  return useQuery({
    queryKey: [...CLINICS_KEY, slug],
    enabled: slug !== undefined,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/clinics/{slug}', { params: { path: { slug: slug ?? '' } } })),
  });
}

export function useClinicStaff(slug: string | undefined) {
  return useQuery({
    queryKey: [...CLINICS_KEY, slug, 'staff'],
    enabled: slug !== undefined,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/clinics/{slug}/staff', { params: { path: { slug: slug ?? '' } } })),
  });
}

export function useClinicTimeZone(): string | undefined {
  const { user } = useAuth();
  const { clinicSlug } = useParams();
  const clinic = useClinic(clinicSlug ?? user?.clinicSlug ?? undefined);
  return clinic.data?.timezone;
}
