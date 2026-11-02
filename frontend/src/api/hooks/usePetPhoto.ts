import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import type { Pet } from '../types';
import { PATIENTS_KEY } from './usePatients';
import { PETS_KEY } from './usePets';

export type PhotoScope = 'pets' | 'patients';

const PHOTO_KEY = ['pet-photo'] as const;

export type PhotoRef = Pick<Pet, 'id' | 'photoUpdatedAt'>;

export function usePetPhotoUrl(scope: PhotoScope, pet: PhotoRef, clinicId?: string) {
  return useQuery({
    queryKey: [...PHOTO_KEY, scope, pet.id, pet.photoUpdatedAt, clinicId ?? null],
    enabled: pet.photoUpdatedAt !== null,
    staleTime: Infinity,
    queryFn: async () => {
      const blob =
        scope === 'pets'
          ? unwrap(
              await api.GET('/api/v1/pets/{id}/photo', { params: { path: { id: pet.id } }, parseAs: 'blob' }),
            )
          : unwrap(
              await api.GET('/api/v1/patients/{id}/photo', {
                params: { path: { id: pet.id }, query: clinicId ? { clinicId } : {} },
                parseAs: 'blob',
              }),
            );
      return URL.createObjectURL(blob);
    },
  });
}

function invalidatePets(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: PETS_KEY }),
    queryClient.invalidateQueries({ queryKey: PATIENTS_KEY }),
  ]);
}

export function useUploadPetPhoto(scope: PhotoScope, petId: string, clinicId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const serializer = () => {
        const form = new FormData();
        form.append('file', file, file.name);
        return form;
      };
      const body = { file: file.name };
      return scope === 'pets'
        ? unwrap(
            await api.PUT('/api/v1/pets/{id}/photo', {
              params: { path: { id: petId } },
              body,
              bodySerializer: serializer,
            }),
          )
        : unwrap(
            await api.PUT('/api/v1/patients/{id}/photo', {
              params: { path: { id: petId }, query: clinicId ? { clinicId } : {} },
              body,
              bodySerializer: serializer,
            }),
          );
    },
    onSuccess: () => invalidatePets(queryClient),
  });
}

export function useRemovePetPhoto(petId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      unwrap(await api.DELETE('/api/v1/pets/{id}/photo', { params: { path: { id: petId } } })),
    onSuccess: () => invalidatePets(queryClient),
  });
}
