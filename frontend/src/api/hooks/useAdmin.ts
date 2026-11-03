import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import { CLINICS_KEY } from './useClinics';
import { PATIENTS_KEY } from './usePatients';
import type { CreateClinicInput, CreateStaffInput, UpdateClinicInput, UpdateStaffInput } from '../types';

export const ADMIN_CLINICS_KEY = ['admin', 'clinics'] as const;

export function useAdminClinics(enabled = true) {
  return useQuery({
    queryKey: ADMIN_CLINICS_KEY,
    enabled,
    queryFn: async () => unwrap(await api.GET('/api/v1/admin/clinics')),
  });
}

function useClinicMutation<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ADMIN_CLINICS_KEY }),
        queryClient.invalidateQueries({ queryKey: CLINICS_KEY }),
        queryClient.invalidateQueries({ queryKey: PATIENTS_KEY }),
      ]),
  });
}

export function useCreateClinic() {
  return useClinicMutation(async (body: CreateClinicInput) =>
    unwrap(await api.POST('/api/v1/clinics', { body })),
  );
}

export function useUpdateClinic() {
  return useClinicMutation(async ({ id, body }: { id: string; body: UpdateClinicInput }) =>
    unwrap(await api.PATCH('/api/v1/clinics/{id}', { params: { path: { id } }, body })),
  );
}

export function useDeactivateClinic() {
  return useClinicMutation(async (id: string) =>
    unwrap(await api.POST('/api/v1/clinics/{id}/deactivate', { params: { path: { id } } })),
  );
}

export function useCreateStaff() {
  return useClinicMutation(async ({ clinicId, body }: { clinicId: string; body: CreateStaffInput }) =>
    unwrap(await api.POST('/api/v1/clinics/{id}/staff', { params: { path: { id: clinicId } }, body })),
  );
}

export function useUpdateStaff() {
  return useClinicMutation(
    async ({ clinicId, userId, body }: { clinicId: string; userId: string; body: UpdateStaffInput }) =>
      unwrap(
        await api.PATCH('/api/v1/clinics/{id}/staff/{userId}', {
          params: { path: { id: clinicId, userId } },
          body,
        }),
      ),
  );
}

export function useDeactivateStaff() {
  return useClinicMutation(async ({ clinicId, userId }: { clinicId: string; userId: string }) =>
    unwrap(
      await api.POST('/api/v1/clinics/{id}/staff/{userId}/deactivate', {
        params: { path: { id: clinicId, userId } },
      }),
    ),
  );
}
