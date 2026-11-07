import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { isProblem } from '../../../api/problems';
import type { FileResponse } from '../../../api/generated';
import {
  getFileContentOptions,
  getFilePreviewOptions,
  listAppointmentFilesOptions,
  listPetFilesOptions,
  uploadFileMutation,
} from '../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../api/queryClient';
import { useSheetFor } from '../../../lib/useSheet';
import type { FileScope } from './FileGallery.types';

export function useScopeFiles(scope: FileScope) {
  const petFiles = useQuery({
    ...listPetFilesOptions({ path: { pet_id: scope.petId } }),
    enabled: !scope.appointmentId,
  });
  const visitFiles = useQuery({
    ...listAppointmentFilesOptions({ path: { appointment_id: scope.appointmentId ?? '' } }),
    enabled: Boolean(scope.appointmentId),
  });
  return scope.appointmentId ? visitFiles : petFiles;
}

export function useUploads(scope: FileScope) {
  const upload = useMutation(uploadFileMutation());
  const [errors, setErrors] = useState<string[]>([]);

  async function uploadAll(chosen: File[]) {
    const problems: string[] = [];
    setErrors([]);
    for (const file of chosen) {
      try {
        await upload.mutateAsync({
          path: { pet_id: scope.petId },
          body: scope.appointmentId ? { file, appointment_id: scope.appointmentId } : { file },
        });
      } catch (err) {
        problems.push(isProblem(err) ? `${file.name}: ${err.detail}` : `${file.name} could not be uploaded.`);
      }
    }
    setErrors(problems);
  }

  return { pending: upload.isPending, errors, clearErrors: () => setErrors([]), uploadAll };
}

export function useFileViewer() {
  const viewer = useSheetFor<FileResponse>();
  const viewing = viewer.value;
  const fileId = { path: { file_id: viewing?.id ?? '' } };
  const usesPreview = viewing !== null && viewing.kind !== 'pdf' && viewing.hasPreview;
  const preview = useQuery({
    ...getFilePreviewOptions(fileId),
    enabled: viewer.open && usesPreview,
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
  });
  const original = useQuery({
    ...getFileContentOptions(fileId),
    enabled: viewer.open && viewing !== null && !usesPreview,
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
  });
  return { viewer, viewing, content: usesPreview ? preview : original };
}
