import { useQuery } from '@tanstack/react-query'
import { ApiError, unwrap } from '../client'
import { insightsApi } from '../insights'

async function orNullWhenUnknown<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load()
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

export function useAdminDemandForecast(clinicId: string) {
  return useQuery({
    queryKey: ['admin', 'insights', clinicId, 'forecast'],
    queryFn: () =>
      orNullWhenUnknown(async () =>
        unwrap(
          await insightsApi.GET('/api/insights/clinics/{clinic_id}/forecast', {
            params: { path: { clinic_id: clinicId } },
          }),
        ),
      ),
  })
}

export function useAdminNoShowStats(clinicId: string) {
  return useQuery({
    queryKey: ['admin', 'insights', clinicId, 'no-show-stats'],
    queryFn: () =>
      orNullWhenUnknown(async () =>
        unwrap(
          await insightsApi.GET('/api/insights/clinics/{clinic_id}/no-show-stats', {
            params: { path: { clinic_id: clinicId } },
          }),
        ),
      ),
  })
}
