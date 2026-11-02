import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import { CLINICS_KEY } from './useClinics';
import type { AppointmentStatus, CreateAppointmentInput } from '../types';

export const APPOINTMENTS_KEY = ['appointments'] as const;

export type AppointmentFilters = {
  mine?: boolean;
  petId?: string;
  status?: AppointmentStatus;
  from?: string;
  to?: string;
  clinicId?: string;
};

export function useAppointments(filters: AppointmentFilters = {}) {
  return useQuery({
    queryKey: [...APPOINTMENTS_KEY, filters],
    placeholderData: keepPreviousData,
    queryFn: async () => unwrap(await api.GET('/api/v1/appointments', { params: { query: filters } })),
  });
}

export function useAppointment(id: string | undefined, clinicId?: string) {
  return useQuery({
    queryKey: [...APPOINTMENTS_KEY, id, clinicId ?? null],
    enabled: id !== undefined,
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/appointments/{id}', {
          params: { path: { id: id ?? '' }, query: clinicId ? { clinicId } : {} },
        }),
      ),
  });
}

export function useAvailability(
  slug: string,
  vetUserId: string | undefined,
  date: string | undefined,
  durationMinutes: number,
) {
  return useQuery({
    queryKey: [...CLINICS_KEY, slug, 'availability', vetUserId, date, durationMinutes],
    enabled: Boolean(vetUserId && date),
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/clinics/{slug}/availability', {
          params: {
            path: { slug },
            query: { vetUserId: vetUserId ?? '', date: date ?? '', durationMinutes },
          },
        }),
      ),
  });
}

function useAppointmentMutation<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY }),
        queryClient.invalidateQueries({ queryKey: CLINICS_KEY }),
      ]),
  });
}

export function useCreateAppointment() {
  return useAppointmentMutation(async (body: CreateAppointmentInput) =>
    unwrap(await api.POST('/api/v1/appointments', { body })),
  );
}

export function useCancelAppointment() {
  return useAppointmentMutation(
    async ({ id, reason, clinicId }: { id: string; reason?: string; clinicId?: string }) =>
      unwrap(
        await api.POST('/api/v1/appointments/{id}/cancel', {
          params: { path: { id }, query: clinicId ? { clinicId } : {} },
          body: reason ? { reason } : {},
        }),
      ),
  );
}

export function useConfirmAppointment() {
  return useAppointmentMutation(async ({ id, clinicId }: { id: string; clinicId?: string }) =>
    unwrap(
      await api.POST('/api/v1/appointments/{id}/confirm', {
        params: { path: { id }, query: clinicId ? { clinicId } : {} },
      }),
    ),
  );
}

export function useCompleteAppointment() {
  return useAppointmentMutation(async ({ id }: { id: string }) =>
    unwrap(await api.POST('/api/v1/appointments/{id}/complete', { params: { path: { id } } })),
  );
}

export function useNoShowAppointment() {
  return useAppointmentMutation(async ({ id, clinicId }: { id: string; clinicId?: string }) =>
    unwrap(
      await api.POST('/api/v1/appointments/{id}/no-show', {
        params: { path: { id }, query: clinicId ? { clinicId } : {} },
      }),
    ),
  );
}
