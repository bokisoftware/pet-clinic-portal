import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { getClinicOptions } from '../api/generated/portal/@tanstack/react-query.gen';
import { useAuth } from '../auth/useAuth';

export function useClinicTimeZone(): string | undefined {
  const { user } = useAuth();
  const { clinicSlug } = useParams();
  const slug = clinicSlug ?? user?.clinicSlug ?? '';
  const clinic = useQuery({ ...getClinicOptions({ path: { slug } }), enabled: slug !== '' });
  return clinic.data?.timezone;
}
